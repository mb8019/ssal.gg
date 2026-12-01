import { afterEach, describe, expect, it } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import {
  makeIssueMap,
  makeMapEdge,
  makeMapNode,
  makeRelationFeedbackList,
  makeRelationFeedbackRow,
} from "@/test/fixtures";
import { renderWithQuery } from "@/test/renderWithQuery";
import { restoreFetch, stubFetch, type StubbedRequest } from "@/test/stubFetch";

import type { RelationFeedbackPayload, RelationFeedbackRow } from "../model/relationFeedback.types";
import IssueMapPage from "./IssueMapPage";

const originalFetch = globalThis.fetch;
afterEach(() => restoreFetch(originalFetch));

// 1–2는 관계 종류 두 개로 이어져 있고, 3은 어디에도 이어져 있지 않다.
const MAP = makeIssueMap({
  node_count: 3,
  nodes: [
    makeMapNode({ issue_key: "cluster-1", title: "구축함 인도 지연" }),
    makeMapNode({ issue_key: "cluster-2", title: "후속 보도" }),
    makeMapNode({ issue_key: "cluster-3", title: "구축함 예산 논란" }),
  ],
  edges: [
    makeMapEdge({ edge_id: "e1", source_issue_key: "cluster-1", target_issue_key: "cluster-2", relation_type: "SHARED_ACTOR" }),
    makeMapEdge({ edge_id: "e2", source_issue_key: "cluster-2", target_issue_key: "cluster-1", relation_type: "SHARED_CONTEXT", confidence: 70 }),
  ],
});

type Reply = { status: number; body: unknown };

/**
 * 관계 의견 API를 흉내 낸다. 서버처럼 쌍을 정렬해 한 줄로 덮어쓰고, 토큰이 다르면 403을 준다.
 * state를 바꾸면 세션이 바뀐 상황이나 목록 조회 실패를 만들 수 있다.
 */
const feedbackServer = ({
  map = MAP,
  rows = [],
  postReply,
}: {
  map?: unknown;
  rows?: RelationFeedbackRow[];
  postReply?: (request: StubbedRequest) => Reply | undefined;
} = {}) => {
  const state = { token: "csrf-test-token", rows: [...rows], failList: false };
  const listFor = (key: string) => state.rows.filter((row) => row.source === key || row.target === key);

  const requests = stubFetch((raw, request) => {
    const url = new URL(raw, "http://localhost");
    if (url.pathname === "/api/issue-map") return { status: 200, body: map };
    if (url.pathname !== "/api/issue-relation-feedback") return undefined;

    if (request.method === "GET") {
      if (state.failList) return { status: 500, body: { error: "answers unavailable" } };
      return {
        status: 200,
        body: makeRelationFeedbackList({ csrf_token: state.token, feedback: listFor(url.searchParams.get("source") ?? "") }),
      };
    }

    const custom = postReply?.(request);
    if (custom) return custom;
    if (request.headers["x-csrf-token"] !== state.token) {
      return { status: 403, body: { error: "화면을 새로고침한 후 다시 시도하세요." } };
    }
    const { source, target, verdict, note } = request.body as RelationFeedbackPayload;
    const [first, second] = [source, target].sort();
    state.rows = [
      makeRelationFeedbackRow({ source: first, target: second, verdict, note, updated_at: "2026-09-12T02:00:00+00:00" }),
      ...state.rows.filter((row) => !(row.source === first && row.target === second)),
    ];
    return {
      status: 200,
      body: { status: "ok", feedback: listFor(source), affects_article_scores: false, applied_to_graph: false },
    };
  });

  return { requests, state };
};

const feedbackCalls = (requests: StubbedRequest[], method: "GET" | "POST") => requests
  .filter((request) => request.url.startsWith("/api/issue-relation-feedback") && request.method === method);

const rowOf = (element: HTMLElement) => {
  const row = element.closest("li");
  if (!row) throw new Error("expected the element inside a list row");
  return row;
};

const answers = () => screen.getByRole("region", { name: "Answers about this issue" });
const saveButton = () => screen.getByRole("button", { name: "Save answer" });

const chooseIssue = async (title: string) => {
  await userEvent.click(await screen.findByRole("button", { name: `Choose ${title}` }));
};

const openPair = async () => {
  await chooseIssue("구축함 인도 지연");
  await userEvent.click(await screen.findByRole("button", { name: "Compare with 후속 보도" }));
};

const answer = async (verdict: "Related" | "Not related", note = "") => {
  await userEvent.click(screen.getByRole("radio", { name: verdict }));
  if (note) await userEvent.type(screen.getByLabelText("Why? (optional)"), note);
  await waitFor(() => expect(saveButton()).toBeEnabled());
  await userEvent.click(saveButton());
};

describe("IssueMapPage link check", () => {
  it("asks nothing about answers until an issue is picked", async () => {
    const { requests } = feedbackServer();

    renderWithQuery(<IssueMapPage />);

    expect(await screen.findByText("Check a link")).toBeInTheDocument();
    expect(feedbackCalls(requests, "GET")).toHaveLength(0);
  });

  it("says how many issues each one is linked to before one is picked", async () => {
    feedbackServer();

    renderWithQuery(<IssueMapPage />);

    // 한 쌍에 관계 종류가 둘이어도 이어진 이슈는 하나다.
    const linked = rowOf(await screen.findByRole("button", { name: "Choose 구축함 인도 지연" }));
    expect(within(linked).getByText("1 link on the map")).toBeInTheDocument();
    const unlinked = rowOf(screen.getByRole("button", { name: "Choose 구축함 예산 논란" }));
    expect(within(unlinked).getByText("No links on the map")).toBeInTheDocument();
  });

  it("lists what the chosen issue is linked to, and by what", async () => {
    feedbackServer();

    renderWithQuery(<IssueMapPage />);
    await chooseIssue("구축함 인도 지연");

    const row = rowOf(await screen.findByRole("button", { name: "Compare with 후속 보도" }));
    expect(within(row).getByText("Same person")).toBeInTheDocument();
    expect(within(row).getByText("Same context")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Compare with 구축함 예산 논란" })).not.toBeInTheDocument();
  });

  it("saves an answer with the session token and lists it", async () => {
    const { requests } = feedbackServer();

    renderWithQuery(<IssueMapPage />);
    await openPair();
    expect(screen.getByText(/The map links these two through the same person and the same context/)).toBeInTheDocument();
    await answer("Related", "같은 인물이 나온다");

    expect(
      await screen.findByText("Answer saved. The server confirmed that article scores and map links were not changed."),
    ).toBeInTheDocument();
    const [post] = feedbackCalls(requests, "POST");
    expect(post.body).toEqual({ source: "cluster-1", target: "cluster-2", verdict: "related", note: "같은 인물이 나온다" });
    expect(post.headers["x-csrf-token"]).toBe("csrf-test-token");
    expect(within(answers()).getByText("Related")).toBeInTheDocument();
    expect(within(answers()).getByText("같은 인물이 나온다")).toBeInTheDocument();
    expect(screen.getByText(/Answer so far: Related/)).toBeInTheDocument();
  });

  it("does not say scores were left alone unless the server says so", async () => {
    feedbackServer({ postReply: () => ({ status: 200, body: { status: "ok", feedback: [] } }) });

    renderWithQuery(<IssueMapPage />);
    await openPair();
    await answer("Related");

    expect(await screen.findByText("Answer saved.")).toBeInTheDocument();
    expect(screen.queryByText(/The server confirmed/)).not.toBeInTheDocument();
  });

  it("judges a pair the map did not link", async () => {
    const { requests } = feedbackServer();

    renderWithQuery(<IssueMapPage />);
    await chooseIssue("구축함 인도 지연");
    await userEvent.type(await screen.findByRole("searchbox", { name: "Find another issue on the map" }), "예산");
    await userEvent.click(await screen.findByRole("button", { name: "Choose 구축함 예산 논란" }));

    expect(screen.getByText("The map doesn't link these two.")).toBeInTheDocument();
    await answer("Not related");

    await screen.findByText(/Answer saved/);
    expect(feedbackCalls(requests, "POST")[0].body).toEqual({
      source: "cluster-1",
      target: "cluster-3",
      verdict: "unrelated",
      note: "",
    });
  });

  it("keeps saving off until earlier answers have loaded", async () => {
    const { state } = feedbackServer();
    state.failList = true;

    renderWithQuery(<IssueMapPage />);
    await openPair();

    expect(await screen.findByText("answers unavailable")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("radio", { name: "Related" }));
    expect(saveButton()).toBeDisabled();
    expect(screen.getByText("You can save once the earlier answers have loaded.")).toBeInTheDocument();

    state.failList = false;
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(saveButton()).toBeEnabled());
  });

  it("gets a fresh token when the session changed, so pressing Save again works", async () => {
    const { requests, state } = feedbackServer();

    renderWithQuery(<IssueMapPage />);
    await openPair();
    await userEvent.click(screen.getByRole("radio", { name: "Related" }));
    await waitFor(() => expect(saveButton()).toBeEnabled());

    state.token = "csrf-after-restart";
    await userEvent.click(saveButton());

    expect(
      await screen.findByText("Your session changed, so the server didn't save that. Please try again."),
    ).toBeInTheDocument();
    await waitFor(() => expect(feedbackCalls(requests, "GET")).toHaveLength(2));
    await waitFor(() => expect(saveButton()).toBeEnabled());
    await userEvent.click(saveButton());

    expect(await screen.findByText(/Answer saved/)).toBeInTheDocument();
    expect(feedbackCalls(requests, "POST").map((post) => post.headers["x-csrf-token"]))
      .toEqual(["csrf-test-token", "csrf-after-restart"]);
  });

  it("shows the server's reason when it refuses a save", async () => {
    feedbackServer({ postReply: () => ({ status: 400, body: { error: "서로 다른 저장된 이슈 두 개를 선택하세요." } }) });

    renderWithQuery(<IssueMapPage />);
    await openPair();
    await answer("Related");

    expect(await screen.findByRole("alert")).toHaveTextContent("서로 다른 저장된 이슈 두 개를 선택하세요.");
  });

  it("loads an earlier answer back into the form to change it", async () => {
    feedbackServer({ rows: [makeRelationFeedbackRow({ verdict: "unrelated", note: "다른 사건" })] });

    renderWithQuery(<IssueMapPage />);
    await chooseIssue("구축함 인도 지연");
    await userEvent.click(await within(answers()).findByRole("button", { name: "Edit the answer about 후속 보도" }));

    expect(screen.getByRole("button", { name: "Change 후속 보도" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Not related" })).toBeChecked();
    expect(screen.getByLabelText("Why? (optional)")).toHaveValue("다른 사건");
  });

  it("withdraws an answer and keeps it listed as withdrawn", async () => {
    const { requests } = feedbackServer({ rows: [makeRelationFeedbackRow({ verdict: "related", note: "같은 인물" })] });

    renderWithQuery(<IssueMapPage />);
    await chooseIssue("구축함 인도 지연");
    await userEvent.click(await within(answers()).findByRole("button", { name: "Withdraw the answer about 후속 보도" }));

    expect(await within(answers()).findByText("Withdrawn")).toBeInTheDocument();
    expect(within(answers()).getByText(/Answer withdrawn\. It stays in the record, marked as withdrawn\./)).toBeInTheDocument();
    expect(within(answers()).queryByRole("button", { name: /Withdraw answer/ })).not.toBeInTheDocument();
    expect(feedbackCalls(requests, "POST")[0].body).toEqual({
      source: "cluster-1",
      target: "cluster-2",
      verdict: "withdrawn",
      note: "같은 인물",
    });
  });

  it("keeps Withdraw off, and says why, while a fresh session token is on its way", async () => {
    const { requests, state } = feedbackServer({ rows: [makeRelationFeedbackRow({ verdict: "related", note: "같은 인물" })] });
    // 답 목록을 다시 받는 요청을 붙잡아 둘 수 있게 한다. 느린 서버에서 새 토큰이 오기까지의 틈이다.
    const answerFromServer = globalThis.fetch;
    let release: () => void = () => {};
    let holding = false;
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      if (holding && (init?.method ?? "GET") === "GET" && String(input).startsWith("/api/issue-relation-feedback")) {
        await new Promise<void>((resolve) => { release = resolve; });
      }
      return answerFromServer(input, init);
    }) as typeof fetch;

    renderWithQuery(<IssueMapPage />);
    await chooseIssue("구축함 인도 지연");
    const withdraw = await within(answers()).findByRole("button", { name: "Withdraw the answer about 후속 보도" });
    await waitFor(() => expect(withdraw).toBeEnabled());

    holding = true;
    state.token = "csrf-after-restart";
    await userEvent.click(withdraw);

    // 403을 받고 새 토큰을 받는 중이다. 예전에는 이때 다시 눌러도 아무 요청도, 아무 말도 없었다.
    expect(await within(answers()).findByText("Your session changed, so the server didn't save that. Please try again."))
      .toBeInTheDocument();
    await waitFor(() => expect(withdraw).toBeDisabled());
    expect(within(answers()).getByText("You can save once the earlier answers have loaded.")).toBeInTheDocument();

    holding = false;
    release();
    await waitFor(() => expect(withdraw).toBeEnabled());
    expect(within(answers()).queryByText("You can save once the earlier answers have loaded.")).not.toBeInTheDocument();
    await userEvent.click(withdraw);

    expect(await within(answers()).findByText(/Answer withdrawn/)).toBeInTheDocument();
    expect(feedbackCalls(requests, "POST").map((post) => post.headers["x-csrf-token"]))
      .toEqual(["csrf-test-token", "csrf-after-restart"]);
  });

  it("names the other issue even when the server stored the pair the other way round", async () => {
    feedbackServer({ rows: [makeRelationFeedbackRow({ source: "cluster-1", target: "cluster-2" })] });

    renderWithQuery(<IssueMapPage />);
    await chooseIssue("후속 보도");

    expect(await within(answers()).findByText("구축함 인도 지연")).toBeInTheDocument();
  });

  it("starts over when a different issue is picked", async () => {
    feedbackServer();

    renderWithQuery(<IssueMapPage />);
    await openPair();
    await answer("Related");
    await screen.findByText(/Answer saved/);

    await userEvent.click(screen.getByRole("button", { name: "Change 구축함 인도 지연" }));

    expect(screen.getByRole("searchbox", { name: "Find an issue on the map" })).toBeInTheDocument();
    expect(screen.queryByText(/Answer saved/)).not.toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Answers about this issue" })).not.toBeInTheDocument();
  });

  it("does not carry the last result over when the same issue is picked again", async () => {
    feedbackServer({ rows: [makeRelationFeedbackRow({ verdict: "related" })] });

    renderWithQuery(<IssueMapPage />);
    await chooseIssue("구축함 인도 지연");
    await userEvent.click(await within(answers()).findByRole("button", { name: "Withdraw the answer about 후속 보도" }));
    await within(answers()).findByText(/Answer withdrawn/);

    await userEvent.click(screen.getByRole("button", { name: "Change 구축함 인도 지연" }));
    await chooseIssue("구축함 인도 지연");

    expect(await within(answers()).findByText("Withdrawn")).toBeInTheDocument();
    expect(screen.queryByText(/Answer withdrawn/)).not.toBeInTheDocument();
  });

  it("leaves the check out when the map has fewer than two issues", async () => {
    feedbackServer({ map: makeIssueMap({ node_count: 1, nodes: [makeMapNode()] }) });

    renderWithQuery(<IssueMapPage />);

    await screen.findByText(/count only the 1 top-ranked issue,/);
    expect(screen.queryByText("Check a link")).not.toBeInTheDocument();
  });
});

describe("IssueMapPage link check in another language", () => {
  it("walks through the whole flow in Korean, including a changed session", async () => {
    const { state } = feedbackServer();

    renderWithQuery(<IssueMapPage />, { language: "ko" });

    // 버튼 이름까지 한국어여야 키보드·스크린 리더 사용자도 흐름을 따라갈 수 있다.
    await userEvent.click(await screen.findByRole("button", { name: "구축함 인도 지연 고르기" }));
    await userEvent.click(await screen.findByRole("button", { name: "후속 보도와 견주기" }));
    // 조사는 앞말 받침에 맞춘다. 예전에는 "(으)로"로 얼버무렸다.
    expect(screen.getByText("지도는 이 둘을 같은 인물, 같은 맥락으로 이었어요.")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("radio", { name: "관련 있음" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "답 저장" })).toBeEnabled());

    state.token = "csrf-after-restart";
    await userEvent.click(screen.getByRole("button", { name: "답 저장" }));

    expect(await screen.findByText("서버 세션이 바뀌어서 저장이 거절됐어요. 한 번 더 눌러 주세요."))
      .toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("button", { name: "답 저장" })).toBeEnabled());
    await userEvent.click(screen.getByRole("button", { name: "답 저장" }));

    expect(await screen.findByText(/답을 저장했어요\./)).toBeInTheDocument();
  });
});

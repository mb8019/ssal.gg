import { afterEach, describe, expect, it, vi } from "vitest";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { makeServerHealth, makeTrendIssue, makeTrendRanking } from "@/test/fixtures";
import { termValue } from "@/test/outline";
import { renderWithQuery } from "@/test/renderWithQuery";
import { restoreFetch, stubFetch, type StubbedRequest } from "@/test/stubFetch";
import type { TrendMember } from "@pages/liveTrends/model/liveTrends.types";

import TrendMonitorPage from "./TrendMonitorPage";

const originalFetch = globalThis.fetch;
afterEach(() => restoreFetch(originalFetch));

type Reply = { status: number; body: unknown };

/** 이슈에 묶인 기사 하나. 라벨은 이 기사마다 단다. */
const member = (id: string): TrendMember => ({
  id,
  title: `기사 ${id}`,
  url: `https://example.com/${id}`,
  source_name: "연합뉴스",
  source_type: "news",
  published_at: "2026-09-07T05:00:00Z",
  label_status: "unlabeled",
  sentiment_label: "",
});

/** 기사 셋이 묶인 이슈(기본 픽스처는 기사 수만 3이고 목록은 비어 있다). */
const issueWithArticles = (overrides: Parameters<typeof makeTrendIssue>[0] = {}) => makeTrendIssue({
  items: [member("item-1"), member("item-2"), member("item-3")],
  ...overrides,
});

/** 서버가 기사 하나의 라벨을 저장하고 돌려주는 답. */
const savedItem = (request: StubbedRequest): Reply => {
  const body = request.body as { item_id: string; label: string; note: string };
  return {
    status: 200,
    body: { status: "ok", item: { ...member(body.item_id), label_status: "labeled", sentiment_label: body.label, label_note: body.note } },
  };
};

const stub = ({ ranking, label }: { ranking?: Reply; label?: Reply | ((request: StubbedRequest) => Reply) }) =>
  stubFetch((url, request) => {
    if (url.includes("/api/trend-ranking")) return ranking ?? { status: 200, body: makeTrendRanking({ items: [issueWithArticles()] }) };
    if (url.includes("/api/trend-label")) {
      if (!label) return savedItem(request);
      return typeof label === "function" ? label(request) : label;
    }
    return undefined;
  });

const labelPosts = (requests: StubbedRequest[]) => requests
  .filter((request) => request.url.includes("/api/trend-label"))
  .map((request) => request.body);

describe("TrendMonitorPage", () => {
  it("shows the error state when the issue list cannot be loaded", async () => {
    stub({ ranking: { status: 500, body: { error: "ranking unavailable" } } });

    renderWithQuery(<TrendMonitorPage />);

    expect(await screen.findByText("Unable to load Trend Monitor")).toBeInTheDocument();
    expect(screen.getByText("ranking unavailable")).toBeInTheDocument();
  });

  it("counts how many issues still need a label", async () => {
    stub({
      ranking: {
        status: 200,
        body: makeTrendRanking({
          count: 2,
          items: [
            makeTrendIssue({ issue_id: "issue-1", group_label: "unlabeled" }),
            makeTrendIssue({ issue_id: "issue-2", title: "두 번째 이슈", group_label: "positive" }),
          ],
        }),
      },
    });

    renderWithQuery(<TrendMonitorPage />);

    // "Labeled"는 상단 지표 칸과 각 이슈 카드 양쪽에 나온다. 첫 카드(지표) 안에서만 읽는다.
    await screen.findByText("Remaining", { selector: "dt" });
    const metrics = screen.getAllByRole("heading", { level: 2 })[0].closest("[data-slot=card]") as HTMLElement;
    expect(termValue("Labeled", metrics)).toBe("1");
    expect(termValue("Remaining", metrics)).toBe("1");
  });

  it("names each issue the way Live Trends does and links it to that issue's page", async () => {
    stub({
      ranking: {
        status: 200,
        body: makeTrendRanking({
          items: [makeTrendIssue({
            issue_id: "issue-9",
            title: "여인형 징역 18년 | 연합뉴스",
            source_names: ["연합뉴스 RSS"],
            group_keywords: ["여인형", "연합뉴스", "지휘부"],
          })],
        }),
      },
    });

    renderWithQuery(<TrendMonitorPage />);

    // 제목 끝의 매체 이름은 떼고, 요약·기사를 한 화면에서 볼 수 있는 이슈 화면으로 잇는다.
    const heading = await screen.findByRole("heading", { level: 3, name: "여인형 징역 18년" });
    expect(within(heading).getByRole("link")).toHaveAttribute("href", "/live-trends/issue-9");
    const card = heading.closest("article") as HTMLElement;
    expect(within(card).getByText("여인형")).toBeInTheDocument();
    expect(within(card).getByText("지휘부")).toBeInTheDocument();
    expect(within(card).getByRole("textbox", { name: "Note for 여인형 징역 18년" })).toBeInTheDocument();
  });

  /**
   * 이슈 하나(issue_id)로 다는 길은 서버가 30일치 기사 전부를 한 쌍씩 견준 뒤에야 저장해서 몇 분이 걸렸다.
   * 그 길로 보내면 다시 "저장 중…"에 멈춘다. 이슈에 묶인 기사마다 item_id로 보내야 한다.
   */
  it("labels the issue article by article, never through the slow issue-wide save", async () => {
    const requests = stub({});

    renderWithQuery(<TrendMonitorPage />);
    await screen.findByText("환율 급등에 수입물가 자극");

    await userEvent.type(screen.getByRole("textbox"), "환율 부담");
    await userEvent.click(screen.getByRole("button", { name: "Positive" }));
    await screen.findByText("Saved as Positive · 3 articles");

    expect(requests.filter((request) => request.url.includes("/api/trend-label")).every((request) => request.method === "POST")).toBe(true);
    expect(labelPosts(requests)).toEqual([
      { item_id: "item-1", label: "positive", note: "환율 부담" },
      { item_id: "item-2", label: "positive", note: "환율 부담" },
      { item_id: "item-3", label: "positive", note: "환율 부담" },
    ]);
    expect(labelPosts(requests).some((body) => body !== null && typeof body === "object" && "issue_id" in body)).toBe(false);
  });

  it("reports how many articles the label covered, under the issue that was pressed", async () => {
    stub({});

    renderWithQuery(<TrendMonitorPage />);
    await screen.findByText("환율 급등에 수입물가 자극");

    await userEvent.click(screen.getByRole("button", { name: "Negative" }));

    const card = screen.getByRole("article");
    expect(await within(card).findByText("Saved as Negative · 3 articles")).toBeInTheDocument();
  });

  it("shows the saved label on the issue at once, though the server's list still has the old one", async () => {
    // 수집 중에는 서버가 순위를 새로 만들지 않아, 다시 받아도 한동안 "라벨 없음"이 온다.
    stub({});

    renderWithQuery(<TrendMonitorPage />);
    const card = await screen.findByRole("article");
    expect(within(card).getByText("Unlabeled")).toBeInTheDocument();

    await userEvent.click(within(card).getByRole("button", { name: "Positive" }));
    await within(card).findByText("Saved as Positive · 3 articles");

    expect(within(card).queryByText("Unlabeled")).not.toBeInTheDocument();
    expect(within(card).getAllByText("Positive")).toHaveLength(2);
    expect(within(card).getByText("3 articles · 2 outlets · 3/3 labeled")).toBeInTheDocument();
    expect(await screen.findByRole("progressbar", { name: "1 of 1 issue labeled" })).toBeInTheDocument();
  });

  it("counts the articles as they are saved", async () => {
    const requests = stub({});
    // 둘째 기사의 저장을 붙잡아 둔다.
    const answerFromServer = globalThis.fetch;
    let release: () => void = () => {};
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input).includes("/api/trend-label") && String(init?.body).includes("item-2")) {
        await new Promise<void>((resolve) => { release = resolve; });
      }
      return answerFromServer(input, init);
    }) as typeof fetch;

    renderWithQuery(<TrendMonitorPage />);
    await userEvent.click(await screen.findByRole("button", { name: "Positive" }));

    expect(await screen.findByRole("button", { name: /^Saving… 1\/3 · \d+s$/ })).toBeDisabled();
    await act(async () => release());
    expect(await screen.findByText("Saved as Positive · 3 articles")).toBeInTheDocument();
    expect(labelPosts(requests)).toHaveLength(3);
  });

  it("skips an article the server no longer keeps, and says so", async () => {
    stub({
      label: (request) => ((request.body as { item_id: string }).item_id === "item-2"
        ? { status: 400, body: { error: "item not found" } }
        : savedItem(request)),
    });

    renderWithQuery(<TrendMonitorPage />);
    await userEvent.click(await screen.findByRole("button", { name: "Positive" }));

    expect(await screen.findByText("Saved as Positive · 2 articles (1 no longer on the server, skipped)")).toBeInTheDocument();
  });

  // 화면의 목록이 낡아 이슈의 기사가 서버에 하나도 남지 않았을 때. 예전에는 코드의 영어 문장
  // ("none of this issue's articles are on the server any more")이 한국어 화면에도 그대로 나왔다.
  it("says the list is out of date when every article of the issue has left the server, in the chosen language", async () => {
    const gone = { status: 400, body: { error: "item not found" } };

    const requests = stub({ label: gone });
    const english = renderWithQuery(<TrendMonitorPage />);
    await userEvent.click(await screen.findByRole("button", { name: "Positive" }));
    expect(await within(screen.getByRole("article")).findByRole("alert")).toHaveTextContent(
      "Nothing was saved. All 3 of this issue's articles are no longer on the server's list, so there is nothing to label. Refresh the list.",
    );
    // 서버가 실패한 것이 아니다. "저장하지 못했다"는 실패 문장과 섞지 않고, 기사마다 물어는 본다.
    expect(screen.queryByText(/Could not save/)).not.toBeInTheDocument();
    expect(labelPosts(requests)).toHaveLength(3);
    // 다시 누를 수 있다.
    expect(screen.getByRole("button", { name: "Positive" })).toBeEnabled();
    english.unmount();

    stub({ label: gone });
    const korean = renderWithQuery(<TrendMonitorPage />, { language: "ko" });
    await userEvent.click(await screen.findByRole("button", { name: "긍정" }));
    const said = await within(screen.getByRole("article")).findByRole("alert");
    expect(said).toHaveTextContent("저장된 것이 없어요. 이 이슈의 기사 3개가 모두 서버 목록에서 빠져서 라벨을 달 수 없어요. 위의 새로 받기를 눌러 목록을 다시 받아 주세요.");
    expect(said.textContent).not.toMatch(/[A-Za-z]{4,}/);
    korean.unmount();

    stub({ label: gone });
    renderWithQuery(<TrendMonitorPage />, { language: "ja" });
    await userEvent.click(await screen.findByRole("button", { name: "肯定" }));
    expect((await within(screen.getByRole("article")).findByRole("alert")).textContent).toMatch(/^保存されたものはありません。このトピックの記事3件はすべて/);
  });

  it("stops at the first article that fails, and keeps the issue list", async () => {
    const requests = stub({ label: { status: 400, body: { error: "label must be positive or negative" } } });

    renderWithQuery(<TrendMonitorPage />);
    await screen.findByText("환율 급등에 수입물가 자극");

    await userEvent.click(screen.getByRole("button", { name: "Positive" }));

    expect(await within(screen.getByRole("article")).findByRole("alert")).toHaveTextContent("Could not save. label must be positive or negative");
    // 나머지 기사를 계속 보내지 않는다.
    expect(labelPosts(requests)).toHaveLength(1);
    // 저장 실패가 목록 조회 실패로 번지지 않아야 한다.
    expect(screen.getByText("환율 급등에 수입물가 자극")).toBeInTheDocument();
    expect(screen.queryByText("Unable to load Trend Monitor")).not.toBeInTheDocument();
  });

  it("cannot label an issue the server sent without its articles", async () => {
    const requests = stub({ ranking: { status: 200, body: makeTrendRanking({ items: [makeTrendIssue({ items: [] })] }) } });

    renderWithQuery(<TrendMonitorPage />);
    const card = await screen.findByRole("article");

    expect(within(card).getByRole("button", { name: "Positive" })).toBeDisabled();
    expect(within(card).getByRole("button", { name: "Negative" })).toBeDisabled();
    expect(within(card).getByText("The server sent no articles for this issue, so it cannot be labelled.")).toBeInTheDocument();
    expect(labelPosts(requests)).toHaveLength(0);
  });

  it("clears the note once it is saved, so the next label does not send it again", async () => {
    const requests = stub({});

    renderWithQuery(<TrendMonitorPage />);
    await screen.findByText("환율 급등에 수입물가 자극");

    await userEvent.type(screen.getByRole("textbox"), "비꼬는 제목");
    await userEvent.click(screen.getByRole("button", { name: "Positive" }));
    await screen.findByText("Saved as Positive · 3 articles");

    expect(screen.getByRole("textbox")).toHaveValue("");

    // 잘못 눌러 바로 반대 라벨로 고친다. 예전에는 앞의 메모가 말없이 같이 보내졌다.
    await userEvent.click(screen.getByRole("button", { name: "Negative" }));
    await waitFor(() => expect(labelPosts(requests)).toHaveLength(6));
    expect(labelPosts(requests).map((body) => (body as { label: string; note: string }))).toEqual([
      ...["item-1", "item-2", "item-3"].map((item_id) => ({ item_id, label: "positive", note: "비꼬는 제목" })),
      ...["item-1", "item-2", "item-3"].map((item_id) => ({ item_id, label: "negative", note: "" })),
    ]);
  });

  it("keeps a note typed while the label was still saving", async () => {
    const requests = stub({});
    // 첫 기사의 저장을 붙잡아 두고, 그동안 다음 메모를 쓴다. 서버가 느리면 실제로 이렇게 된다.
    const answerFromServer = globalThis.fetch;
    let release: () => void = () => {};
    let held = false;
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input).includes("/api/trend-label") && !held) {
        held = true;
        await new Promise<void>((resolve) => { release = resolve; });
      }
      return answerFromServer(input, init);
    }) as typeof fetch;

    renderWithQuery(<TrendMonitorPage />);
    await screen.findByText("환율 급등에 수입물가 자극");

    const box = screen.getByRole("textbox");
    await userEvent.type(box, "첫 메모");
    await userEvent.click(screen.getByRole("button", { name: "Positive" }));
    await screen.findByRole("button", { name: /^Saving… 0\/3 · \d+s$/ });
    await userEvent.clear(box);
    await userEvent.type(box, "다음 메모");

    await act(async () => release());
    await screen.findByText("Saved as Positive · 3 articles");

    // 저장된 것은 "첫 메모"다. 저장하는 동안 새로 쓴 메모까지 지우면 안 된다.
    expect(labelPosts(requests).every((body) => (body as { note: string }).note === "첫 메모")).toBe(true);
    expect(box).toHaveValue("다음 메모");
  });

  it("keeps the note when the label could not be saved, so it can be sent again", async () => {
    stub({ label: { status: 500, body: { error: "label store unavailable" } } });

    renderWithQuery(<TrendMonitorPage />);
    await screen.findByText("환율 급등에 수입물가 자극");

    await userEvent.type(screen.getByRole("textbox"), "환율 부담");
    await userEvent.click(screen.getByRole("button", { name: "Positive" }));
    await screen.findByText(/label store unavailable/);

    expect(screen.getByRole("textbox")).toHaveValue("환율 부담");
  });

  it("lists the articles grouped under an issue", async () => {
    stub({
      ranking: {
        status: 200,
        body: makeTrendRanking({
          items: [makeTrendIssue({
            items: [{
              id: "item-1",
              title: "환율 1400원 돌파",
              url: "https://example.com/a",
              source_name: "연합뉴스",
              source_type: "news",
              published_at: "2026-09-07",
              label_status: "unlabeled",
              sentiment_label: "",
            }],
          })],
        }),
      },
    });

    renderWithQuery(<TrendMonitorPage />);

    await userEvent.click(await screen.findByText("Summary and 1 article"));

    const link = screen.getByRole("link", { name: "환율 1400원 돌파" });
    expect(link).toHaveAttribute("href", "https://example.com/a");
    expect(link).toHaveAttribute("target", "_blank");
  });

  it("keeps each issue short, with the summary and outlets folded away", async () => {
    stub({
      ranking: {
        status: 200,
        body: makeTrendRanking({
          items: [makeTrendIssue({
            source_names: ["연합뉴스 RSS", "연합뉴스", "한국경제 RSS"],
            item_count: 3,
            labeled_count: 1,
            popularity_score: 304.2,
            issue_brief: { summary: "11 linked items across 7 sources.", keywords: [] },
          })],
        }),
      },
    });

    renderWithQuery(<TrendMonitorPage />);

    const issue = await screen.findByRole("article");
    // 매체는 받아 온 길(RSS)을 떼고 한 번씩만 센다. 라벨을 정하는 데 쓰이지 않는 인기 점수는 두지 않는다.
    expect(within(issue).getByText("3 articles · 2 outlets · 1/3 labeled")).toBeInTheDocument();
    expect(within(issue).queryByText("304.2")).not.toBeInTheDocument();
    expect(within(issue).queryByText("11 linked items across 7 sources")).not.toBeInTheDocument();

    await userEvent.click(within(issue).getByText("Summary and 0 articles"));

    // 서버가 영어 틀로 만든 요약은 알아볼 수 있으면 고른 언어로 다시 쓴다(영어는 끝의 마침표 없이).
    expect(within(issue).getByText("11 linked items across 7 sources")).toBeInTheDocument();
    expect(within(issue).getByText("Outlets: 연합뉴스, 한국경제")).toBeInTheDocument();
  });

  it("shows how far the labelling has got", async () => {
    stub({
      ranking: {
        status: 200,
        body: makeTrendRanking({
          count: 4,
          items: [
            makeTrendIssue({ issue_id: "a", group_label: "positive" }),
            makeTrendIssue({ issue_id: "b", group_label: "negative" }),
            makeTrendIssue({ issue_id: "c", title: "셋째 이슈" }),
            makeTrendIssue({ issue_id: "d", title: "넷째 이슈" }),
          ],
        }),
      },
    });

    renderWithQuery(<TrendMonitorPage />);

    const bar = await screen.findByRole("progressbar", { name: "2 of 4 issues labeled" });
    expect(bar).toHaveAttribute("aria-valuenow", "2");
    expect(bar).toHaveAttribute("aria-valuemax", "4");
  });
});

describe("TrendMonitorPage in another language", () => {
  it("reads in Korean when Korean is chosen", async () => {
    stub({});

    renderWithQuery(<TrendMonitorPage />, { language: "ko" });

    expect(await screen.findByText("이슈 라벨 달기")).toBeInTheDocument();
    expect(screen.getByText("수집된 이슈에 긍정·부정 라벨을 달아 감정 데이터셋을 만들어요.")).toBeInTheDocument();
    expect(screen.getByText("남은 것")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "긍정" })).toBeInTheDocument();
  });

  it("says in Japanese how many articles a saved label touched", async () => {
    stub({});

    renderWithQuery(<TrendMonitorPage />, { language: "ja" });

    await userEvent.click(await screen.findByRole("button", { name: "肯定" }));

    expect(await screen.findByText("肯定として保存しました・記事3件")).toBeInTheDocument();
  });

  it("names a saved label in Korean on the issue's badge", async () => {
    stub({ ranking: { status: 200, body: makeTrendRanking({ items: [makeTrendIssue({ group_label: "positive" })] }) } });

    renderWithQuery(<TrendMonitorPage />, { language: "ko" });

    // 배지와 저장 버튼이 같은 말을 쓴다. 서버의 영어 값이 한국어 화면에 그대로 남으면 안 된다.
    const issue = await screen.findByRole("article");
    expect(within(issue).getAllByText("긍정")).toHaveLength(2);
    expect(within(issue).queryByText("positive")).not.toBeInTheDocument();
  });

  it("says in Korean how far the labelling has got and what each issue holds", async () => {
    stub({});

    renderWithQuery(<TrendMonitorPage />, { language: "ko" });

    expect(await screen.findByRole("progressbar", { name: "이슈 1개 중 0개에 라벨을 달았어요" })).toBeInTheDocument();
    expect(screen.getByText("기사 3개 · 매체 2곳 · 라벨 0/3")).toBeInTheDocument();
    expect(screen.getByText("요약과 기사 3건")).toBeInTheDocument();
  });
});

/**
 * 서버가 느리거나 답하지 않을 때. 기사마다 저장하는 길도 수집이 결과를 저장하는 동안에는 잠깐 기다린다.
 * 예전 화면은 기다리는 시간에 끝이 없어, 단추가 몇 분이고 "저장 중…"에 멈춰 있었고 무슨 일인지도 말하지 않았다.
 */
describe("TrendMonitorPage when the server is slow to save", () => {
  afterEach(() => vi.useRealTimers());

  const issueA = makeTrendIssue({ issue_id: "issue-a", title: "A 이슈", representative_title: "A 이슈", items: [member("a1"), member("a2")] });
  const issueB = makeTrendIssue({ issue_id: "issue-b", title: "B 이슈", representative_title: "B 이슈", items: [member("b1")] });

  /**
   * 라벨 저장이 답하지 않는 서버. 진짜 fetch처럼 기다리기를 멈추면(abort) AbortError로 끝난다.
   * hold에 적힌 기사는 release를 부를 때까지 붙잡고, 나머지는 곧바로 저장한다.
   */
  const slowServer = ({ hold, ranking, health }: {
    hold: string[];
    ranking: () => Reply;
    health?: () => Reply;
  }) => {
    const signals: Record<string, AbortSignal> = {};
    const releases: Record<string, () => void> = {};
    const posts: unknown[] = [];
    const json = (reply: Reply) => new Response(JSON.stringify(reply.body), {
      status: reply.status,
      headers: { "Content-Type": "application/json" },
    });
    globalThis.fetch = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("/api/trend-ranking")) return Promise.resolve(json(ranking()));
      if (url.includes("/api/health")) return Promise.resolve(json(health ? health() : { status: 500, body: { error: "no health" } }));
      if (url.includes("/api/trend-label")) {
        const body = JSON.parse(String(init?.body)) as { item_id: string; label: string; note: string };
        posts.push(body);
        const answer = json(savedItem({ url, method: "POST", body, headers: {} }));
        if (!hold.includes(body.item_id)) return Promise.resolve(answer);
        return new Promise<Response>((resolve, reject) => {
          if (init?.signal) signals[body.item_id] = init.signal;
          releases[body.item_id] = () => resolve(answer);
          init?.signal?.addEventListener("abort", () => reject(new DOMException("The operation was aborted.", "AbortError")));
        });
      }
      return Promise.resolve(json({ status: 404, body: { error: `unhandled ${url}` } }));
    }) as unknown as typeof fetch;
    return { signals, releases, posts };
  };

  const runningHealth = (overrides: Partial<ReturnType<typeof makeServerHealth>["collection_runtime"]> = {}) => makeServerHealth({
    collection_runtime: {
      ...makeServerHealth().collection_runtime,
      status: "running",
      running: true,
      current_stage: "snapshot_load",
      ...overrides,
    },
  });

  const cardOf = (title: string) => screen.getByText(title).closest("article") as HTMLElement;

  it("counts the seconds, says why it is slow, and stops waiting after a minute instead of hanging", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const server = slowServer({ hold: ["a1"], ranking: () => ({ status: 200, body: makeTrendRanking({ items: [issueA] }) }) });

    renderWithQuery(<TrendMonitorPage />);
    await screen.findByText("A 이슈");
    await user.type(screen.getByRole("textbox"), "환율 부담");
    await user.click(screen.getByRole("button", { name: "Positive" }));

    // 누른 단추만 몇 개째·몇 초째인지 적고, 두 단추 모두 누를 수 없다.
    const card = cardOf("A 이슈");
    expect(within(card).getByRole("button", { name: /^Saving… 0\/2 · \d+s$/ })).toBeDisabled();
    expect(within(card).getByRole("button", { name: "Negative" })).toBeDisabled();

    await act(() => vi.advanceTimersByTimeAsync(12_000));
    expect(within(card).getByRole("button", { name: /^Saving… 0\/2 · 1[2-3]s$/ })).toBeInTheDocument();
    expect(within(card).getByText(/saving can take longer/)).toBeInTheDocument();

    await act(() => vi.advanceTimersByTimeAsync(48_000));

    // 1분이 지나면 기다리기를 멈추고, 실패가 아니라 "됐는지 모른다"고 말한다. 다시 누를 수 있다.
    expect(server.signals.a1.aborted).toBe(true);
    expect(await within(card).findByText(/Saved 0 of 2 articles, then the server gave no answer for 60 seconds/)).toBeInTheDocument();
    expect(within(card).queryByRole("alert")).not.toBeInTheDocument();
    expect(within(card).getByRole("button", { name: "Positive" })).toBeEnabled();
    // 서버가 막혀 있는데 나머지 기사를 계속 보내지 않는다.
    expect(server.posts).toHaveLength(1);
    // 저장됐는지 모르므로 메모는 남긴다.
    expect(within(card).getByRole("textbox")).toHaveValue("환율 부담");
  });

  it("keeps each issue's save to itself, so a second issue can be labelled while the first waits", async () => {
    const server = slowServer({ hold: ["a1"], ranking: () => ({ status: 200, body: makeTrendRanking({ items: [issueA, issueB] }) }) });

    renderWithQuery(<TrendMonitorPage />);
    await screen.findByText("A 이슈");
    await userEvent.click(within(cardOf("A 이슈")).getByRole("button", { name: "Positive" }));
    await userEvent.click(within(cardOf("B 이슈")).getByRole("button", { name: "Negative" }));

    // B는 저장됐다고 B 아래에 적고, A는 여전히 기다린다. 예전에는 B를 누르면 A의 단추가 다시 풀렸다.
    expect(await within(cardOf("B 이슈")).findByText("Saved as Negative · 1 article")).toBeInTheDocument();
    expect(within(cardOf("A 이슈")).getByRole("button", { name: /^Saving…/ })).toBeDisabled();
    expect(within(cardOf("A 이슈")).queryByText(/Saved as/)).not.toBeInTheDocument();

    await act(async () => server.releases.a1());

    expect(await within(cardOf("A 이슈")).findByText("Saved as Positive · 2 articles")).toBeInTheDocument();
    expect(server.posts).toEqual([
      { item_id: "a1", label: "positive", note: "" },
      { item_id: "b1", label: "negative", note: "" },
      { item_id: "a2", label: "positive", note: "" },
    ]);
  });

  it("warns before labelling while the server is collecting, naming the stage and how long it has run", async () => {
    const startedAt = new Date(Date.now() - 3 * 60_000 - 5_000).toISOString();
    slowServer({
      hold: [],
      ranking: () => ({ status: 200, body: makeTrendRanking({ items: [issueA] }) }),
      health: () => ({ status: 200, body: runningHealth({ last_started_at: startedAt }) }),
    });

    renderWithQuery(<TrendMonitorPage />);

    expect(await screen.findByText(
      "The server is collecting right now (Loading saved data, 3 min in). Until it finishes, saving a label can take a few minutes, or fail.",
    )).toBeInTheDocument();
  });

  it("says nothing about collecting when the collector is idle", async () => {
    slowServer({
      hold: [],
      ranking: () => ({ status: 200, body: makeTrendRanking({ items: [issueA] }) }),
      health: () => ({ status: 200, body: makeServerHealth() }),
    });

    renderWithQuery(<TrendMonitorPage />);
    await screen.findByText("A 이슈");
    await waitFor(() => expect(vi.mocked(globalThis.fetch).mock.calls.some(([url]) => String(url).includes("/api/health"))).toBe(true));

    expect(screen.queryByText(/collecting right now/)).not.toBeInTheDocument();
  });

  it("checks the list again once collecting ends, and says a save that stopped waiting did go through", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    let collecting = true;
    let saved = false;
    slowServer({
      hold: ["a1"],
      ranking: () => ({
        status: 200,
        body: makeTrendRanking({ items: [saved ? { ...issueA, group_label: "positive", labeled_count: 2 } : issueA] }),
      }),
      health: () => ({ status: 200, body: collecting ? runningHealth() : makeServerHealth() }),
    });

    renderWithQuery(<TrendMonitorPage />);
    await screen.findByText(/collecting right now/);
    await user.click(screen.getByRole("button", { name: "Positive" }));
    await act(() => vi.advanceTimersByTimeAsync(60_000));
    const card = cardOf("A 이슈");
    await within(card).findByText(/stopped waiting/);

    // 서버는 수집이 끝난 뒤 늦게 저장했다. 머리글 상태가 다음에 "수집 끝"을 받으면 목록을 다시 받는다.
    collecting = false;
    saved = true;
    await act(() => vi.advanceTimersByTimeAsync(60_000));

    expect(await within(card).findByText("Confirmed: saved as Positive.")).toBeInTheDocument();
    expect(screen.queryByText(/collecting right now/)).not.toBeInTheDocument();
  });

  it("counts the seconds in Korean too", async () => {
    slowServer({ hold: ["a1"], ranking: () => ({ status: 200, body: makeTrendRanking({ items: [issueA] }) }) });

    renderWithQuery(<TrendMonitorPage />, { language: "ko" });
    await userEvent.click(await screen.findByRole("button", { name: "긍정" }));

    expect(await screen.findByRole("button", { name: /^저장 중… 0\/2 · \d+초$/ })).toBeDisabled();
  });
});

import { afterEach, describe, expect, it, vi } from "vitest";
import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";

import type { Language } from "@/i18n/dictionary";
import { makeTrendIssue, makeTrendRanking } from "@/test/fixtures";
import { renderWithQuery } from "@/test/renderWithQuery";
import { restoreFetch, stubFetch } from "@/test/stubFetch";

import type { TrendIssue } from "../model/liveTrends.types";
import LiveTrendsPage from "./LiveTrendsPage";
import TrendIssuePage from "./TrendIssuePage";

const originalFetch = globalThis.fetch;
afterEach(() => {
  vi.useRealTimers();
  restoreFetch(originalFetch);
});

const rankingReturns = (items: TrendIssue[]) => stubFetch((url) => (
  url.includes("/api/trend-ranking") ? { status: 200, body: makeTrendRanking({ count: items.length, items }) } : undefined
));

// 실제 앱처럼 순위와 이슈 화면을 같은 라우터에 둔다. 순위에서 눌러 들어오는 흐름도 이걸로 본다.
const renderAt = (path: string, language?: Language) => renderWithQuery(
  <Routes>
    <Route path="/live-trends" element={<LiveTrendsPage />} />
    <Route path="/live-trends/:issueId" element={<TrendIssuePage />} />
  </Routes>,
  { initialEntries: [path], language },
);

const member = (id: string, title: string, published_at: string) => ({
  id,
  title,
  url: `https://example.com/${id}`,
  source_name: "연합뉴스",
  source_type: "news",
  published_at,
  label_status: "unlabeled",
  sentiment_label: "",
});

describe("TrendIssuePage", () => {
  it("opens from the ranking, says where the issue stands, and leads back", async () => {
    rankingReturns([
      makeTrendIssue({ issue_id: "issue-1", title: "첫 번째 이슈" }),
      makeTrendIssue({ issue_id: "issue-2", title: "두 번째 이슈", group_keywords: ["프로포폴", "원장"] }),
    ]);

    renderAt("/live-trends");
    await userEvent.click(await screen.findByRole("link", { name: /두 번째 이슈/ }));

    expect(await screen.findByRole("heading", { level: 2, name: "두 번째 이슈" })).toBeInTheDocument();
    expect(screen.getByText("No. 2 right now")).toBeInTheDocument();
    expect(document.title).toBe("두 번째 이슈 | SSAL.GG");
    const keywords = screen.getByRole("region", { name: "Keywords" });
    expect(within(keywords).getAllByRole("listitem").map((item) => item.textContent)).toEqual(["프로포폴", "원장"]);

    await userEvent.click(screen.getByRole("link", { name: "Back to the ranking" }));
    expect(await screen.findByText("Issue ranking")).toBeInTheDocument();
  });

  it("opens an issue from the ranking without asking for the ranking again within the minute", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const requests = rankingReturns([makeTrendIssue({ issue_id: "issue-1", title: "첫 번째 이슈" })]);
    const rankingCalls = () => requests.filter((request) => request.url.includes("/api/trend-ranking")).length;

    renderAt("/live-trends");
    const link = await screen.findByRole("link", { name: /첫 번째 이슈/ });
    // 순위를 45초 동안 읽다가 이슈를 연다. 앱 기본값(30초)이면 이때 322KB를 또 받았다.
    vi.setSystemTime(Date.now() + 45_000);
    await userEvent.click(link);

    expect(await screen.findByRole("heading", { level: 2, name: "첫 번째 이슈" })).toBeInTheDocument();
    expect(rankingCalls()).toBe(1);
  });

  it("lists the issue's articles, newest first, each opening in a new tab", async () => {
    rankingReturns([makeTrendIssue({
      items: [
        member("old", "먼저 나온 기사", "2026-09-20T01:00:00Z"),
        member("new", "나중에 나온 기사", "2026-09-21T01:00:00Z"),
        member("old", "먼저 나온 기사", "2026-09-20T01:00:00Z"),
        // 같은 매체의 같은 기사가 다른 주소(RSS와 웹)로 한 번 더 들어온 경우다.
        { ...member("new-rss", "나중에 나온 기사", "2026-09-21T00:30:00Z") },
      ],
    })]);

    renderAt("/live-trends/issue-1");

    const articles = (await screen.findByText("Source articles")).closest("[data-slot=card]") as HTMLElement;
    const links = within(articles).getAllByRole("link");
    // 같은 기사가 두 번 들어와도 한 번만 보인다.
    expect(links.map((link) => link.textContent)).toEqual(["나중에 나온 기사", "먼저 나온 기사"]);
    expect(links[0]).toHaveAttribute("href", "https://example.com/new");
    expect(links[0]).toHaveAttribute("target", "_blank");
    expect(links[0]).toHaveAttribute("rel", "noreferrer");
  });

  it("orders articles by the real moment, whatever time zone each outlet writes in", async () => {
    rankingReturns([makeTrendIssue({
      items: [
        member("korea", "한국 시각으로 적은 기사", "2026-09-21T09:00:00+09:00"),
        member("utc", "세계 표준시로 적은 기사", "2026-09-21T01:00:00Z"),
      ],
    })]);

    renderAt("/live-trends/issue-1");

    const articles = (await screen.findByText("Source articles")).closest("[data-slot=card]") as HTMLElement;
    // 한국 시각 09:00은 세계 표준시 00:00이라 01:00Z보다 먼저 나온 기사다.
    expect(within(articles).getAllByRole("link").map((link) => link.textContent))
      .toEqual(["세계 표준시로 적은 기사", "한국 시각으로 적은 기사"]);
  });

  it("corrects a Korean time the server wrote as universal time, instead of dating it in the future", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-09-22T07:10:00Z"));
    rankingReturns([makeTrendIssue({
      items: [
        // 한국 시각 15:50(세계 표준시 06:50)을 "15:50Z"로 적었다. 수집기는 07:03에 모았다.
        { ...member("shifted", "시각이 잘못 적힌 기사", "2026-09-22T15:50:00Z"), collected_at: "2026-09-22T07:03:00Z" },
        member("right", "시각이 제대로 적힌 기사", "2026-09-22T07:00:00Z"),
      ],
    })]);

    renderAt("/live-trends/issue-1");

    const articles = (await screen.findByText("Source articles")).closest("[data-slot=card]") as HTMLElement;
    expect(within(articles).getAllByRole("link").map((link) => link.textContent))
      .toEqual(["시각이 제대로 적힌 기사", "시각이 잘못 적힌 기사"]);
    expect(within(articles).getByText(/20 minutes ago/)).toBeInTheDocument();
    expect(within(articles).queryByText(/in \d+ hours/)).not.toBeInTheDocument();
  });

  it("falls back to up to three bare links when no article list came", async () => {
    const sample_urls = [1, 2, 3, 4].map((n) => `https://example.com/article/${n}`);
    rankingReturns([makeTrendIssue({ items: [], sample_urls })]);

    renderAt("/live-trends/issue-1");

    expect(await screen.findByRole("link", { name: "Source 1" })).toHaveAttribute("href", "https://example.com/article/1");
    expect(screen.getByRole("link", { name: "Source 3" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Source 4" })).not.toBeInTheDocument();
  });

  it("says so when the issue came with no links at all", async () => {
    rankingReturns([makeTrendIssue({ items: [], sample_urls: [] })]);

    renderAt("/live-trends/issue-1");

    expect(await screen.findByText("No article links came with this issue.")).toBeInTheDocument();
  });

  it("keeps showing the issue being read when a fresh ranking no longer has it", async () => {
    let items = [makeTrendIssue({ issue_id: "issue-1", title: "읽고 있던 이슈" })];
    stubFetch((url) => (
      url.includes("/api/trend-ranking") ? { status: 200, body: makeTrendRanking({ count: items.length, items }) } : undefined
    ));

    const { queryClient } = renderAt("/live-trends/issue-1");
    expect(await screen.findByText("No. 1 right now")).toBeInTheDocument();

    // 1분 뒤 새로 받은 순위에서 이 이슈가 빠졌다. 읽던 화면이 통째로 "순위에 없어요"로 바뀌면 안 된다.
    items = [makeTrendIssue({ issue_id: "issue-2", title: "새로 오른 이슈" })];
    await act(() => queryClient.invalidateQueries());

    expect(await screen.findByText("Out of the ranking")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "읽고 있던 이슈" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("This issue has just dropped out of the top 10.");
    expect(screen.queryByText("This issue is not in the ranking now")).not.toBeInTheDocument();
  });

  it("explains an issue that has left the ranking since the link was made", async () => {
    rankingReturns([makeTrendIssue({ issue_id: "issue-1" })]);

    renderAt("/live-trends/issue-gone");

    expect(await screen.findByText("This issue is not in the ranking now")).toBeInTheDocument();
    expect(screen.getByText(/dropped out of the top 10/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to the ranking" })).toHaveAttribute("href", "/live-trends");
  });

  it("reads in Korean when Korean is chosen", async () => {
    rankingReturns([makeTrendIssue({ issue_id: "issue-1" })]);

    renderAt("/live-trends/issue-1", "ko");

    expect(await screen.findByText("지금 1위")).toBeInTheDocument();
    expect(screen.getByText("근거 기사")).toBeInTheDocument();
    expect(screen.getByText("보도 범위")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "순위로 돌아가기" })).toBeInTheDocument();
  });
});

/**
 * 서버의 평가(분위기·편향·논리·근거·신뢰도)는 실제 결과와 대조되기 전까지 라벨도 숫자도 보이지 않아야 한다.
 * 실제 응답처럼 점수와 라벨을 함께 넣고, 화면에 새어 나오지 않는지 본다.
 */
describe("TrendIssuePage assessment", () => {
  it("keeps coverage in view, since counting articles is not a judgment", async () => {
    rankingReturns([makeTrendIssue()]);

    renderAt("/live-trends/issue-1");

    expect(await screen.findByText("Coverage")).toBeInTheDocument();
    expect(screen.getByText("Total")).toBeInTheDocument();
  });

  it("writes the server's one-line summary in Korean, leaving out the unchecked mood", async () => {
    rankingReturns([makeTrendIssue({
      issue_brief: {
        summary: "13 linked items across 10 sources. centered on 환율, 금리. with 60 additional related materials from deep "
          + "exploration. 6 of them already include text previews. while title sentiment currently looks negative.",
        keywords: [],
      },
    })]);

    renderAt("/live-trends/issue-1", "ko");

    expect(await screen.findByText(
      "기사 13건 · 매체 10곳 · 중심 낱말 환율, 금리 · 더 찾아본 관련 자료 60건(그중 6건은 본문 미리보기 있음)",
    )).toBeInTheDocument();
    expect(screen.queryByText(/linked items|negative/)).not.toBeInTheDocument();
  });

  it("names the first three outlets and counts the rest", async () => {
    rankingReturns([makeTrendIssue({ source_names: ["연합뉴스", "뉴스1", "KBS", "MBC", "SBS"] })]);

    renderAt("/live-trends/issue-1");

    expect(await screen.findByText("연합뉴스, 뉴스1, KBS and 2 more")).toHaveAttribute("title", "연합뉴스, 뉴스1, KBS, MBC, SBS");
  });

  it("lists the issue's articles ten at a time", async () => {
    const items = Array.from({ length: 13 }, (_, index) => member(`m${index}`, `기사 ${index}번`, `2026-09-2${index % 5}T0${index % 9}:00:00Z`));
    rankingReturns([makeTrendIssue({ items, item_count: 13 })]);

    renderAt("/live-trends/issue-1");

    // 근거 기사 카드 안만 센다. 위의 사건 설명도 기사로 잇는다.
    const articles = (await screen.findByText("Source articles")).closest("[data-slot=card]") as HTMLElement;
    expect(within(articles).getAllByRole("link", { name: /^기사 \d+번$/ })).toHaveLength(10);
    await userEvent.click(screen.getByRole("button", { name: "Show 3 more" }));
    expect(within(articles).getAllByRole("link", { name: /^기사 \d+번$/ })).toHaveLength(13);
    expect(screen.queryByRole("button", { name: /^Show \d+ more$/ })).not.toBeInTheDocument();
  });

  it("folds why the server held back behind a one-line note", async () => {
    rankingReturns([makeTrendIssue({
      issue_quality: { decision_policy: { decision: "abstain", abstain: true, reasons: ["single_source_only"] } },
    })]);

    renderAt("/live-trends/issue-1");

    const note = await screen.findByRole("region", { name: "Assessment" });
    // 이슈 타임라인처럼 한 줄만 보이고, 까닭은 눌러야 펼쳐진다.
    expect(within(note).getByText("Only one source is covering it.").closest("details")).not.toHaveAttribute("open");
    await userEvent.click(within(note).getByText("Not judged"));
    expect(within(note).getByText("Only one source is covering it.").closest("details")).toHaveAttribute("open");
  });

  it("says the server held back its judgment, and shows none of its labels or numbers", async () => {
    const reliability = { label: "medium", score: 56.2, validation_status: "unvalidated_issue_projection" };
    rankingReturns([makeTrendIssue({
      issue_opinion: { label: "negative" },
      issue_quality: {
        bias: { label: "mixed_framing" },
        reliability,
        decision_policy: {
          decision: "abstain",
          abstain: true,
          reasons: ["insufficient_evaluation_data", "wide_prediction_interval", "some_new_reason"],
        },
      },
    })]);

    renderAt("/live-trends/issue-1");

    const note = await screen.findByRole("region", { name: "Assessment" });
    expect(within(note).getByText("Not judged")).toBeInTheDocument();
    expect(within(note).getByText("There is too little data to evaluate it.")).toBeInTheDocument();
    expect(within(note).getByText("The likely range is too wide.")).toBeInTheDocument();
    expect(within(note).getByText("some new reason")).toBeInTheDocument();
    // 라벨과 점수를 왜 안 보여 주는지도 같은 자리에서 말한다.
    expect(within(note).getByText(/stay hidden until they can be checked/)).toBeInTheDocument();
    expect(screen.queryByText(/56\.2/)).not.toBeInTheDocument();
    expect(screen.queryByText("negative")).not.toBeInTheDocument();
    expect(screen.queryByText("mixed framing")).not.toBeInTheDocument();
    expect(screen.queryByText(/medium/)).not.toBeInTheDocument();
  });

  it("hides labels the server never said were checked", async () => {
    rankingReturns([makeTrendIssue({
      issue_opinion: { label: "negative" },
      issue_quality: { bias: { label: "mixed_framing" }, logic: { label: "partial_support" } },
    })]);

    renderAt("/live-trends/issue-1");

    const note = await screen.findByRole("region", { name: "Assessment" });
    expect(within(note).getByText("Not checked yet")).toBeInTheDocument();
    expect(screen.queryByText("Mood")).not.toBeInTheDocument();
    expect(screen.queryByText("negative")).not.toBeInTheDocument();
    expect(screen.queryByText("partial support")).not.toBeInTheDocument();
  });

  it("lists the server's cautions when it does not hold back", async () => {
    const reliability = { label: "medium", score: 66.5, validation_status: "unvalidated_issue_projection" };
    rankingReturns([makeTrendIssue({
      issue_quality: {
        reliability,
        decision_policy: { decision: "publish_with_caution", abstain: false, reasons: ["single_source_only"] },
      },
    })]);

    renderAt("/live-trends/issue-1");

    const note = await screen.findByRole("region", { name: "Assessment" });
    expect(within(note).getByText("Not checked yet")).toBeInTheDocument();
    expect(within(note).getByText("Keep in mind")).toBeInTheDocument();
    expect(within(note).getByText("Only one source is covering it.")).toBeInTheDocument();
    expect(screen.queryByText(/66\.5/)).not.toBeInTheDocument();
  });

  it("shows the labels, tidied but without numbers, once the server says they were validated", async () => {
    const reliability = { label: "medium", score: 71.3, validation_status: "validated_against_outcomes" };
    rankingReturns([makeTrendIssue({
      issue_opinion: { label: "negative" },
      issue_quality: { bias: { label: "mixed_framing" }, logic: { label: "partial_support" }, reliability },
    })]);

    renderAt("/live-trends/issue-1");

    const note = await screen.findByRole("region", { name: "Assessment" });
    expect(within(note).getByText("Mood")).toBeInTheDocument();
    expect(within(note).getByText("negative")).toBeInTheDocument();
    // 영어 화면에서는 서버 라벨의 밑줄만 풀어 읽을 수 있게 한다.
    expect(within(note).getByText("mixed framing")).toBeInTheDocument();
    expect(within(note).getByText("partial support")).toBeInTheDocument();
    expect(within(note).getByText("Reliability")).toBeInTheDocument();
    expect(within(note).getByText("medium")).toBeInTheDocument();
    expect(within(note).queryByText("Not checked yet")).not.toBeInTheDocument();
    expect(screen.queryByText(/71\.3/)).not.toBeInTheDocument();
  });

  it("names the validated grades in Korean", async () => {
    const reliability = { label: "medium", score: 71.3, validation_status: "validated_against_outcomes" };
    rankingReturns([makeTrendIssue({
      issue_opinion: { label: "negative" },
      issue_quality: {
        bias: { label: "mixed_framing" },
        logic: { label: "brand_new_grade" },
        evidence_sufficiency: { label: "insufficient_evidence" },
        reliability,
      },
    })]);

    renderAt("/live-trends/issue-1", "ko");

    const note = await screen.findByRole("region", { name: "평가" });
    expect(within(note).getByText("부정")).toBeInTheDocument();
    expect(within(note).getByText("사실·의견 섞임")).toBeInTheDocument();
    expect(within(note).getByText("근거 부족")).toBeInTheDocument();
    expect(within(note).getByText("보통")).toBeInTheDocument();
    // 뜻을 모르는 등급은 밑줄만 풀어 그대로 둔다.
    expect(within(note).getByText("brand new grade")).toBeInTheDocument();
  });

  it("leaves the assessment out when the server sends no estimate", async () => {
    rankingReturns([makeTrendIssue({ issue_quality: null, issue_opinion: null })]);

    renderAt("/live-trends/issue-1");

    expect(await screen.findByText("Coverage")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Assessment" })).not.toBeInTheDocument();
  });

  it("explains a held-back assessment in Korean", async () => {
    rankingReturns([makeTrendIssue({
      issue_quality: { decision_policy: { decision: "abstain", abstain: true, reasons: ["insufficient_evaluation_data"] } },
    })]);

    renderAt("/live-trends/issue-1", "ko");

    const note = await screen.findByRole("region", { name: "평가" });
    expect(within(note).getByText("판단 보류")).toBeInTheDocument();
    expect(within(note).getByText("평가할 자료가 너무 적어요.")).toBeInTheDocument();
    expect(within(note).getByText(/분위기·편향·논리·근거·신뢰도 추정은/)).toBeInTheDocument();
  });
});

/**
 * 2026-11-10 팀 요청: "통계 설명보다 사건 설명을 먼저. 무슨 사건인가 → 새로 나온 내용은 무엇인가 → 근거 기사는 무엇인가.
 * 근거 없는 요약은 만들지 않고 해당 기사로 연결". 사건 설명은 기사 제목으로만 만들고 줄마다 그 기사로 잇는다.
 */
describe("TrendIssuePage event first", () => {
  const items = [
    member("later", "김포 공원 무인기 추락…육군 조사 착수", "2026-09-21T03:00:00Z"),
    member("first", "김포 공원에 군 무인기 추락", "2026-09-21T01:00:00Z"),
    member("echo", "군 무인기 추락 김포 공원", "2026-09-21T04:00:00Z"),
  ];

  it("tells what happened and what is new before the numbers, each line opening its article", async () => {
    rankingReturns([makeTrendIssue({ items, item_count: 3, issue_brief: { summary: "3 linked items across 2 sources." } })]);

    renderAt("/live-trends/issue-1");

    const event = await screen.findByRole("region", { name: "What this issue is about" });
    expect(within(event).getByRole("link", { name: "김포 공원에 군 무인기 추락" })).toHaveAttribute("href", "https://example.com/first");
    expect(within(event).getByRole("link", { name: "김포 공원 무인기 추락…육군 조사 착수" })).toHaveAttribute("href", "https://example.com/later");
    expect(within(event).getByText("New in this report: 육군, 조사, 착수")).toBeInTheDocument();
    // 새 낱말이 없는 기사는 새로 나온 내용에 넣지 않는다.
    expect(within(event).queryByRole("link", { name: "군 무인기 추락 김포 공원" })).not.toBeInTheDocument();
    expect(within(event).getByRole("link", { name: "See the 3 source articles" })).toHaveAttribute("href", "#trend-articles");

    // 사건 → 근거 기사 → 숫자 순서이고, 서버의 수 세는 요약은 숫자 칸에 있다.
    const articles = screen.getByText("Source articles").closest("[data-slot=card]") as HTMLElement;
    const numbers = screen.getByText("The issue in numbers").closest("[data-slot=card]") as HTMLElement;
    expect(articles).toHaveAttribute("id", "trend-articles");
    expect(event.compareDocumentPosition(articles) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(articles.compareDocumentPosition(numbers) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(numbers).getByText(/3 linked items/)).toBeInTheDocument();
    expect(event).not.toHaveTextContent(/linked items/);
  });

  it("writes no summary when there is no article to point to", async () => {
    rankingReturns([makeTrendIssue({
      items: [{ ...member("x", "주소 없는 기사", "2026-09-21T01:00:00Z"), url: "" }],
      item_count: 1,
      issue_brief: { summary: "1 linked items across 1 sources." },
    })]);

    renderAt("/live-trends/issue-1");

    expect(await screen.findByText("The issue in numbers")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "What this issue is about" })).not.toBeInTheDocument();
  });

  it("reads in Korean", async () => {
    rankingReturns([makeTrendIssue({ items, item_count: 3 })]);

    renderAt("/live-trends/issue-1", "ko");

    const event = await screen.findByRole("region", { name: "이 이슈는 무슨 일인가" });
    expect(within(event).getByText("처음 보도")).toBeInTheDocument();
    expect(within(event).getByText("새로 나온 말: 육군, 조사, 착수")).toBeInTheDocument();
    expect(within(event).getByRole("link", { name: "근거 기사 3건 보기" })).toBeInTheDocument();
    expect(screen.getByText("숫자로 본 이슈")).toBeInTheDocument();
  });
});

/** 2026-11-10 팀 요청: "아직 확인 안 됨"을 본문 부족·비교 자료 부족·검증 결과 미확보 등으로 나눠 보여 준다. */
describe("TrendIssuePage pending causes", () => {
  const held = () => makeTrendIssue({
    source_names: ["연합뉴스"],
    items: [{ ...member("a", "짧은 기사", "2026-09-21T01:00:00Z"), body_chars: 30 }, { ...member("b", "긴 기사", "2026-09-21T02:00:00Z"), body_chars: 900 }, { ...member("c", "또 짧은 기사", "2026-09-21T03:00:00Z"), body_chars: 0 }],
    issue_quality: {
      decision_policy: { decision: "abstain", abstain: true, reasons: ["wide_prediction_interval", "single_source_only"] },
      reliability: { validation_status: "unvalidated_issue_projection" },
      verification_material_count: 2,
    },
  });

  it("names why it is not confirmed yet on the folded line, and explains each when opened", async () => {
    rankingReturns([held()]);

    renderAt("/live-trends/issue-1");

    const note = await screen.findByRole("region", { name: "Assessment" });
    const summary = within(note).getByText("Not judged").closest("summary") as HTMLElement;
    expect(within(summary).getAllByText(/Body text short|Too little to compare|Judgment unsettled|Not verified yet/).map((badge) => badge.textContent))
      .toEqual(["Body text short", "Too little to compare", "Judgment unsettled", "Not verified yet"]);

    await userEvent.click(within(note).getByText("Not judged"));
    expect(within(note).getByText(/body text came for 1 of 3 articles/)).toBeInTheDocument();
    expect(within(note).getByText(/1 source, 2 checking materials/)).toBeInTheDocument();
    expect(within(note).getByText(/Nothing has been checked against real outcomes yet\./)).toBeInTheDocument();
    // 서버가 적은 이유도 그대로 남는다.
    expect(within(note).getByText("Only one source is covering it.")).toBeInTheDocument();
  });

  it("reads in Korean", async () => {
    rankingReturns([held()]);

    renderAt("/live-trends/issue-1", "ko");

    const note = await screen.findByRole("region", { name: "평가" });
    const summary = within(note).getByText("판단 보류").closest("summary") as HTMLElement;
    for (const cause of ["본문 부족", "비교 자료 부족", "판단 흔들림", "검증 결과 미확보"]) expect(within(summary).getByText(cause)).toBeInTheDocument();
    await userEvent.click(within(note).getByText("판단 보류"));
    expect(within(note).getByText(/본문을 읽은 기사는 3건 중 1건이에요/)).toBeInTheDocument();
    expect(within(note).getByText(/출처 1곳, 확인 자료 2건이에요/)).toBeInTheDocument();
  });
});

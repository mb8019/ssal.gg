import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { makeNewsLabelDashboard, makeSnapshot } from "@/test/fixtures";
import { headingSkips } from "@/test/outline";
import { renderWithQuery } from "@/test/renderWithQuery";
import { restoreFetch, stubFetch } from "@/test/stubFetch";

import { NewsLabelingProvider } from "../context/NewsLabelingProvider";
import { useNewsLabelingContext } from "../context/newsLabeling.context";
import LabelingPage from "./LabelingPage";

const originalFetch = globalThis.fetch;
afterEach(() => restoreFetch(originalFetch));

// jsdom에는 scrollIntoView가 없다. useOpenSnapshot이 같은 라우트에서 이걸 부르므로
// 채워 넣고, 호출 여부로 스크롤 분기를 확인한다.
const scrollIntoView = vi.fn();
beforeEach(() => {
  scrollIntoView.mockClear();
  Element.prototype.scrollIntoView = scrollIntoView;
});

const LABELING_PATH = "/news-labeling/labeling";

const labelOptions = {
  bias_labels: ["neutral", "left_leaning"],
  logic_labels: ["sound", "weak_evidence"],
  bias_signal_options: ["loaded_language"],
  logic_signal_options: ["missing_source"],
};

type Reply = { status: number; body: unknown };

const stub = ({
  dashboard,
  reviewQueue,
  ingest,
  saveLabel,
}: {
  dashboard?: Reply | (() => Reply);
  reviewQueue?: Reply;
  ingest?: Reply;
  saveLabel?: Reply;
} = {}) => stubFetch((url) => {
  // saveLabel의 경로가 다른 경로들의 접두사이므로 구체적인 것부터 가른다.
  if (url.includes("/api/news-label-dashboard")) {
    const reply = dashboard ?? { status: 200, body: makeNewsLabelDashboard({ ...labelOptions, recent_snapshots: [makeSnapshot()] }) };
    return typeof reply === "function" ? reply() : reply;
  }
  if (url.includes("/api/news-label-review-queue")) return reviewQueue ?? { status: 200, body: { count: 0, items: [] } };
  if (url.includes("/api/news-label-ingest")) return ingest ?? { status: 200, body: { status: "ok", snapshot: makeSnapshot({ snapshot_id: "snap-new", title: "새로 담은 기사" }) } };
  if (url.endsWith("/api/news-label")) return saveLabel ?? { status: 200, body: { status: "ok", snapshot: makeSnapshot({ aggregate: { ...makeSnapshot().aggregate, label_count: 1 } }) } };
  return undefined;
});

const renderPage = (initialEntries = [LABELING_PATH]) => renderWithQuery(
  <NewsLabelingProvider><LabelingPage /></NewsLabelingProvider>,
  { initialEntries },
);

describe("LabelingPage loading", () => {
  it("shows the error state when the dashboard cannot be loaded", async () => {
    stub({ dashboard: { status: 500, body: { error: "dashboard unavailable" } } });

    renderPage();

    expect(await screen.findByText("Unable to load Labeling")).toBeInTheDocument();
    expect(screen.getByText("dashboard unavailable")).toBeInTheDocument();
  });

  it("shows the counts and the recent snapshots once loaded", async () => {
    stub();

    renderPage();

    expect(await screen.findByText("News Labeling")).toBeInTheDocument();
    expect(screen.getByText("Recent snapshots")).toBeInTheDocument();
    // 기사 제목은 "스냅샷" 카드 제목(h2) 아래의 h3다. 카드 제목과 같은 단계면 목차에서 카드와 나란히 보인다.
    expect(screen.getByRole("heading", { level: 3, name: "환율 급등, 수입물가 어디까지" })).toBeInTheDocument();
    expect(headingSkips()).toEqual([]);
  });

  it("selects the newest snapshot on its own so the form is usable straight away", async () => {
    stub();

    renderPage();

    // 자동 선택이 없으면 목록만 보이고 라벨 폼은 계속 비어 있게 된다.
    expect(await screen.findByRole("button", { name: "Selected" })).toBeInTheDocument();
    expect(screen.queryByText("Ingest or select a snapshot to start labeling.")).not.toBeInTheDocument();
  });

  it("opens the article and the entered link as links in a new tab", async () => {
    const snapshot = makeSnapshot({ source_url: "https://example.com/news/real", canonical_url: "https://example.com/news/entered" });
    stub({ dashboard: { status: 200, body: makeNewsLabelDashboard({ ...labelOptions, recent_snapshots: [snapshot] }) } });

    renderPage();

    // 역할로 찾는다. 버튼 모양이라고 role="button"이 붙으면 보조기기가 링크를 버튼으로 읽는다.
    const original = await screen.findByRole("link", { name: "Open original article" });
    expect(original).toHaveAttribute("href", "https://example.com/news/real");
    expect(original).toHaveAttribute("target", "_blank");
    expect(original).toHaveAttribute("rel", "noreferrer");
    expect(screen.getByRole("link", { name: "Open the link you entered" })).toHaveAttribute("href", "https://example.com/news/entered");
  });

  it("says how to start, in one card, when nothing has been fetched yet", async () => {
    stub({
      dashboard: {
        status: 200,
        body: makeNewsLabelDashboard({
          ...labelOptions,
          recent_snapshots: [],
          counts: { articles: 0, snapshots: 0, labeled_snapshots: 0, unlabeled_snapshots: 0, review_required: 0, ready: 0, gold_locked: 0 },
        }),
      },
    });

    renderPage();

    // 빈 카드 세 장(고른 스냅샷·라벨 입력·최근 스냅샷) 대신 시작 안내 한 장이다.
    expect(await screen.findByRole("heading", { name: "How to start" })).toBeInTheDocument();
    expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "1Paste a news article link above and press Fetch and score.",
      "2Read the fetched article and its rule-based scores.",
      "3Pick bias and logic labels and save them. Once labels pile up, train a model under Training.",
    ]);
    expect(screen.queryByText("No snapshots yet.")).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Your labels" })).not.toBeInTheDocument();
    // 0이 여섯 칸 대신 한 줄이다. 링크를 넣는 칸은 그대로다.
    expect(screen.getByText(/Nothing fetched yet/)).toBeInTheDocument();
    expect(screen.queryByText("Gold labels")).not.toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "News article link" })).toBeInTheDocument();
  });
});

describe("LabelingPage recent snapshots", () => {
  it("shows them ten at a time, newest first", async () => {
    const snapshots = Array.from({ length: 24 }, (_, index) => makeSnapshot({
      snapshot_id: `snap-${index}`,
      title: `기사 ${index}번`,
      fetched_at: new Date(Date.UTC(2026, 8, 7, 0, index)).toISOString(),
    }));
    stub({ dashboard: { status: 200, body: makeNewsLabelDashboard({ ...labelOptions, recent_snapshots: snapshots }) } });

    renderPage();

    const table = await screen.findByRole("table");
    // 머리글 한 줄 + 10줄. 정렬한 뒤에 자르므로 가장 최근 것이 맨 위다.
    expect(within(table).getAllByRole("row")).toHaveLength(11);
    expect(within(within(table).getAllByRole("row")[1]).getByText("기사 23번")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Show 10 more" }));
    expect(within(table).getAllByRole("row")).toHaveLength(21);
    await userEvent.click(screen.getByRole("button", { name: "Show 4 more" }));
    expect(within(table).getAllByRole("row")).toHaveLength(25);
    expect(screen.queryByRole("button", { name: /^Show \d+ more$/ })).not.toBeInTheDocument();
  });
});

describe("LabelingPage ingest", () => {
  // 담기에 성공하면 서버 목록도 늘어난다. 성공 응답만 흉내내고 목록을 그대로 두면
  // 뒤따르는 재조회가 방금 담은 기사를 지워 버려, 실제와 다른 상황을 시험하게 된다.
  const stubServer = ({ ingest }: { ingest?: Reply } = {}) => {
    const snapshots = [makeSnapshot()];
    const ingested = makeSnapshot({ snapshot_id: "snap-new", title: "새로 담은 기사" });

    return stubFetch((url) => {
      if (url.includes("/api/news-label-dashboard")) {
        return { status: 200, body: makeNewsLabelDashboard({ ...labelOptions, recent_snapshots: [...snapshots] }) };
      }
      if (url.includes("/api/news-label-review-queue")) return { status: 200, body: { count: 0, items: [] } };
      if (url.includes("/api/news-label-ingest")) {
        if (ingest) return ingest;
        snapshots.unshift(ingested);
        return { status: 200, body: { status: "ok", snapshot: ingested } };
      }
      return undefined;
    });
  };

  const ingestUrl = async (url = "https://example.com/news/2") => {
    await userEvent.type(await screen.findByLabelText("News article link"), url);
    await userEvent.click(screen.getByRole("button", { name: "Fetch and score" }));
  };

  it("posts the URL and reports the result", async () => {
    const requests = stubServer();

    renderPage();
    await ingestUrl();

    const posted = requests.find((request) => request.url.includes("/api/news-label-ingest"));
    expect(posted?.body).toEqual({ url: "https://example.com/news/2" });
    expect(await screen.findByRole("status")).toHaveTextContent("Article fetched and scored.");
  });

  it("shows the ingest failure without discarding the loaded screen", async () => {
    stubServer({ ingest: { status: 500, body: { error: "could not fetch that article" } } });

    renderPage();
    await ingestUrl();

    expect(await screen.findByRole("alert")).toHaveTextContent("could not fetch that article");
    expect(screen.getByText("Recent snapshots")).toBeInTheDocument();
    expect(screen.queryByText("Unable to load Labeling")).not.toBeInTheDocument();
  });

  it("moves the form onto the article it just ingested", async () => {
    stubServer();

    renderPage();
    await ingestUrl();

    expect(await screen.findByRole("heading", { name: "새로 담은 기사" })).toBeInTheDocument();
  });

  it("clears the URL box so the same link is not sent twice", async () => {
    stubServer();

    renderPage();
    await ingestUrl();

    await screen.findByRole("status");
    expect(await screen.findByLabelText("News article link")).toHaveValue("");
  });
});

describe("LabelingPage label form", () => {
  it("keeps Save label out of reach until both labels are chosen", async () => {
    stub();

    renderPage();

    expect(await screen.findByRole("button", { name: "Save label" })).toBeDisabled();

    await userEvent.click(screen.getByRole("radio", { name: "Neutral" }));
    expect(screen.getByRole("button", { name: "Save label" })).toBeDisabled();

    await userEvent.click(screen.getByRole("radio", { name: "Sound" }));
    expect(screen.getByRole("button", { name: "Save label" })).toBeEnabled();
  });

  it("posts the judgment together with the signals it was based on", async () => {
    const requests = stub();

    renderPage();
    await userEvent.click(await screen.findByRole("radio", { name: "Neutral" }));
    await userEvent.click(screen.getByRole("radio", { name: "Sound" }));
    await userEvent.click(screen.getByRole("checkbox", { name: "Loaded Language" }));
    await userEvent.type(screen.getByLabelText("Reviewer note"), "근거 문장이 하나뿐");
    await userEvent.click(screen.getByRole("button", { name: "Save label" }));

    const posted = requests.find((request) => request.url.endsWith("/api/news-label"));
    expect(posted?.body).toEqual({
      snapshot_id: "snap-1",
      bias_label: "neutral",
      logic_label: "sound",
      checked_signals: ["loaded_language"],
      note: "근거 문장이 하나뿐",
      bias_confidence: null,
      logic_confidence: null,
      is_gold_label: false,
    });
    expect(await screen.findByRole("status")).toHaveTextContent("Labels saved.");
  });

  it("shows the save failure without discarding the loaded screen", async () => {
    stub({ saveLabel: { status: 500, body: { error: "label store unavailable" } } });

    renderPage();
    await userEvent.click(await screen.findByRole("radio", { name: "Neutral" }));
    await userEvent.click(screen.getByRole("radio", { name: "Sound" }));
    await userEvent.click(screen.getByRole("button", { name: "Save label" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("label store unavailable");
    expect(screen.getByText("Recent snapshots")).toBeInTheDocument();
  });

  it("tells the user a save succeeded even when the refetch behind it fails", async () => {
    let dashboardCalls = 0;
    // 저장은 성공하고, 뒤따르는 재조회만 실패하는 상황을 만든다.
    stub({
      dashboard: () => {
        dashboardCalls += 1;
        return dashboardCalls === 1
          ? { status: 200, body: makeNewsLabelDashboard({ ...labelOptions, recent_snapshots: [makeSnapshot()] }) }
          : { status: 500, body: { error: "dashboard unavailable" } };
      },
    });

    renderPage();
    await userEvent.click(await screen.findByRole("radio", { name: "Neutral" }));
    await userEvent.click(screen.getByRole("radio", { name: "Sound" }));
    await userEvent.click(screen.getByRole("button", { name: "Save label" }));

    // 저장을 실패로 오인해 다시 누르게 만들면 안 된다.
    expect(await screen.findByText(/The action finished, but the screen couldn't be refreshed/))
      .toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByText("Recent snapshots")).toBeInTheDocument();
  });
});

describe("LabelingPage snapshot selection", () => {
  const twoSnapshots = () => makeNewsLabelDashboard({
    ...labelOptions,
    recent_snapshots: [
      makeSnapshot(),
      makeSnapshot({ snapshot_id: "snap-2", title: "두 번째 기사", fetched_at: "2026-09-06T02:00:00Z" }),
    ],
  });

  it("moves the form to the snapshot picked from the list", async () => {
    stub({ dashboard: { status: 200, body: twoSnapshots() } });

    renderPage();

    const rows = await screen.findAllByRole("row");
    const secondRow = rows.find((row) => within(row).queryByText("두 번째 기사")) as HTMLElement;
    await userEvent.click(within(secondRow).getByRole("button", { name: "Review" }));

    expect(await screen.findByRole("heading", { name: "두 번째 기사" })).toBeInTheDocument();
    expect(within(secondRow).getByRole("button", { name: "Selected" })).toBeInTheDocument();
  });

  it("scrolls to the workspace instead of navigating when already on Labeling", async () => {
    stub({ dashboard: { status: 200, body: twoSnapshots() } });

    renderPage([LABELING_PATH]);

    const rows = await screen.findAllByRole("row");
    const secondRow = rows.find((row) => within(row).queryByText("두 번째 기사")) as HTMLElement;
    await userEvent.click(within(secondRow).getByRole("button", { name: "Review" }));

    expect(scrollIntoView).toHaveBeenCalled();
  });

  // 학습·관리 화면에서 스냅샷을 여는 것과 같다. 목록 밖의 스냅샷을 고르게 하는 작은 버튼을 둔다.
  const renderWithPicker = (snapshotId: string) => {
    const Pick = () => {
      const { selectSnapshot } = useNewsLabelingContext();
      return <button type="button" onClick={() => selectSnapshot(snapshotId)}>open from elsewhere</button>;
    };

    renderWithQuery(
      <NewsLabelingProvider><Pick /><LabelingPage /></NewsLabelingProvider>,
      { initialEntries: [LABELING_PATH] },
    );
  };

  it("explains when even the longest lists the server gives do not have the snapshot", async () => {
    stub();

    renderWithPicker("snap-gone");
    await screen.findByText("Recent snapshots");
    await userEvent.click(screen.getByRole("button", { name: "open from elsewhere" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/older than the recent snapshots the server can list here/);
  });

  it("opens an older snapshot from the longer lists the server can give", async () => {
    const older = makeSnapshot({ snapshot_id: "snap-old", title: "오래된 기사" });
    const requests = stubFetch((url) => {
      if (url.includes("/api/news-label-dashboard")) {
        // 화면이 평소에 받는 24개에는 없고, 서버가 줄 수 있는 가장 긴 50개에는 있다.
        const recent = url.includes("limit=50") ? [makeSnapshot(), older] : [makeSnapshot()];
        return { status: 200, body: makeNewsLabelDashboard({ ...labelOptions, recent_snapshots: recent }) };
      }
      if (url.includes("/api/news-label-review-queue")) return { status: 200, body: { count: 0, items: [] } };
      return undefined;
    });

    renderWithPicker("snap-old");
    await screen.findByText("Recent snapshots");
    // 이미 받아 둔 스냅샷을 볼 때는 긴 목록을 요청하지 않는다.
    expect(requests.some((request) => request.url.includes("limit=50"))).toBe(false);

    await userEvent.click(screen.getByRole("button", { name: "open from elsewhere" }));

    expect(await screen.findByRole("heading", { name: "오래된 기사" })).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});

describe("LabelingPage in another language", () => {
  it("names a locked label's state in Korean inside the snapshot table", async () => {
    const locked = makeSnapshot({ aggregate: { ...makeSnapshot().aggregate, gold_locked: true } });
    stub({
      dashboard: {
        status: 200,
        body: makeNewsLabelDashboard({ ...labelOptions, recent_snapshots: [locked] }),
      },
    });

    renderWithQuery(
      <NewsLabelingProvider><LabelingPage /></NewsLabelingProvider>,
      { initialEntries: [LABELING_PATH], language: "ko" },
    );

    // "확정 라벨"은 위쪽 지표 이름에도 있으므로, 표 안에서만 찾아야 상태 번역을 확인할 수 있다.
    const table = await screen.findByRole("table");
    expect(within(table).getAllByText("확정 라벨").length).toBeGreaterThan(0);
    expect(within(table).queryByText("Gold label")).not.toBeInTheDocument();
  });

  it("walks ingest and review in Korean", async () => {
    // 가져온 기사를 목록에 이미 있는 스냅샷으로 돌려준다. 목록에 없는 것을 열면 "스냅샷 없음" 오류가
    // 완료 문구 자리를 차지해서, 이 테스트가 보려는 번역을 볼 수 없다.
    stub({ ingest: { status: 200, body: { status: "ok", snapshot: makeSnapshot() } } });

    renderWithQuery(
      <NewsLabelingProvider><LabelingPage /></NewsLabelingProvider>,
      { initialEntries: [LABELING_PATH], language: "ko" },
    );

    expect(await screen.findByText("최근 스냅샷")).toBeInTheDocument();
    // 상태 이름은 우리가 붙인 말이라 번역된다. 새로 담긴 스냅샷은 아직 라벨이 없다.
    expect(screen.getAllByText("새 스냅샷").length).toBeGreaterThan(0);

    await userEvent.type(screen.getByRole("textbox", { name: "뉴스 기사 링크" }), "https://example.com/news/2");
    await userEvent.click(screen.getByRole("button", { name: "가져와서 점수 매기기" }));
    expect(await screen.findByRole("status")).toHaveTextContent("기사를 가져와 점수를 매겼어요.");

    // 가져온 기사가 바로 열리므로, 표의 버튼은 "고름"으로 바뀌고 라벨 입력이 나온다.
    expect(await screen.findByRole("button", { name: "고름" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "라벨 저장" })).toBeDisabled();
    // 뜻을 모르는 라벨 값은 번역하지 않고 읽을 수 있게만 다듬어 둔다.
    expect(screen.getByRole("radio", { name: "Neutral" })).toBeInTheDocument();
  });

  it("names the server's labels, signals and score grades in Korean", async () => {
    stub({
      dashboard: {
        status: 200,
        body: makeNewsLabelDashboard({
          bias_labels: ["fact_centered", "mixed_framing", "opinionated"],
          logic_labels: ["well_supported", "partial_support", "context_missing_risk"],
          bias_signal_options: ["neutral_headline", "brand_new_signal"],
          logic_signal_options: ["headline_overreach"],
          recent_snapshots: [makeSnapshot({
            model_scores: {
              reliability_score: 71,
              reliability_label: "high",
              popularity_score: 40,
              popularity_label: "medium",
              bias_score: 20,
              bias_label: "fact_centered",
              logic_score: 80,
              logic_label: "well_supported",
            },
          })],
        }),
      },
    });

    renderWithQuery(
      <NewsLabelingProvider><LabelingPage /></NewsLabelingProvider>,
      { initialEntries: [LABELING_PATH], language: "ko" },
    );

    // 예전에는 한국어 화면에서도 "Fact Centered", "Neutral Headline"처럼 서버 값을 다듬기만 해서 보여 줬다.
    expect(await screen.findByRole("radio", { name: "사실 중심" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "맥락 빠짐 위험" })).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "중립적인 제목" })).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "제목이 본문보다 셈" })).toBeInTheDocument();
    // 뜻을 모르는 신호는 번역하지 않고 읽을 수 있게만 다듬는다.
    expect(screen.getByRole("checkbox", { name: "Brand New Signal" })).toBeInTheDocument();
    expect(screen.getByText("71 · 높음")).toBeInTheDocument();
    expect(screen.queryByText(/Fact Centered|Neutral Headline|Well Supported/)).not.toBeInTheDocument();
  });
});

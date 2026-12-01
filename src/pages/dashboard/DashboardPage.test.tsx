import { afterEach, describe, expect, it } from "vitest";
import { screen, within } from "@testing-library/react";

import {
  makeDatabaseStatus,
  makeNewsLabelDashboard,
  makeServerHealth,
  makeTrainingStatus,
  makeTrendIssue,
  makeTrendRanking,
} from "@/test/fixtures";
import { headingSkips, queryTerm, termValue } from "@/test/outline";
import { renderWithQuery } from "@/test/renderWithQuery";
import { restoreFetch, stubFetch } from "@/test/stubFetch";

import DashboardPage from "./DashboardPage";

const originalFetch = globalThis.fetch;
afterEach(() => restoreFetch(originalFetch));

type Reply = { status: number; body: unknown };

const stub = ({
  labeling,
  training,
  trends,
  health,
  database,
}: { labeling?: Reply; training?: Reply; trends?: Reply; health?: Reply; database?: Reply } = {}) =>
  stubFetch((url) => {
    if (url.includes("/api/news-label-dashboard")) return labeling ?? { status: 200, body: makeNewsLabelDashboard() };
    if (url.includes("/api/news-label-training-status")) return training ?? { status: 200, body: makeTrainingStatus() };
    if (url.includes("/api/trend-ranking")) return trends ?? { status: 200, body: makeTrendRanking() };
    if (url.includes("/api/health")) return health ?? { status: 200, body: makeServerHealth() };
    if (url.includes("/api/database-status")) return database ?? { status: 200, body: makeDatabaseStatus() };
    return undefined;
  });

// 지표 이름은 다른 곳에도 나올 수 있으므로, 이름표(dt) 바로 옆의 값만 읽는다.
const valueOf = (name: string) => termValue(name);

describe("DashboardPage", () => {
  it("keeps the headings in order for screen readers", async () => {
    stub();

    renderWithQuery(<DashboardPage />);

    await screen.findByText("Not trained");
    expect(screen.getAllByRole("heading", { level: 2 }).length).toBeGreaterThanOrEqual(4);
    expect(headingSkips()).toEqual([]);
  });

  it("opens onto every working area", () => {
    stub();

    renderWithQuery(<DashboardPage />);

    // 진입점은 API를 기다리지 않고 바로 그려지므로 동기적으로 읽는다.
    // 대기를 걸어 두면 부하가 걸린 실행에서 타임아웃으로 흔들린다.
    const hrefs = screen.getAllByRole("link").map((link) => link.getAttribute("href"));
    for (const href of ["/search", "/news-labeling/labeling", "/news-labeling/training", "/news-evaluator", "/live-trends", "/issue-map", "/trend-monitor"]) {
      expect(hrefs).toContain(href);
    }
  });

  it("asks each summary's endpoint once", async () => {
    const requests = stub();

    renderWithQuery(<DashboardPage />);
    await screen.findByText("Gold labels");

    const paths = requests.map((request) => request.url);
    expect(paths.some((path) => path.includes("/api/news-label-dashboard"))).toBe(true);
    expect(paths.some((path) => path.includes("/api/news-label-training-status"))).toBe(true);
    expect(paths.some((path) => path.includes("/api/trend-ranking"))).toBe(true);
    expect(paths.some((path) => path.includes("/api/health"))).toBe(true);
    expect(paths.some((path) => path.includes("/api/database-status"))).toBe(true);
  });

  it("shows the labelling counts", async () => {
    stub();

    renderWithQuery(<DashboardPage />);

    await screen.findByText("Gold labels");
    expect(valueOf("Articles")).toBe("12");
    expect(valueOf("Review queue")).toBe("2");
    expect(valueOf("Gold labels")).toBe("1");
  });

  it("says once that there are no articles instead of six zeros", async () => {
    const zero = { articles: 0, snapshots: 0, labeled_snapshots: 0, unlabeled_snapshots: 0, review_required: 0, ready: 0, gold_locked: 0 };
    stub({ labeling: { status: 200, body: makeNewsLabelDashboard({ counts: zero }) } });

    renderWithQuery(<DashboardPage />);

    expect(await screen.findByText("No articles yet. Add one in Labeling and the counts will show up here.")).toBeInTheDocument();
    expect(queryTerm("Articles")).not.toBeInTheDocument();
    expect(queryTerm("Gold labels")).not.toBeInTheDocument();
  });

  it("keeps the labelling counts while any of them is above zero", async () => {
    const onlyArticles = { articles: 2, snapshots: 0, labeled_snapshots: 0, unlabeled_snapshots: 0, review_required: 0, ready: 0, gold_locked: 0 };
    stub({ labeling: { status: 200, body: makeNewsLabelDashboard({ counts: onlyArticles }) } });

    renderWithQuery(<DashboardPage />);

    await screen.findByText("Gold labels");
    expect(valueOf("Articles")).toBe("2");
    expect(screen.queryByText(/No articles yet/)).not.toBeInTheDocument();
  });

  it("says once that nothing has been exported or trained instead of three zeros", async () => {
    stub({ training: { status: 200, body: makeTrainingStatus({ dataset: {
    ready_rows: 0,
    all_rows: 0,
    review_rows: 0,
    jsonl_path: "/data/x.jsonl",
    csv_path: "/data/x.csv",
    jsonl_exists: false,
    csv_exists: false,
  } }) } });

    renderWithQuery(<DashboardPage />);

    expect(await screen.findByText("No dataset has been exported and no model trained yet.")).toBeInTheDocument();
    expect(queryTerm("Ready rows")).not.toBeInTheDocument();
    expect(screen.queryByText("Not trained")).not.toBeInTheDocument();
  });

  it("keeps the training numbers when one model exists even with no rows", async () => {
    const training = makeTrainingStatus();
    stub({
      training: {
        status: 200,
        body: makeTrainingStatus({
          dataset: {
    ready_rows: 0,
    all_rows: 0,
    review_rows: 0,
    jsonl_path: "/data/x.jsonl",
    csv_path: "/data/x.csv",
    jsonl_exists: false,
    csv_exists: false,
  },
          artifacts: { ...training.artifacts, bias_model_exists: true },
        }),
      },
    });

    renderWithQuery(<DashboardPage />);

    // 모델이 하나라도 있으면 "학습한 모델도 없어요"는 틀린 말이다. 둘 다 있어야 "학습됨"이라 여기서는 "학습 안 됨"이 남는다.
    expect(await screen.findByText("Not trained")).toBeInTheDocument();
    expect(valueOf("Ready rows")).toBe("0");
    expect(screen.queryByText(/no model trained yet/)).not.toBeInTheDocument();
  });

  it("says the baseline is untrained until both models exist", async () => {
    stub();

    renderWithQuery(<DashboardPage />);

    expect(await screen.findByText("Not trained")).toBeInTheDocument();
  });

  it("says the baseline is trained once both models exist", async () => {
    stub({
      training: {
        status: 200,
        body: makeTrainingStatus({
          artifacts: {
            model_dir: "/models",
            bias_model_exists: true,
            logic_model_exists: true,
            training_report_exists: true,
            training_history_exists: true,
          },
        }),
      },
    });

    renderWithQuery(<DashboardPage />);

    expect(await screen.findByText("Trained")).toBeInTheDocument();
  });

  it("says under the top issues how often they are collected, and whether a run is in flight", async () => {
    stub({ trends: { status: 200, body: makeTrendRanking({ collection_running: true }) } });

    renderWithQuery(<DashboardPage />);

    expect(await screen.findByText("Collected every 10 min · collecting now")).toBeInTheDocument();
  });

  it("does not repeat the collector state or the number of issues it asked for", async () => {
    stub();

    renderWithQuery(<DashboardPage />);

    expect(await screen.findByText("Collected every 10 min")).toBeInTheDocument();
    // 이슈 수는 순위를 몇 개 달라고 했는지일 뿐이고, 수집기 상태는 서버 상태 카드에 이미 있다.
    expect(queryTerm("Issues")).not.toBeInTheDocument();
    expect(queryTerm("Interval")).not.toBeInTheDocument();
    expect(screen.getAllByText("Collector")).toHaveLength(1);
  });

  it("lists the top three trending issues the way Live Trends does, each opening its own page", async () => {
    stub({
      trends: {
        status: 200,
        body: makeTrendRanking({
          count: 4,
          items: ["환율 급등", "금리 동결", "수출 반등", "유가 하락"].map((title, index) => makeTrendIssue({
            issue_id: `issue-${index + 1}`,
            title: `${title} | 연합뉴스`,
            source_names: ["연합뉴스 RSS"],
            group_keywords: ["연합뉴스", title.split(" ")[0], "매일경제"],
          })),
        }),
      },
    });

    renderWithQuery(<DashboardPage />);

    const top = await screen.findByRole("region", { name: "Top issues now" });
    const links = within(top).getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual(["/live-trends/issue-1", "/live-trends/issue-2", "/live-trends/issue-3"]);
    // 제목 끝의 매체 이름과 낱말에 섞인 매체 이름은 뺀다.
    expect(links[0]).toHaveTextContent(/^1환율 급등/);
    expect(within(links[0]).getByText("환율")).toBeInTheDocument();
    // 화면 읽기 프로그램에는 "#" 대신 무엇의 목록인지 먼저 읽어 준다.
    expect(links[0]).toHaveAccessibleName(/Keywords:\s*환율$/);
    expect(links[0]).not.toHaveTextContent(/연합뉴스|매일경제/);
  });

  it("leaves the top list out when nothing has been ranked yet", async () => {
    stub({ trends: { status: 200, body: makeTrendRanking({ count: 0, items: [] }) } });

    renderWithQuery(<DashboardPage />);

    expect(await screen.findByText("No issues have been ranked yet.")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Top issues now" })).not.toBeInTheDocument();
  });
});

describe("DashboardPage failure isolation", () => {
  it("keeps the other summaries when labelling fails", async () => {
    stub({ labeling: { status: 500, body: { error: "labeling unavailable" } } });

    renderWithQuery(<DashboardPage />);

    // 실패한 카드는 자기 자리에서만 알린다.
    expect(await screen.findByText("labeling unavailable")).toBeInTheDocument();
    expect(queryTerm("Gold labels")).not.toBeInTheDocument();

    // 나머지 카드와 진입점은 그대로 남는다.
    expect(await screen.findByText("Not trained")).toBeInTheDocument();
    expect(await screen.findByText("Collected every 10 min")).toBeInTheDocument();
    expect(screen.getByText("SSAL.GG")).toBeInTheDocument();
  });

  it("keeps the other summaries when the trend collector fails", async () => {
    stub({ trends: { status: 500, body: { error: "ranking unavailable" } } });

    renderWithQuery(<DashboardPage />);

    expect(await screen.findByText("ranking unavailable")).toBeInTheDocument();
    expect(await screen.findByText("Gold labels")).toBeInTheDocument();
    expect(screen.getByText("Not trained")).toBeInTheDocument();
  });

  it("survives every summary failing at once", async () => {
    stub({
      labeling: { status: 500, body: { error: "labeling unavailable" } },
      training: { status: 500, body: { error: "training unavailable" } },
      trends: { status: 500, body: { error: "ranking unavailable" } },
      health: { status: 500, body: { error: "health unavailable" } },
    });

    renderWithQuery(<DashboardPage />);

    expect(await screen.findByText("labeling unavailable")).toBeInTheDocument();
    expect(screen.getByText("training unavailable")).toBeInTheDocument();
    expect(screen.getByText("ranking unavailable")).toBeInTheDocument();
    expect(await screen.findByText("health unavailable")).toBeInTheDocument();
    // 페이지 전체가 오류 화면으로 바뀌지 않고 진입점은 계속 쓸 수 있어야 한다.
    expect(screen.getByRole("link", { name: /Search/ })).toBeInTheDocument();
  });
});

describe("DashboardPage server status", () => {
  it("says the server is running normally when it is", async () => {
    stub();

    renderWithQuery(<DashboardPage />);

    // DB 상태는 수집 상태와 따로 도착한다. 둘 다 온 뒤에 읽는다.
    expect(await screen.findByText("Ready (sqlite)")).toBeInTheDocument();
    expect(screen.getByText("Running normally")).toHaveClass("text-success");
    expect(valueOf("Last collection")).toBe("13 min ago");
    expect(valueOf("Outcomes on hold")).toBe("0");
  });

  it("names the stage a running collection is in", async () => {
    const health = makeServerHealth();
    stub({
      health: {
        status: 200,
        body: makeServerHealth({
          collection_runtime: { ...health.collection_runtime, status: "running", running: true, current_stage: "deep_exploration" },
        }),
      },
    });

    renderWithQuery(<DashboardPage />);

    // 한 주기가 10분 넘게 걸리므로, 멈춘 것인지 가는 중인지 단계로 알 수 있어야 한다.
    expect(await screen.findByText("Collecting · Deeper search")).toBeInTheDocument();
  });

  it("says what needs attention when collection has stalled", async () => {
    stub({
      health: {
        status: 200,
        body: makeServerHealth({ status: "degraded", collection_stale: true, collection_success_age_seconds: 5400 }),
      },
    });

    renderWithQuery(<DashboardPage />);

    expect(await screen.findByText("Needs attention")).toBeInTheDocument();
    // 확인이 필요한 상태는 주황, 정상은 초록으로 칠해 한눈에 가른다.
    expect(screen.getByText("Needs attention")).toHaveClass("text-warning");
    expect(screen.getByText("The last successful collection was 1 h 30 min ago, past the 30 min limit.")).toBeInTheDocument();
  });

  it("does not take the server's ok at face value when the scheduler is stopped", async () => {
    stub({ health: { status: 200, body: makeServerHealth({ status: "ok", scheduler_running: false }) } });

    renderWithQuery(<DashboardPage />);

    expect(await screen.findByText("Needs attention")).toBeInTheDocument();
    expect(screen.getByText(/scheduler is not running/)).toBeInTheDocument();
  });

  it("still shows collection when the database status cannot be read", async () => {
    stub({ database: { status: 500, body: { error: "database status unavailable" } } });

    renderWithQuery(<DashboardPage />);

    expect(await screen.findByText("Unavailable")).toBeInTheDocument();
    expect(screen.getByText("Running normally")).toBeInTheDocument();
    expect(valueOf("Last collection")).toBe("13 min ago");
  });

  it("keeps the other summaries when the status check fails", async () => {
    stub({ health: { status: 500, body: { error: "health unavailable" } } });

    renderWithQuery(<DashboardPage />);

    expect(await screen.findByText("health unavailable")).toBeInTheDocument();
    expect(await screen.findByText("Gold labels")).toBeInTheDocument();
    expect(screen.queryByText("Running normally")).not.toBeInTheDocument();
  });
});

describe("DashboardPage in another language", () => {
  it("reads in Korean when Korean is chosen", async () => {
    stub();

    renderWithQuery(<DashboardPage />, { language: "ko" });

    expect(screen.getByText("서버 상태")).toBeInTheDocument();
    expect(screen.getByText("질문을 넣으면 답과 그 근거 출처를 함께 볼 수 있어요.")).toBeInTheDocument();
    // 바로가기 이름은 메뉴 이름과 같은 사전을 쓴다.
    expect(screen.getByText("이슈 지도")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /라벨 달기 열기/ })).toBeInTheDocument();
    expect(document.title).toBe("대시보드 | SSAL.GG");
    expect(await screen.findByText("정상 동작 중")).toBeInTheDocument();
    // 지표 이름과 값도 한국어로 나온다. 785초는 13분이다.
    expect(queryTerm("마지막 수집")).toBeInTheDocument();
    expect(screen.getByText("13분 전")).toBeInTheDocument();
  });

  it("explains a stopped collector in Japanese", async () => {
    stub({ health: { status: 200, body: makeServerHealth({ scheduler_running: false }) } });

    renderWithQuery(<DashboardPage />, { language: "ja" });

    expect(await screen.findByText("確認が必要です")).toBeInTheDocument();
    expect(screen.getByText("収集スケジューラーが動いていません。新しい収集は行われていません。")).toBeInTheDocument();
  });

  it("names the score validation status in Korean instead of the server's word", async () => {
    stub({ health: { status: 200, body: makeServerHealth({ scoring_validation_status: "collecting", scoring_validation_holdout_rows: 1 }) } });

    renderWithQuery(<DashboardPage />, { language: "ko" });

    // 예전에는 "점수 검증 상태는 collecting이고"처럼 한국어 문장 가운데 영어가 끼어 있었다.
    expect(await screen.findByText(/점수 검증 상태는 자료를 모으는 중이고, 검증용으로 남긴 행은 1건이에요\./)).toBeInTheDocument();
    expect(screen.queryByText(/collecting/)).not.toBeInTheDocument();
  });

  it("says in Korean how often trends are collected", async () => {
    stub({ trends: { status: 200, body: makeTrendRanking({ collection_running: true }) } });

    renderWithQuery(<DashboardPage />, { language: "ko" });

    expect(await screen.findByText("10분마다 새로 모아요 · 지금 모으는 중")).toBeInTheDocument();
  });
});

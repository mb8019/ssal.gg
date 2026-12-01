import { afterEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { makeDisagreementSummary, makeTrainingStatus } from "@/test/fixtures";
import { renderWithQuery } from "@/test/renderWithQuery";

import { NewsLabelingProvider } from "../context/NewsLabelingProvider";
import TrainingPage from "./TrainingPage";

// 실제 앱에서는 NewsLabelingRoute가 이 provider로 자식 라우트를 감싼다.
const renderTrainingPage = () => renderWithQuery(
  <NewsLabelingProvider><TrainingPage /></NewsLabelingProvider>,
);

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
  vi.restoreAllMocks();
});

const respondWith = (handler: (url: string) => { status: number; body: unknown }) => {
  globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
    const { status, body } = handler(String(input));
    return new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  }) as unknown as typeof fetch;
};

// 예전에는 이 파일에 따로 적은 응답이 서버와 다른 필드 이름(compared_count 등)을 쓰고 있었는데, 타입이 없어 아무도 몰랐다.
// 서버와 같은 모양을 타입으로 묶어 둔 조립기를 쓴다.
const trainingStatus = makeTrainingStatus();
const emptyDisagreement = () => makeDisagreementSummary();

describe("TrainingPage", () => {
  it("shows the error state when the training status request fails", async () => {
    respondWith(() => ({ status: 500, body: { error: "training status unavailable" } }));

    renderTrainingPage();

    expect(await screen.findByText("Unable to load Training")).toBeInTheDocument();
    expect(screen.getByText("training status unavailable")).toBeInTheDocument();
  });

  it("keeps the page usable when only the disagreement request fails", async () => {
    respondWith((url) => url.includes("news-label-disagreement")
      ? { status: 500, body: { error: "disagreement unavailable" } }
      : { status: 200, body: trainingStatus });

    renderTrainingPage();

    // 한쪽 조회가 실패하면 화면은 에러 상태로 떨어진다. 조용히 빈 화면이 되지 않는지 확인한다.
    expect(await screen.findByText("Unable to load Training")).toBeInTheDocument();
  });

  it("renders the pipeline once both requests succeed", async () => {
    respondWith((url) => url.includes("news-label-disagreement")
      ? { status: 200, body: emptyDisagreement() }
      : { status: 200, body: trainingStatus });

    renderTrainingPage();

    await waitFor(() => {
      expect(screen.getByText("Training pipeline")).toBeInTheDocument();
    });
    expect(screen.getByRole("button", { name: /Export dataset/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Train baseline/ })).toBeInTheDocument();
  });

  it("says there is nothing to export or train before any article is labeled, and points to Labeling", async () => {
    const empty = makeTrainingStatus({
      dataset: { ...trainingStatus.dataset, ready_rows: 0, all_rows: 0, review_rows: 0 },
    });
    respondWith((url) => url.includes("news-label-disagreement")
      ? { status: 200, body: emptyDisagreement() }
      : { status: 200, body: empty });

    renderTrainingPage();

    // 0이 네 칸 늘어서는 대신 사정을 한 줄로 말하고, 라벨을 붙이러 보낸다.
    expect(await screen.findByText(/No article has been labeled yet/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Go to Labeling" })).toHaveAttribute("href", "/news-labeling/labeling");
    expect(screen.queryByText("Ready rows")).not.toBeInTheDocument();
    // 누를 수 없고, 왜 그런지 적혀 있다.
    expect(screen.getByRole("button", { name: "Export dataset" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Train baseline" })).toBeDisabled();
    expect(screen.getAllByText("No labeled rows to use yet.")).toHaveLength(2);
  });

  it("lets rows still in review be used when those are the only ones", async () => {
    const reviewOnly = makeTrainingStatus({
      dataset: { ...trainingStatus.dataset, ready_rows: 0, all_rows: 2, review_rows: 2 },
    });
    respondWith((url) => url.includes("news-label-disagreement")
      ? { status: 200, body: emptyDisagreement() }
      : { status: 200, body: reviewOnly });

    renderTrainingPage();
    const exportButton = await screen.findByRole("button", { name: "Export dataset" });

    // 검토 대기까지 넣으면 쓸 행이 있다. 수는 그대로 보인다.
    expect(screen.getByText("Ready rows")).toBeInTheDocument();
    expect(exportButton).toBeDisabled();

    await userEvent.click(screen.getAllByRole("checkbox", { name: "Include rows still in the review queue" })[0]);

    expect(exportButton).toBeEnabled();
    expect(screen.getByRole("button", { name: "Train baseline" })).toBeDisabled();
  });

  it("says once that nothing has been trained, and keeps the server's file paths folded", async () => {
    respondWith((url) => url.includes("news-label-disagreement")
      ? { status: 200, body: emptyDisagreement() }
      : { status: 200, body: trainingStatus });

    renderTrainingPage();

    // 보고서·지표·기록 세 칸이 저마다 "아직 없어요"를 적는 대신 한 줄로 말한다.
    expect(await screen.findByText(/Nothing has been trained yet/)).toBeInTheDocument();
    expect(screen.queryByText("Dataset report")).not.toBeInTheDocument();
    expect(screen.queryByText("/data/x.jsonl")).not.toBeInTheDocument();

    await userEvent.click(screen.getByText("Files on the server"));

    expect(screen.getByText("/data/x.jsonl")).toBeInTheDocument();
  });

  it("shows the report, metrics and run history once something has been trained", async () => {
    const trained = makeTrainingStatus({
      training_history: [{
        run_id: "run-7",
        pipeline_version: "baseline.v2",
        trained_at: "2026-09-20T01:00:00Z",
        filtered_row_count: 120,
      } as (typeof trainingStatus.training_history)[number]],
    });
    respondWith((url) => url.includes("news-label-disagreement")
      ? { status: 200, body: emptyDisagreement() }
      : { status: 200, body: trained });

    renderTrainingPage();

    expect(await screen.findByText("run-7")).toBeInTheDocument();
    expect(screen.queryByText(/Nothing has been trained yet/)).not.toBeInTheDocument();
  });
});

describe("TrainingPage in another language", () => {
  it("runs an export in Japanese and says it finished", async () => {
    // 내보내기 요청도 같은 처리기로 받는다. 성공 응답이면 화면은 완료 문구를 띄운다.
    respondWith((url) => url.includes("news-label-disagreement")
      ? { status: 200, body: emptyDisagreement() }
      : { status: 200, body: trainingStatus });

    renderWithQuery(<NewsLabelingProvider><TrainingPage /></NewsLabelingProvider>, { language: "ja" });

    expect(await screen.findByText("学習パイプライン")).toBeInTheDocument();
    expect(screen.getByText("モデルと人の不一致モニター")).toBeInTheDocument();
    expect(screen.getAllByText("レビュー待ちの行も含める")).toHaveLength(2);

    await userEvent.click(screen.getByRole("button", { name: "データセットの書き出し" }));

    expect(await screen.findByText("データセットを書き出しました。")).toBeInTheDocument();
  });
});

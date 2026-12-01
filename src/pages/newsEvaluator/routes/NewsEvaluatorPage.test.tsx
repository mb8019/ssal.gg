import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import {
  makeEvaluationChange,
  makeEvaluationHistory,
  makeEvaluationResult,
  makeHistoryItem,
  makeQLearningStatus,
} from "@/test/fixtures";
import { headingSkips, queryTerm } from "@/test/outline";
import { renderWithQuery } from "@/test/renderWithQuery";
import { restoreFetch, stubFetch } from "@/test/stubFetch";

import { EVALUATIONS_STORAGE_KEY } from "../model/dailyLimit";
import NewsEvaluatorPage from "./NewsEvaluatorPage";

// 유저 화면의 기능 스위치(config/audience.ts의 USER_FEATURES). 서버가 평가하기를 유저에게 열었을 때의 화면도 시험하려고
// 시험마다 바꿀 수 있게 둔다. 실제 값과 같이 꺼 둔 채로 시작한다.
const features = vi.hoisted(() => ({ searchAnswer: false, evaluate: false }));
vi.mock("@/config/audience", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/config/audience")>(),
  USER_FEATURES: features,
}));

const originalFetch = globalThis.fetch;
afterEach(() => restoreFetch(originalFetch));

type Reply = { status: number; body: unknown };

const stub = ({
  history,
  evaluate,
  calibration,
}: {
  history?: Reply | (() => Reply);
  evaluate?: Reply;
  calibration?: Reply;
} = {}) => stubFetch((url) => {
  if (url.includes("/api/q-learning-status")) {
    return calibration ?? { status: 200, body: makeQLearningStatus() };
  }
  if (url.includes("/api/news-evaluation-history")) {
    const reply = history ?? { status: 200, body: makeEvaluationHistory() };
    return typeof reply === "function" ? reply() : reply;
  }
  if (url.includes("/api/evaluate-news")) {
    return evaluate ?? {
      status: 200,
      body: makeEvaluationResult({
        auto_extracted: { title: "새로 평가한 기사", publisher: "연합뉴스", article_preview: "본문 미리보기" },
        evaluation_change: makeEvaluationChange({ is_new: true, summary: "New evaluation recorded." }),
      }),
    };
  }
  return undefined;
});

const renderPage = () => renderWithQuery(<NewsEvaluatorPage />, { initialEntries: ["/news-evaluator"] });

// 제목은 결과 카드와 기록 목록 양쪽에 나온다. 카드 제목 슬롯으로 좁혀 결과 쪽만 집는다.
const findResultTitle = (name: string) => screen.findByText(name, { selector: "[data-slot=card-title]" });

const evaluateUrl = async (url = "https://example.com/news/9") => {
  await userEvent.type(await screen.findByLabelText("News link"), url);
  await userEvent.click(screen.getByRole("button", { name: "Evaluate" }));
};

describe("NewsEvaluatorPage history", () => {
  it("shows the error state when the history cannot be loaded", async () => {
    stub({ history: { status: 500, body: { error: "history unavailable" } } });

    renderPage();

    expect(await screen.findByRole("alert")).toHaveTextContent("history unavailable");
  });

  it("says how much of the record it is showing", async () => {
    stub();

    renderPage();

    // 2천 건 중 20건만 가져온다. 목록이 전부인 것처럼 보이면 안 된다.
    expect(await screen.findByText(/1 most recently scored links, out of 2000 saved/)).toBeInTheDocument();
  });

  it("counts the saved links plainly when nothing was left out", async () => {
    stub({ history: { status: 200, body: makeEvaluationHistory({ item_count: 1 }) } });

    renderPage();

    expect(await screen.findByText(/1 saved link/)).toBeInTheDocument();
  });

  it("colours each saved link's information value by its grade", async () => {
    stub();

    renderWithQuery(<NewsEvaluatorPage />);

    // 이 기사는 정보 가치가 낮은 등급이라 빨강으로 적는다. 목록을 훑을 때 쓸 만한 기사가 먼저 보인다.
    expect(await screen.findByText("Information value 49.3")).toHaveClass("text-destructive");
  });

  it("says so when nothing has been evaluated", async () => {
    stub({ history: { status: 200, body: makeEvaluationHistory({ item_count: 0, items: [] }) } });

    renderPage();

    expect(await screen.findByText("Nothing has been evaluated yet.")).toBeInTheDocument();
  });

  it("opens onto no article until one is chosen", async () => {
    stub();

    renderPage();

    expect(await screen.findByText("No article open")).toBeInTheDocument();
  });

  it("shows how many times a link has been scored", async () => {
    stub();

    renderPage();

    expect(await screen.findByText("Scored 3 times")).toBeInTheDocument();
  });

  it("keeps each saved link to two lines, with its scores to one decimal", async () => {
    stub({
      history: {
        status: 200,
        body: makeEvaluationHistory({ items: [makeHistoryItem({ latest_scores: { information_value: 56.3, reliability: 54.95 } })] }),
      },
    });

    renderPage();

    expect(await screen.findByText("Information value 56.3")).toBeInTheDocument();
    expect(screen.getByText("Reliability 55")).toBeInTheDocument();
  });

  it("shows ten saved links at a time", async () => {
    const items = Array.from({ length: 20 }, (_, index) => makeHistoryItem({ key: `item-${index}`, title: `평가한 기사 ${index + 1}` }));
    stub({ history: { status: 200, body: makeEvaluationHistory({ items }) } });

    renderPage();

    await screen.findByText("평가한 기사 1");
    expect(screen.queryByText("평가한 기사 11")).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Show 10 more" }));

    expect(screen.getByText("평가한 기사 20")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /more$/ })).not.toBeInTheDocument();
  });
});

describe("NewsEvaluatorPage opening a stored evaluation", () => {
  it("reads the stored result instead of scoring the link again", async () => {
    const requests = stub();

    renderPage();
    await userEvent.click(await screen.findByRole("button", { name: "Open" }));

    // 평가는 매번 기록을 남긴다. 지난 결과를 열어보는 것만으로 새 기록이 생기면 안 된다.
    expect(await findResultTitle("환율 급등, 수입물가 어디까지")).toBeInTheDocument();
    expect(requests.some((request) => request.url.includes("/api/evaluate-news"))).toBe(false);
  });

  it("marks the row that is on screen", async () => {
    stub();

    renderPage();
    await userEvent.click(await screen.findByRole("button", { name: "Open" }));

    expect(await screen.findByRole("button", { name: "Showing" })).toHaveAttribute("aria-pressed", "true");
  });

  it("shows the most recent change, not the first one", async () => {
    stub();

    renderPage();
    await userEvent.click(await screen.findByRole("button", { name: "Open" }));

    expect(await screen.findByText("Information value down 11.53 points.")).toBeInTheDocument();
    expect(screen.queryByText("New evaluation recorded.")).not.toBeInTheDocument();
  });
});

describe("NewsEvaluatorPage evaluating a link", () => {
  it("keeps the button out of reach until a link is typed", async () => {
    stub();

    renderPage();

    expect(await screen.findByRole("button", { name: "Evaluate" })).toBeDisabled();
    await userEvent.type(screen.getByLabelText("News link"), "https://example.com/news/9");
    expect(screen.getByRole("button", { name: "Evaluate" })).toBeEnabled();
  });

  it("posts the link and shows what came back", async () => {
    const requests = stub();

    renderPage();
    await evaluateUrl();

    const posted = requests.find((request) => request.url.includes("/api/evaluate-news"));
    expect(posted?.method).toBe("POST");
    expect(posted?.body).toEqual({ url: "https://example.com/news/9" });
    expect(await findResultTitle("새로 평가한 기사")).toBeInTheDocument();
  });

  it("clears the box so the same link is not scored twice by accident", async () => {
    stub();

    renderPage();
    await evaluateUrl();

    await findResultTitle("새로 평가한 기사");
    expect(screen.getByLabelText("News link")).toHaveValue("");
  });

  it("shows what it managed to read from the page", async () => {
    stub();

    renderPage();
    await evaluateUrl();

    expect(await screen.findByText("What was read from the page")).toBeInTheDocument();
    expect(screen.getByText("본문 미리보기")).toBeInTheDocument();
  });

  it("shows the failure without discarding the history", async () => {
    stub({ evaluate: { status: 400, body: { error: "could not read that article" } } });

    renderPage();
    await evaluateUrl();

    expect(await screen.findByRole("alert")).toHaveTextContent("could not read that article");
    expect(screen.getByText("Earlier evaluations")).toBeInTheDocument();
  });

  it("tells the user the evaluation was saved even when the list refresh fails", async () => {
    let historyCalls = 0;
    stub({
      history: () => {
        historyCalls += 1;
        return historyCalls === 1
          ? { status: 200, body: makeEvaluationHistory() }
          : { status: 500, body: { error: "history unavailable" } };
      },
    });

    renderPage();
    await evaluateUrl();

    // 저장을 실패로 오인해 다시 평가하면 기록이 하나 더 쌓인다.
    expect(await screen.findByText(/The evaluation was saved, but the list below couldn't be refreshed/))
      .toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});

describe("NewsEvaluatorPage result card", () => {
  const openStored = async () => {
    stub();
    renderPage();
    await userEvent.click(await screen.findByRole("button", { name: "Open" }));
    await findResultTitle("환율 급등, 수입물가 어디까지");
  };

  it("shows all six scores", async () => {
    await openStored();

    for (const name of ["Information value", "Reliability", "Logic support", "Bias risk", "Popularity", "Evaluation confidence"]) {
      expect(screen.getByText(name, { selector: "dt" })).toBeInTheDocument();
    }
  });

  it("says what bias risk means, since a high score is the bad one", async () => {
    stub({
      history: {
        status: 200,
        body: makeEvaluationHistory({
          items: [makeHistoryItem({
            latest_result: makeEvaluationResult({
              bias: { score: 33.28, label: "mixed_framing", breakdown: { style_penalty: 12 } },
            }),
          })],
        }),
      },
    });

    renderPage();
    await userEvent.click(await screen.findByRole("button", { name: "Open" }));

    // 서버가 설명을 안 주는 경우에도 방향은 알려줘야 한다.
    expect(await screen.findByText("Higher means more slanted framing")).toBeInTheDocument();
  });

  // 같은 문장을 key로 써서, 서버가 같은 문장을 두 번 보내면 React가 줄을 빠뜨리거나 겹쳐 그릴 수 있었다.
  it("lists a diagnostic the server sent twice, twice, without a duplicate-key warning", async () => {
    const complaints = vi.spyOn(console, "error").mockImplementation(() => {});
    const repeated = "No citation signal was found, so both reliability and logic were scored more cautiously.";
    stub({
      history: {
        status: 200,
        body: makeEvaluationHistory({
          items: [makeHistoryItem({
            latest_result: makeEvaluationResult({ diagnostics: [repeated, repeated] }),
            change_log: [makeEvaluationChange({ reasons: ["Evidence got thinner.", "Evidence got thinner."] })],
          })],
        }),
      },
    });

    try {
      renderPage();
      await userEvent.click(await screen.findByRole("button", { name: "Open" }));
      await findResultTitle("환율 급등, 수입물가 어디까지");

      expect(screen.getAllByText(/No citation signal was found/)).toHaveLength(2);
      expect(screen.getAllByText("Evidence got thinner.")).toHaveLength(2);
      expect(complaints.mock.calls.flat().join(" ")).not.toMatch(/same key/);
    } finally {
      complaints.mockRestore();
    }
  });

  // 서버가 유저 쪽을 열면서 지난 평가는 아직 잠가 두었다(2026-10-14). 받지 못한 목록을 "0건, 아직 평가한 것이 없어요"라고 적었다.
  it("says the earlier evaluations could not be loaded, rather than that there are none", async () => {
    stub({ history: { status: 401, body: "" } });

    renderPage();

    expect(await screen.findByText("This is not open to use without signing in yet.")).toBeInTheDocument();
    expect(screen.getByText("The earlier evaluations could not be loaded. The note at the top says why.")).toBeInTheDocument();
    expect(screen.queryByText("Nothing has been evaluated yet.")).not.toBeInTheDocument();
    expect(screen.queryByText(/0 saved links/)).not.toBeInTheDocument();
    // 평가하는 칸은 그대로 있다. 평가가 열려 있으면 쓸 수 있다.
    expect(screen.getByRole("button", { name: "Evaluate" })).toBeInTheDocument();
  });

  it("names the signals the article never supplied", async () => {
    await openStored();

    expect(screen.getByText("Signals the article didn't provide")).toBeInTheDocument();
    expect(screen.getByText("view count")).toBeInTheDocument();
    expect(screen.getByText("citation count")).toBeInTheDocument();
  });

  it("keeps the score breakdown behind a toggle", async () => {
    await openStored();

    expect(screen.queryByText("evidence density")).not.toBeInTheDocument();

    await userEvent.click(screen.getByText(/How each score was built/));

    expect(screen.getAllByText("evidence density").length).toBeGreaterThan(0);
  });

  // 배포 서버가 관심도의 세부 항목에 글자와 측정값 묶음을 넣기 시작했다. 화면은 그 묶음을 그대로 그리려다 멈춰서,
  // 저장된 평가 어느 것이든 세부 항목을 펼치면 화면이 통째로 오류 카드로 바뀌었다.
  it("opens the breakdown when the server mixes words and groups of measurements into it", async () => {
    stub({
      history: {
        status: 200,
        body: makeEvaluationHistory({
          items: [makeHistoryItem({
            latest_result: makeEvaluationResult({
              popularity: {
                score: 5.73,
                label: "low",
                breakdown: {
                  comment_signal_policy: "excluded_untrusted_engagement",
                  count_measurements: {
                    related_article_count: { measured_at: "", source: "single_article_placeholder", status: "synthetic_default", unit: "articles", used_in_score: false, value: 1 },
                    view_count: { measured_at: "", source: "", status: "unknown", unit: "views", used_in_score: false, value: 0 },
                  },
                  freshness_score: 99.58,
                  measurement_basis: "listing_only",
                },
              },
            }),
          })],
        }),
      },
    });
    renderPage();
    await userEvent.click(await screen.findByRole("button", { name: "Open" }));
    await findResultTitle("환율 급등, 수입물가 어디까지");

    await userEvent.click(screen.getByText(/How each score was built \(6\)/));

    // 화면이 멈추지 않았다. 다른 점수의 세부 항목도 그대로 있다.
    expect(screen.getAllByText("evidence density").length).toBeGreaterThan(0);
    expect(screen.getByText("listing only")).toBeInTheDocument();
    expect(screen.getByText("99.58")).toBeInTheDocument();
    // 임시로 채운 값이고 점수에 쓰지 않았다는 것을 숫자 아래에 적는다.
    const count = screen.getByText("related article count").closest("div");
    expect(count).toHaveTextContent("1synthetic default · not used in the score");
    // "view count"는 위의 빠진 입력 목록에도 있다. 세부 항목의 이름표(dt)만 집는다.
    expect(screen.getByText("view count", { selector: "dt" }).closest("div")).toHaveTextContent("0unknown · not used in the score");
  });

  it("shows the score movement and the reasons behind it", async () => {
    await openStored();

    // 바뀐 점수의 이름은 위 점수 칸과 같은 이름이다.
    expect(screen.getByText("Information value -11.53")).toBeInTheDocument();
    expect(screen.getByText("Bias risk +5.95")).toBeInTheDocument();
    // 좋아진 쪽은 초록, 나빠진 쪽은 빨강. 편향 위험은 오르면 나빠진 것이다.
    expect(screen.getByText("Information value -11.53")).toHaveClass("text-destructive");
    expect(screen.getByText("Bias risk +5.95")).toHaveClass("text-destructive");
    // 등급도 색으로 가른다. 이 기사는 정보 가치가 낮고 맥락이 빠질 위험이 있다.
    expect(screen.getByText("low information value")).toHaveClass("text-destructive");
    expect(screen.getByText("mixed framing")).toHaveClass("text-warning");
    expect(screen.getByText("Reliability signals weakened.")).toBeInTheDocument();
    expect(screen.getByText("Later independent evidence supports this article state.")).toBeInTheDocument();
  });

  it("says how long ago each saved evaluation was scored", async () => {
    await openStored();

    // 목록에서는 정확한 시각보다 얼마나 지났는지가 먼저 읽혀야 한다.
    const row = screen.getByText(/ago$/);
    expect(row.getAttribute("title")).toMatch(/2026/);
  });

  it("opens the original article in a new tab", async () => {
    await openStored();

    // 역할로 찾는다. 버튼 모양이라고 role="button"이 붙으면 보조기기가 링크를 버튼으로 읽는다.
    const link = screen.getByRole("link", { name: "Open original article" });
    expect(link).toHaveAttribute("href", "https://example.com/news/9");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noreferrer");
  });

  it("offers the input URL separately only when it differs from the source", async () => {
    stub({
      history: {
        status: 200,
        body: makeEvaluationHistory({
          items: [makeHistoryItem({
            latest_result: makeEvaluationResult({ url: "https://example.com/redirect", source_url: "https://example.com/real" }),
          })],
        }),
      },
    });

    renderPage();
    await userEvent.click(await screen.findByRole("button", { name: "Open" }));

    const input = await screen.findByRole("link", { name: "Open the link you entered" });
    expect(input).toHaveAttribute("href", "https://example.com/redirect");
  });

  it("falls back to the address when there is no title", async () => {
    stub({
      history: {
        status: 200,
        body: makeEvaluationHistory({ items: [makeHistoryItem({ title: "" })] }),
      },
    });

    renderPage();
    await userEvent.click(await screen.findByRole("button", { name: "Open" }));

    expect(await findResultTitle("https://example.com/news/9")).toBeInTheDocument();
  });
});

describe("NewsEvaluatorPage calibration panel", () => {
  // 같은 이름표가 상단 칸과 근거 종류별 표에 함께 나온다. 상단 칸이 먼저 나오므로 첫 이름표 옆 값을 읽는다.
  const summaryValue = (label: string) => (
    screen.getAllByText(label, { selector: "dt" })[0].nextElementSibling?.textContent
  );

  it("shows how far the scoring has been off", async () => {
    stub();

    renderPage();

    expect(await screen.findByText("How well the scores are calibrated")).toBeInTheDocument();
    expect(summaryValue("Average error")).toBe("11.83 pts");
    expect(summaryValue("Brier score")).toBe("0.0189");
    expect(summaryValue("Outcomes checked")).toBe("570");
    expect(summaryValue("States ready")).toBe("6 / 38");
  });

  /**
   * 이 화면에서 가장 중요한 문장이다. 확인 570건 중 569건은 평가기가 자기 예측을
   * 스스로 대조한 것이라, 오차 11.83점을 바깥 기준으로 검증된 정확도로 읽으면 안 된다.
   */
  it("says the accuracy figures are mostly the evaluator checking itself", async () => {
    stub();

    renderPage();

    expect(await screen.findByText(/569 of the 570 checks were the evaluator re-checking its own earlier scores/))
      .toBeInTheDocument();
    expect(screen.getByText("1 of 570 from outside evidence")).toBeInTheDocument();
  });

  it("is blunter still when nothing was confirmed from outside", async () => {
    stub({
      calibration: {
        status: 200,
        body: makeQLearningStatus({ external_outcome_count: 0, composite_only_outcome_count: 570 }),
      },
    });

    renderPage();

    expect(await screen.findByText(/None has been confirmed against outside evidence/))
      .toBeInTheDocument();
  });

  const openDetails = async () => {
    await userEvent.click(await screen.findByText(/^Details: where checks came from/));
  };

  it("keeps the figures and their main caveat in view, and folds the rest", async () => {
    stub();

    renderPage();

    expect(await screen.findByText(/569 of the 570 checks/)).toBeInTheDocument();
    expect(screen.queryByText(/Brier\/MAE are prequential/)).not.toBeInTheDocument();
    expect(screen.queryByText("Where the confirmations came from")).not.toBeInTheDocument();
    expect(screen.queryByText("Adjusts a score by at most ±6 points")).not.toBeInTheDocument();
  });

  it("passes on the server's own caveat rather than paraphrasing it", async () => {
    stub();

    renderPage();
    await openDetails();

    expect(screen.getByText(/Brier\/MAE are prequential/)).toBeInTheDocument();
  });

  it("splits the confirmations by where they came from, in plain words", async () => {
    stub();

    renderPage();
    await openDetails();

    expect(screen.getByText("Where the confirmations came from")).toBeInTheDocument();
    expect(screen.getByText("Corrections")).toBeInTheDocument();
    expect(screen.getByText("The evaluator re-checking itself")).toBeInTheDocument();
    expect(screen.queryByText("verification composite")).not.toBeInTheDocument();
  });

  it("states the limits it is allowed to work within", async () => {
    stub();

    renderPage();
    await openDetails();

    expect(screen.getByText("Adjusts a score by at most ±6 points")).toBeInTheDocument();
    expect(screen.getByText("Needs at least 12 samples per state")).toBeInTheDocument();
    expect(screen.getByText("Needs at least 3 confirmed outcomes")).toBeInTheDocument();
  });

  it("keeps the article kinds behind a toggle", async () => {
    stub();

    renderPage();

    await screen.findByText("How well the scores are calibrated");
    await openDetails();
    expect(screen.queryByText("publisher medium")).not.toBeInTheDocument();

    await userEvent.click(screen.getByText(/Article types seen most often/));

    expect(screen.getByText("publisher medium")).toBeInTheDocument();
    expect(screen.getByText("105,075")).toBeInTheDocument();
  });

  it("says so when nothing has been checked against an outcome yet", async () => {
    stub({ calibration: { status: 200, body: makeQLearningStatus({ exists: false }) } });

    renderPage();

    expect(await screen.findByText(/No scores have been checked against a later outcome yet/)).toBeInTheDocument();
    expect(queryTerm("Average error")).not.toBeInTheDocument();
  });

  it("leaves the figures blank on an older backend that does not report them", async () => {
    // 저장소에 커밋된 백엔드는 brier/mae를 돌려주지 않는다. 그 응답으로도 화면이 서야 한다.
    stub({
      calibration: {
        status: 200,
        body: makeQLearningStatus({
          brier_score: undefined,
          mae_points: undefined,
          calibration_note: undefined,
          calibration_outcome_count: undefined,
          external_outcome_count: undefined,
          composite_only_outcome_count: undefined,
          calibration_by_evidence_kind: undefined,
          min_verified_outcomes_for_adjustment: undefined,
          learning_policy: undefined,
        }),
      },
    });

    renderPage();

    expect(await screen.findByText("How well the scores are calibrated")).toBeInTheDocument();
    expect(summaryValue("States ready")).toBe("6 / 38");
    expect(summaryValue("Average error")).toBe("-");
    expect(summaryValue("Brier score")).toBe("-");
    expect(screen.queryByText("Where the confirmations came from")).not.toBeInTheDocument();
    expect(screen.queryByText("What these figures actually measure")).not.toBeInTheDocument();
  });

  it("does not let a calibration failure disturb the rest of the screen", async () => {
    stub({ calibration: { status: 500, body: { error: "q table unavailable" } } });

    renderPage();

    expect(await screen.findByText(/The calibration record couldn't be loaded/)).toBeInTheDocument();
    expect(screen.getByText("Earlier evaluations")).toBeInTheDocument();
    expect(screen.getByText("Scored 3 times")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});

describe("NewsEvaluatorPage withheld judgements", () => {
  /**
   * 백엔드는 제목만 보고 매긴 편향·논리와 그걸 포함한 정보가치를 보여줄 때 가린다
   * (ssal/services/evaluation_display.py). 서버 기록 100건 중 52건이 이 경우였는데,
   * API는 원래 점수를 그대로 주므로 이 화면이 가리지 않으면 판단처럼 보인다.
   */
  const titleOnly = (overrides: Parameters<typeof makeEvaluationResult>[0] = {}) => makeEvaluationResult({
    evidence_basis: "title_only",
    withheld_judgements: ["bias", "logic"],
    missing_features: ["article_body_or_preview", "view_count"],
    diagnostics: ["Logic support looks weak."],
    ...overrides,
  });

  const openStoredResult = async (latestResult: ReturnType<typeof makeEvaluationResult>) => {
    stub({
      history: { status: 200, body: makeEvaluationHistory({ items: [makeHistoryItem({ latest_result: latestResult })] }) },
    });
    renderPage();
    await userEvent.click(await screen.findByRole("button", { name: "Open" }));
    await findResultTitle("환율 급등, 수입물가 어디까지");
  };

  // 점수 칸 이름표(dt) 바로 뒤 줄의 첫 칸이 점수다.
  const scoreCardValue = (name: string) => (
    screen.getByText(name, { selector: "dt" }).nextElementSibling?.firstElementChild?.textContent
  );

  it("does not show bias, logic or information value as findings when only the headline was read", async () => {
    await openStoredResult(titleOnly());

    for (const name of ["Information value", "Logic support", "Bias risk"]) {
      expect(scoreCardValue(name)).toBe("Withheld");
    }
    expect(screen.queryByText("33.28")).not.toBeInTheDocument();
    expect(screen.queryByText("41.92")).not.toBeInTheDocument();
  });

  it("keeps the scores that do not depend on the article text", async () => {
    await openStoredResult(titleOnly());

    expect(scoreCardValue("Reliability")).toBe("48.8");
    expect(scoreCardValue("Popularity")).toBe("5.73");
    expect(scoreCardValue("Evaluation confidence")).toBe("42.42");
  });

  it("says why, and that a lack of evidence is not a verdict on quality", async () => {
    await openStoredResult(titleOnly());

    expect(screen.getByText(/Not enough evidence doesn't mean low quality/)).toBeInTheDocument();
    expect(screen.getByText("Scored from: the headline only")).toBeInTheDocument();
  });

  it("hides the change log and the explanations that would repeat the withheld scores", async () => {
    await openStoredResult(titleOnly());

    expect(screen.queryByText("Since the last evaluation")).not.toBeInTheDocument();
    expect(screen.queryByText("bias +5.95")).not.toBeInTheDocument();
    expect(screen.queryByText("What the scoring noticed")).not.toBeInTheDocument();
    expect(screen.queryByText("Logic support looks weak.")).not.toBeInTheDocument();
  });

  it("keeps the headings in order with the breakdown open", async () => {
    await openStoredResult(makeEvaluationResult());
    await userEvent.click(screen.getByText(/How each score was built/));

    // 점수 칸 이름은 제목이 아니고, 세부 항목 제목은 카드 제목(h2) 바로 아래 단계(h3)다.
    expect(screen.getAllByRole("heading", { level: 3 }).length).toBeGreaterThan(0);
    expect(headingSkips()).toEqual([]);
  });

  it("leaves the withheld scores out of the breakdown", async () => {
    await openStoredResult(titleOnly());

    expect(screen.getByText("How each score was built (3)")).toBeInTheDocument();
    await userEvent.click(screen.getByText(/How each score was built/));

    // 펼친 뒤에도 편향은 유보 칸 하나뿐이고 세부 항목이 없다. 가리지 않은 신뢰도는 세부 항목(h3)이 붙는다.
    expect(screen.getAllByText("Bias risk", { selector: "dt" })).toHaveLength(1);
    expect(screen.queryByRole("heading", { name: "Bias risk" })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 3, name: "Reliability" })).toBeInTheDocument();
  });

  it("treats an older record with no evidence field the same way", async () => {
    await openStoredResult(makeEvaluationResult({ missing_features: ["article_body_or_preview"] }));

    expect(scoreCardValue("Logic support")).toBe("Withheld");
    expect(screen.getByText("Scored from: not recorded")).toBeInTheDocument();
  });

  it("only caveats a preview, without hiding any score", async () => {
    await openStoredResult(makeEvaluationResult({ evidence_basis: "preview" }));

    expect(scoreCardValue("Logic support")).toBe("41.92");
    expect(screen.getByText(/the context of the full article wasn't checked/)).toBeInTheDocument();
    expect(screen.queryByText(/Not enough evidence doesn't mean low quality/)).not.toBeInTheDocument();
  });

  it("adds no caveat when the full article was read", async () => {
    await openStoredResult(makeEvaluationResult({ evidence_basis: "body", withheld_judgements: [] }));

    expect(scoreCardValue("Bias risk")).toBe("33.28");
    expect(screen.getByText("Scored from: the full article text")).toBeInTheDocument();
    expect(screen.queryByText(/does not mean low quality|was not checked/)).not.toBeInTheDocument();
  });

  it("does not show a number for information value in the list either", async () => {
    stub({
      history: { status: 200, body: makeEvaluationHistory({ items: [makeHistoryItem({ latest_result: titleOnly() })] }) },
    });

    renderPage();

    expect(await screen.findByText("Information value withheld")).toBeInTheDocument();
    expect(screen.queryByText("Information value 49.33")).not.toBeInTheDocument();
    expect(screen.getByText("Reliability 48.8")).toBeInTheDocument();
  });

  it("withholds a fresh evaluation that only had the headline", async () => {
    stub({ evaluate: { status: 200, body: titleOnly({ auto_extracted: { title: "제목만 읽힌 기사" } }) } });

    renderPage();
    await evaluateUrl();

    await findResultTitle("제목만 읽힌 기사");
    expect(scoreCardValue("Bias risk")).toBe("Withheld");
  });
});

describe("NewsEvaluatorPage in another language", () => {
  it("reads in Korean when Korean is chosen", async () => {
    stub();

    renderWithQuery(<NewsEvaluatorPage />, { language: "ko" });

    expect(await screen.findByText("지난 평가")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "평가하기" })).toBeInTheDocument();
    // 링크 입력은 type="url"이라 textbox다.
    expect(screen.getByRole("textbox", { name: "뉴스 링크" })).toBeInTheDocument();
    expect(screen.getByText("열린 기사가 없어요")).toBeInTheDocument();

    // 결과 카드는 지난 평가를 열어야 나온다. 지표 이름과 무엇을 보고 매겼는지도 한국어로 나온다.
    await userEvent.click(screen.getByRole("button", { name: "열기" }));
    expect(await screen.findByText("정보 가치")).toBeInTheDocument();
    expect(screen.getByText(/^무엇을 보고 매겼나: /)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "보고 있음" })).toHaveAttribute("aria-pressed", "true");
  });

  it("names the server's grades, missing signals, scoring stage and learning policy in Korean", async () => {
    stub();

    renderWithQuery(<NewsEvaluatorPage />, { language: "ko" });
    await userEvent.click(await screen.findByRole("button", { name: "열기" }));

    // 예전에는 한국어 화면에도 "mixed signal", "low information value"처럼 서버 값이 그대로 나왔다.
    expect(await screen.findByText("신호 엇갈림")).toBeInTheDocument();
    expect(screen.getByText("정보 가치 낮음")).toBeInTheDocument();
    expect(screen.getByText("맥락 빠짐 위험")).toBeInTheDocument();
    expect(screen.getByText("조회수")).toBeInTheDocument();
    expect(screen.getByText("규칙 기반 v7 단계가 매긴 점수예요.")).toBeInTheDocument();
    expect(screen.getByText("정보 가치 -11.53")).toBeInTheDocument();
    expect(screen.queryByText(/mixed signal|low information value|view count|rule based/)).not.toBeInTheDocument();
    // 평가기가 영어로 보내는 정해진 문장(점수 칸 요약, 채점이 눈여겨본 것)도 옮긴다.
    expect(screen.getByText("틀 짓기나 감정적인 표현이 조금 있어요.")).toBeInTheDocument();
    expect(screen.getByText("인용 신호가 없어 신뢰도와 논리를 더 조심스럽게 매겼어요.")).toBeInTheDocument();
    // 모르는 문장은 뜻이 틀리게 옮겨지지 않도록 받은 그대로 둔다.
    expect(screen.getByText("Weak information value until trust signals improve.")).toBeInTheDocument();
    // 지난번과 비교의 문장도, 숫자가 든 틀 문장까지 옮긴다.
    expect(screen.getByText("정보 가치가 11.53점 내렸어요.")).toBeInTheDocument();
    expect(screen.getByText("신뢰 신호가 약해졌어요.")).toBeInTheDocument();
    expect(screen.getByText("나중에 나온 독립된 근거가 이 기사 상태를 뒷받침해요.")).toBeInTheDocument();

    await userEvent.click(screen.getByText(/^자세히:/));
    expect(screen.getByText("검증된 결과만 반영(v1)")).toBeInTheDocument();
  });

  it("keeps the calibration caveat in Japanese", async () => {
    stub();

    renderWithQuery(<NewsEvaluatorPage />, { language: "ja" });

    expect(await screen.findByText("採点の補正状況")).toBeInTheDocument();
    expect(screen.getByText("この数字が実際に測っているもの")).toBeInTheDocument();
    // 자기 대조뿐이라는 사정은 번역돼도 그대로 남아야 한다.
    expect(screen.getByText(/自己一貫性/)).toBeInTheDocument();
  });
});

const renderForUser = (language?: "ko" | "ja") => renderWithQuery(<NewsEvaluatorPage />, { initialEntries: ["/news-evaluator"], audience: "user", language });
const evaluations = (requests: { url: string }[]) => requests.filter((request) => request.url.includes("/api/evaluate-news"));

/**
 * 유저 앱(로그인 없이 보는 쪽)의 뉴스 평가. 2026-10-17 백엔드가 새 평가(POST /api/evaluate-news)를 유저에게 열지 않고
 * 잠가 두기로 했다. 유저는 지난 평가만 읽는다. 보정 현황(모델 내부 지표, 로그인이 필요한 요청)도 보여 주지 않는다.
 */
describe("NewsEvaluatorPage in the user app", () => {
  it("does not ask for or show the calibration status", async () => {
    const requests = stub();

    renderForUser();
    await screen.findByText("Earlier evaluations");

    expect(screen.queryByText("How well the scores are calibrated")).not.toBeInTheDocument();
    expect(requests.some((request) => request.url.includes("/api/q-learning-status"))).toBe(false);
  });

  it("has nowhere to paste a link, and says what the screen is for instead", async () => {
    stub();

    renderForUser();

    expect(await screen.findByText(/See how saved news articles scored/)).toBeInTheDocument();
    // 없는 기능을 "아직 열리지 않았어요"라고 알리지 않는다. 유저에게는 보기 좋지 않다(2026-10-18).
    expect(screen.queryByText(/not open/)).not.toBeInTheDocument();
    expect(screen.queryByLabelText("News link")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Evaluate" })).not.toBeInTheDocument();
    expect(screen.queryByText(/left today/)).not.toBeInTheDocument();
    // "위에 링크를 넣거나…"라고 하는 빈 결과 카드도 없다. 넣을 칸이 없다.
    expect(screen.queryByText("No article open")).not.toBeInTheDocument();
    expect(screen.queryByText(/Paste a link/)).not.toBeInTheDocument();
    // 화면의 이름은 그대로 맨 위에 있다.
    expect(screen.getByRole("heading", { name: "News Evaluator" })).toBeInTheDocument();
    expect(headingSkips()).toEqual([]);
  });

  it("still opens an earlier evaluation and its scores, without evaluating anything", async () => {
    const requests = stub();

    renderForUser();
    await userEvent.click(await screen.findByRole("button", { name: "Open" }));

    expect(await findResultTitle("환율 급등, 수입물가 어디까지")).toBeInTheDocument();
    expect(screen.getByText("Information value")).toBeInTheDocument();
    expect(evaluations(requests)).toHaveLength(0);
    expect(requests.every((request) => request.method === "GET")).toBe(true);
  });

  // 서버가 지난 평가를 아직 잠가 두었으면(2026-10-17 열기로 했다) 받지 못했다고 적는다. 평가하는 칸은 여전히 없다.
  it("says the earlier evaluations could not be loaded while the server still keeps them locked", async () => {
    stub({ history: { status: 401, body: "" } });

    renderForUser();

    expect(await screen.findByText("This is not open to use without signing in yet.")).toBeInTheDocument();
    expect(screen.getByText("The earlier evaluations could not be loaded. The note at the top says why.")).toBeInTheDocument();
    expect(screen.queryByLabelText("News link")).not.toBeInTheDocument();
  });

  it("says what the screen is for in Korean and Japanese", async () => {
    stub();

    const korean = renderForUser("ko");
    expect(await screen.findByText(/저장된 뉴스 기사가 어떤 점수를 받았는지 봐요/)).toBeInTheDocument();
    expect(screen.queryByText(/열리지 않았/)).not.toBeInTheDocument();
    korean.unmount();

    renderForUser("ja");
    expect(await screen.findByText(/保存されたニュース記事のスコアを確認できます/)).toBeInTheDocument();
    expect(screen.queryByText(/公開されていません/)).not.toBeInTheDocument();
  });

  it("keeps the form and its notes in the admin app", async () => {
    stub();

    renderPage();

    expect(await screen.findByLabelText("News link")).toBeInTheDocument();
    expect(screen.getByText("No article open")).toBeInTheDocument();
    expect(screen.queryByText(/See how saved news articles scored/)).not.toBeInTheDocument();
  });
});

/**
 * 서버가 평가하기를 유저에게 열면(USER_FEATURES.evaluate) 유저도 평가한다. 평가는 서버가 그 링크를 직접 가져오는
 * 무거운 일이라 하루 횟수를 둔다.
 */
describe("NewsEvaluatorPage in the user app, once evaluating is opened to users", () => {
  beforeEach(() => {
    features.evaluate = true;
    window.localStorage.removeItem(EVALUATIONS_STORAGE_KEY);
  });
  afterEach(() => { features.evaluate = false; });

  it("shows the form again, with the plain note on top and no read-only note", async () => {
    stub();

    renderForUser();

    expect(await screen.findByLabelText("News link")).toBeInTheDocument();
    expect(screen.getByText(/Paste a news link to see how much it tells you/)).toBeInTheDocument();
    expect(screen.queryByText(/See how saved news articles scored/)).not.toBeInTheDocument();
    expect(screen.getByText("No article open")).toBeInTheDocument();
  });

  it("says how many evaluations are left today, and counts each one sent", async () => {
    const requests = stub();

    renderForUser();
    expect(await screen.findByText("5 left today, out of 5 evaluations a day.")).toBeInTheDocument();

    await evaluateUrl();
    await findResultTitle("새로 평가한 기사");

    expect(screen.getByText("4 left today, out of 5 evaluations a day.")).toBeInTheDocument();
    expect(evaluations(requests)).toHaveLength(1);
  });

  it("stops at the daily limit, keeps past evaluations readable, and remembers across a reload", async () => {
    const requests = stub();
    // 오늘 이미 네 번 썼다.
    window.localStorage.setItem(EVALUATIONS_STORAGE_KEY, JSON.stringify({ day: new Date().toLocaleDateString("sv-SE"), count: 4 }));

    const first = renderForUser();
    expect(await screen.findByText("1 left today, out of 5 evaluations a day.")).toBeInTheDocument();
    await evaluateUrl();
    await findResultTitle("새로 평가한 기사");

    expect(screen.getByText(/You have used today's 5 evaluations\. You can evaluate again tomorrow/)).toBeInTheDocument();
    expect(screen.getByLabelText("News link")).toBeDisabled();
    expect(screen.getByRole("button", { name: "Evaluate" })).toBeDisabled();
    // 지난 평가는 계속 열어 볼 수 있다. 다시 평가하지 않고 저장된 결과를 읽는 것이라 횟수와 무관하다.
    expect(screen.getByText("Earlier evaluations")).toBeInTheDocument();
    first.unmount();

    // 새로 열어도 오늘은 끝이다.
    renderForUser();
    expect(await screen.findByText(/You have used today's 5 evaluations/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Evaluate" })).toBeDisabled();
    expect(evaluations(requests)).toHaveLength(1);
  });

  it("starts the count again on a new day", async () => {
    stub();
    window.localStorage.setItem(EVALUATIONS_STORAGE_KEY, JSON.stringify({ day: "2026-01-01", count: 5 }));

    renderForUser();

    expect(await screen.findByText("5 left today, out of 5 evaluations a day.")).toBeInTheDocument();
    expect(screen.getByLabelText("News link")).toBeEnabled();
  });

  it("counts a failed evaluation too, since the server already fetched the link", async () => {
    stub({ evaluate: { status: 502, body: { error: "could not fetch the article" } } });

    renderForUser();
    await evaluateUrl();

    expect(await screen.findByText("could not fetch the article")).toBeInTheDocument();
    expect(screen.getByText("4 left today, out of 5 evaluations a day.")).toBeInTheDocument();
  });

  // 이 화면이 열릴 때 읽은 횟수만 믿으면, 미리 열어 둔 탭마다 한 번씩 더 보낼 수 있었다.
  it("does not send one more from a tab that was open before the limit was used up in another", async () => {
    const requests = stub();

    renderForUser();
    expect(await screen.findByText("5 left today, out of 5 evaluations a day.")).toBeInTheDocument();
    // 그 사이 다른 탭에서 오늘 치를 다 썼다.
    window.localStorage.setItem(EVALUATIONS_STORAGE_KEY, JSON.stringify({ day: new Date().toLocaleDateString("sv-SE"), count: 5 }));
    await evaluateUrl();

    expect(await screen.findByText(/You have used today's 5 evaluations/)).toBeInTheDocument();
    expect(evaluations(requests)).toHaveLength(0);
    expect(screen.getByRole("button", { name: "Evaluate" })).toBeDisabled();
  });

  it("picks up the count where another tab left it", async () => {
    const requests = stub();

    renderForUser();
    await screen.findByText("5 left today, out of 5 evaluations a day.");
    window.localStorage.setItem(EVALUATIONS_STORAGE_KEY, JSON.stringify({ day: new Date().toLocaleDateString("sv-SE"), count: 3 }));
    await evaluateUrl();
    await findResultTitle("새로 평가한 기사");

    expect(screen.getByText("1 left today, out of 5 evaluations a day.")).toBeInTheDocument();
    expect(evaluations(requests)).toHaveLength(1);
  });

  // 저장이 막힌 브라우저(사생활 보호 설정)에서는 적어 둔 값이 늘지 않는다. 그 값만 보면 횟수가 영영 1에서 멈췄다.
  it("still stops at the limit during the visit when the browser will not store anything", async () => {
    const requests = stub();
    const refused = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("The quota has been exceeded.", "QuotaExceededError");
    });

    try {
      renderForUser();
      for (let sent = 1; sent <= 5; sent++) {
        await evaluateUrl(`https://example.com/news/${sent}`);
        await findResultTitle("새로 평가한 기사");
        await waitFor(() => expect(evaluations(requests)).toHaveLength(sent));
        if (sent < 5) expect(await screen.findByText(`${5 - sent} left today, out of 5 evaluations a day.`)).toBeInTheDocument();
      }

      expect(await screen.findByText(/You have used today's 5 evaluations/)).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Evaluate" })).toBeDisabled();
      expect(evaluations(requests)).toHaveLength(5);
    } finally {
      refused.mockRestore();
    }
  });

  it("says the limit in Korean", async () => {
    stub();

    renderForUser("ko");

    expect(await screen.findByText("오늘 5번 더 평가할 수 있어요 (하루 5번).")).toBeInTheDocument();
  });

  it("puts no limit on the admin app", async () => {
    const requests = stub();
    window.localStorage.setItem(EVALUATIONS_STORAGE_KEY, JSON.stringify({ day: new Date().toLocaleDateString("sv-SE"), count: 99 }));

    renderPage();
    await evaluateUrl();
    await findResultTitle("새로 평가한 기사");

    expect(screen.queryByText(/left today/)).not.toBeInTheDocument();
    expect(evaluations(requests)).toHaveLength(1);
    // 관리자 앱의 평가는 유저 쪽 횟수를 건드리지 않는다.
    expect(JSON.parse(window.localStorage.getItem(EVALUATIONS_STORAGE_KEY) ?? "{}").count).toBe(99);
  });
});

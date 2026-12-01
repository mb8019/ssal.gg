import { describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { makeDisagreementExample, makeDisagreementSummary } from "@/test/fixtures";
import { termValue } from "@/test/outline";
import { renderWithQuery } from "@/test/renderWithQuery";

import { ModelDisagreementMonitor } from "./ModelDisagreementMonitor";

const summary = makeDisagreementSummary({
  recent_snapshot_count: 40,
  compared_snapshots: 16,
  full_agreement_count: 14,
  bias_disagreement_count: 2,
  logic_disagreement_count: 1,
  both_disagreement_count: 1,
  any_disagreement_rate: 0.125,
  missing_prediction_count: 3,
  unlabeled_reference_count: 5,
  bias_by_label: [
    { label: "left_leaning", count: 8, agreement_count: 5, disagreement_count: 3, disagreement_rate: 0.375 },
  ],
  recent_disagreements: [makeDisagreementExample({
    reasons: ["bias_mismatch", "low_confidence"],
    human_labels: { bias: null, logic: "sound" },
    model_labels: { bias: "neutral", logic: "weak_evidence" },
  })],
});

// 숫자 칸은 이름표(dt) 바로 뒤에 값(dd)이 온다. 이름표로 칸을 찾아 그 값을 읽는다.
const blockValue = (name: string) => termValue(name);
const section = (title: string) => {
  const box = screen.getByRole("heading", { level: 3, name: title }).parentElement;
  if (!box) throw new Error(`expected the ${title} section`);
  return box;
};

describe("ModelDisagreementMonitor", () => {
  it("counts how often the model and people agree", () => {
    renderWithQuery(<ModelDisagreementMonitor summary={summary} onSelectSnapshot={() => {}} />);

    expect(blockValue("Snapshots compared")).toBe("16");
    expect(blockValue("Full agreement")).toBe("14");
    expect(blockValue("Bias disagreement")).toBe("2");
    expect(blockValue("Logic disagreement")).toBe("1");
    expect(blockValue("Both disagree")).toBe("1");
    expect(blockValue("Any disagreement")).toBe("12.5%");
    expect(screen.getByText("Sample: 40 of 200")).toBeInTheDocument();
    expect(screen.getByText("No model prediction: 3")).toBeInTheDocument();
    expect(screen.getByText("No human label: 5")).toBeInTheDocument();
  });

  it("breaks the disagreements down by label, with a bar as long as the rate", () => {
    renderWithQuery(<ModelDisagreementMonitor summary={summary} onSelectSnapshot={() => {}} />);

    const bias = section("Bias by label");
    // 서버 라벨은 번역하지 않고 이름처럼 다듬어 보여 준다.
    const row = within(bias).getByText("Left Leaning").parentElement as HTMLElement;
    expect(within(row).getByText("3 / 8")).toBeInTheDocument();
    expect(bias.querySelector("[style]")).toHaveStyle({ width: "37.5%" });
    // 논리 쪽은 견줄 라벨이 아직 없다.
    expect(within(section("Logic by label")).getByText("No comparable labels yet.")).toBeInTheDocument();
  });

  it("lists recent disagreements and opens one for review", async () => {
    const onSelectSnapshot = vi.fn();
    renderWithQuery(<ModelDisagreementMonitor summary={summary} onSelectSnapshot={onSelectSnapshot} />);

    const recent = section("Recent disagreements");
    expect(within(recent).getByText("환율 급등 보도")).toBeInTheDocument();
    // 사람이 편향 라벨을 달지 않았으면 빈칸 대신 "Unlabeled"라고 적는다.
    expect(within(recent).getByText("Human: Unlabeled / Sound · Model: Neutral / Weak Evidence")).toBeInTheDocument();
    expect(within(recent).getByText("Bias Mismatch")).toBeInTheDocument();
    expect(within(recent).getByText("Low Confidence")).toBeInTheDocument();

    await userEvent.click(within(recent).getByRole("button", { name: "Review" }));

    expect(onSelectSnapshot).toHaveBeenCalledWith("snapshot-7");
  });

  it("says so when the model agrees with every label in the sample", () => {
    const agreeing = makeDisagreementSummary({ recent_snapshot_count: 12, compared_snapshots: 12, full_agreement_count: 12 });

    renderWithQuery(<ModelDisagreementMonitor summary={agreeing} onSelectSnapshot={() => {}} />);

    expect(screen.getByText("No disagreements between the model and human labels in the current sample.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Review" })).not.toBeInTheDocument();
    expect(screen.getAllByText("No comparable labels yet.")).toHaveLength(2);
    expect(blockValue("Any disagreement")).toBe("0.0%");
  });

  it("says in one line that there is nothing to compare yet, instead of six zeros", () => {
    renderWithQuery(<ModelDisagreementMonitor summary={makeDisagreementSummary()} onSelectSnapshot={() => {}} />);

    expect(screen.getByText(/Nothing to compare yet/)).toBeInTheDocument();
    expect(screen.queryByText("Any disagreement")).not.toBeInTheDocument();
    expect(screen.queryByText("No comparable labels yet.")).not.toBeInTheDocument();
  });

  it("reads in Korean when Korean is chosen", () => {
    renderWithQuery(<ModelDisagreementMonitor summary={summary} onSelectSnapshot={() => {}} />, { language: "ko" });

    expect(screen.getByText("모델 불일치 모니터")).toBeInTheDocument();
    expect(blockValue("하나라도 불일치")).toBe("12.5%");
    expect(screen.getByText("표본 40 / 200")).toBeInTheDocument();
    expect(screen.getByText(/라벨 없음/)).toBeInTheDocument();
  });

  it("names the server's labels in Korean when it knows them", () => {
    const known = makeDisagreementSummary({
      compared_snapshots: 3,
      bias_by_label: [{ label: "opinionated", count: 3, agreement_count: 2, disagreement_count: 1, disagreement_rate: 1 / 3 }],
      recent_disagreements: [makeDisagreementExample({
        reasons: ["bias_mismatch"],
        human_labels: { bias: "fact_centered", logic: "well_supported" },
        model_labels: { bias: "opinionated", logic: "context_missing_risk" },
      })],
    });

    renderWithQuery(<ModelDisagreementMonitor summary={known} onSelectSnapshot={() => {}} />, { language: "ko" });

    expect(screen.getByText("의견 위주")).toBeInTheDocument();
    expect(screen.getByText(/사실 중심/)).toBeInTheDocument();
    expect(screen.getByText(/맥락 빠짐 위험/)).toBeInTheDocument();
    // 불일치 이유는 아직 뜻을 모르는 값이라 읽을 수 있게만 다듬는다.
    expect(screen.getByText("Bias Mismatch")).toBeInTheDocument();
  });
});

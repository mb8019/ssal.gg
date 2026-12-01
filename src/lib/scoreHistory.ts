import { numberOr, recordOr, textOr } from "./shape";

export type ScoreObservation = { observed_at: string; score: number };

/** Keep only dated, numeric observations, in order, with one value per timestamp. */
export const readScoreHistory = (raw: unknown, scoreKey: "score" | "attention_score"): ScoreObservation[] => {
  if (!Array.isArray(raw)) return [];

  const samples = new Map<number, ScoreObservation>();
  for (const item of raw) {
    const entry = recordOr(item as Record<string, unknown>);
    const observed_at = textOr(entry.observed_at);
    const time = Date.parse(observed_at);
    const score = numberOr(entry[scoreKey], NaN);
    if (Number.isFinite(time) && Number.isFinite(score)) samples.set(time, { observed_at, score });
  }

  return [...samples.entries()].sort(([a], [b]) => a - b).map(([, sample]) => sample);
};

export const mergeScoreHistory = (...histories: ScoreObservation[][]): ScoreObservation[] => (
  readScoreHistory(histories.flat(), "score")
);

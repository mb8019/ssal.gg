const rootKey = ["news-labeling"] as const;

export const newsLabelingQueryKeys = {
  all: rootKey,
  dashboard: [...rootKey, "dashboard"] as const,
  reviewQueue: [...rootKey, "review-queue"] as const,
  widerSnapshots: [...rootKey, "wider-snapshots"] as const,
  trainingStatus: [...rootKey, "training-status"] as const,
  disagreement: [...rootKey, "disagreement"] as const,
  raters: [...rootKey, "raters"] as const,
  audit: [...rootKey, "audit"] as const,
};

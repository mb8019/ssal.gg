import { getJson, postJson } from "@/lib/http";

import type {
  AuditEvent,
  DisagreementSummary,
  LabelPayload,
  NewsLabelDashboard,
  NewsSnapshot,
  Rater,
  RaterPayload,
  TrainingStatus,
} from "../model/newsLabeling.types";

export const newsLabelingApi = {
  dashboard: () => getJson<NewsLabelDashboard>("/api/news-label-dashboard?limit=24"),
  trainingStatus: () => getJson<TrainingStatus>("/api/news-label-training-status"),
  disagreement: () => getJson<DisagreementSummary>("/api/news-label-disagreement?limit=200&example_limit=8"),
  audit: () => getJson<{ count: number; events: AuditEvent[] }>("/api/news-label-audit?limit=12"),
  reviewQueue: () => getJson<{ count: number; items: NewsSnapshot[] }>("/api/news-label-review-queue?limit=12"),
  raters: () => getJson<{ count: number; raters: Rater[] }>("/api/news-label-raters"),
  // 스냅샷 하나만 받는 API가 없어서, 서버가 주는 가장 긴 목록(둘 다 limit 50이 최대)을 함께 받아 그 안에서 찾는다.
  widerSnapshots: async () => {
    const [dashboard, queue] = await Promise.all([
      getJson<NewsLabelDashboard>("/api/news-label-dashboard?limit=50"),
      getJson<{ count: number; items: NewsSnapshot[] }>("/api/news-label-review-queue?limit=50"),
    ]);
    return [...dashboard.recent_snapshots, ...queue.items];
  },
  ingest: (url: string) => postJson<{ status: "ok"; snapshot: NewsSnapshot }>("/api/news-label-ingest", { url }),
  saveLabel: (payload: LabelPayload) => postJson<{ status: "ok"; snapshot: NewsSnapshot }>("/api/news-label", payload),
  saveRater: (payload: RaterPayload) => postJson<{ status: "ok"; rater: Rater }>("/api/news-label-rater", payload),
  exportDataset: (includeReviewRequired: boolean) => postJson<{ status: "ok"; training_status: TrainingStatus }>("/api/news-label-export", {
    include_review_required: includeReviewRequired,
  }),
  trainBaseline: (includeReviewRequired: boolean) => postJson<{ status: "ok"; training_status: TrainingStatus }>("/api/news-label-train", {
    include_review_required: includeReviewRequired,
  }),
};

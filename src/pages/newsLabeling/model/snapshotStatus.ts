import type { NewsSnapshot } from "./newsLabeling.types";

/** 상태 배지의 색. 확정은 초록, 검토가 필요하면 주황, 라벨이 붙어 준비됐으면 파랑, 새것은 테두리만. */
export const snapshotStatusVariant = (snapshot: NewsSnapshot) => (
  snapshot.aggregate.gold_locked
    ? "success" as const
    : snapshot.aggregate.review_required
      ? "warning" as const
      : snapshot.aggregate.label_count
        ? "info" as const
        : "outline" as const
);

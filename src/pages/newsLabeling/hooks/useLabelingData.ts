import { useEffect, useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useScreenCopy } from "@/hooks/useScreenCopy";

import { newsLabelingCopy } from "../i18n/newsLabeling.copy";
import { newsLabelingApi } from "../api/newsLabeling.api";
import { newsLabelingQueryKeys } from "../api/newsLabeling.queryKeys";
import { useNewsLabelingContext } from "../context/newsLabeling.context";
import type { LabelPayload, NewsLabelDashboard, NewsSnapshot } from "../model/newsLabeling.types";
import { splitRequestError } from "@/lib/requestState";

import { useActionRefresh } from "./useActionRefresh";

export const useLabelingData = () => {
  const copy = useScreenCopy(newsLabelingCopy);
  const queryClient = useQueryClient();
  const { refresh, refreshInBackground } = useActionRefresh();
  const { selectedSnapshotId, selectSnapshot } = useNewsLabelingContext();
  const dashboardQuery = useQuery({
    queryKey: newsLabelingQueryKeys.dashboard,
    queryFn: newsLabelingApi.dashboard,
  });
  const reviewQueueQuery = useQuery({
    queryKey: newsLabelingQueryKeys.reviewQueue,
    queryFn: newsLabelingApi.reviewQueue,
  });

  // 응답에 담겨 온 스냅샷을 먼저 목록에 반영한다. 재조회가 실패해도 방금 처리한
  // 기사가 화면에 보이도록 하기 위한 것이며, counts는 서버가 계산하므로 뒤따르는
  // background 재조회에서 맞춰진다.
  const applySnapshot = (snapshot: NewsSnapshot) => {
    queryClient.setQueryData<NewsLabelDashboard>(newsLabelingQueryKeys.dashboard, (previous) => {
      if (!previous) return previous;

      const exists = previous.recent_snapshots.some((item) => item.snapshot_id === snapshot.snapshot_id);

      return {
        ...previous,
        recent_snapshots: exists
          ? previous.recent_snapshots.map((item) => item.snapshot_id === snapshot.snapshot_id ? snapshot : item)
          : [snapshot, ...previous.recent_snapshots],
      };
    });
    refreshInBackground();
  };

  const ingestMutation = useMutation({
    mutationFn: newsLabelingApi.ingest,
    onSuccess: (result) => {
      selectSnapshot(result.snapshot.snapshot_id);
      applySnapshot(result.snapshot);
    },
  });
  const labelMutation = useMutation({
    mutationFn: newsLabelingApi.saveLabel,
    onSuccess: (result, payload) => {
      selectSnapshot(payload.snapshot_id);
      applySnapshot(result.snapshot);
    },
  });

  const dashboard = dashboardQuery.data ?? null;

  useEffect(() => {
    if (!selectedSnapshotId && dashboard?.recent_snapshots[0]) {
      selectSnapshot(dashboard.recent_snapshots[0].snapshot_id);
    }
  }, [dashboard, selectSnapshot, selectedSnapshotId]);

  const loadedSelection = useMemo(() => [
    ...(dashboard?.recent_snapshots ?? []),
    ...(reviewQueueQuery.data?.items ?? []),
  ].find((snapshot) => snapshot.snapshot_id === selectedSnapshotId) ?? null, [dashboard, reviewQueueQuery.data, selectedSnapshotId]);

  // 학습의 불일치 사례나 관리의 작업 기록에서 연 스냅샷은 최근 24개·검토 대기 12개보다 오래됐을 수 있다.
  // 스냅샷 하나만 받는 API가 없어서(docs/backend-requests.md 13번), 그때만 서버가 주는 가장 긴 목록을 받아 찾는다.
  const widerQuery = useQuery({
    queryKey: newsLabelingQueryKeys.widerSnapshots,
    queryFn: newsLabelingApi.widerSnapshots,
    enabled: Boolean(selectedSnapshotId) && dashboardQuery.isSuccess && reviewQueueQuery.isSuccess && !loadedSelection,
  });
  const selectedSnapshot = loadedSelection
    ?? widerQuery.data?.find((snapshot) => snapshot.snapshot_id === selectedSnapshotId)
    ?? null;

  // 넓은 목록까지 찾아본 뒤에만 못 찾았다고 말한다. 찾는 동안 오류 문구가 잠깐 떴다 사라지지 않게 한다.
  const selectionError = selectedSnapshotId && !selectedSnapshot && widerQuery.isFetched && !widerQuery.isFetching
    ? copy.messages.snapshotMissing
    : null;
  const { error, refreshError } = splitRequestError({
    actionError: ingestMutation.error ?? labelMutation.error,
    actionSucceeded: ingestMutation.isSuccess || labelMutation.isSuccess,
    queryError: dashboardQuery.error ?? reviewQueueQuery.error,
  });

  const ingest = async (url: string) => {
    labelMutation.reset();
    await ingestMutation.mutateAsync(url);
  };
  const saveLabel = async (payload: LabelPayload) => {
    ingestMutation.reset();
    await labelMutation.mutateAsync(payload);
  };

  return {
    dashboard,
    selectedSnapshot,
    loading: dashboardQuery.isPending || reviewQueueQuery.isPending,
    pendingAction: ingestMutation.isPending
      ? "ingest"
      : labelMutation.isPending
        ? "label"
        : null,
    error,
    // 재조회 실패는 action 실패와 별개로 알린다.
    refreshError,
    selectionError,
    message: ingestMutation.isSuccess
      ? copy.messages.ingested
      : labelMutation.isSuccess
        ? copy.messages.labelsSaved
        : null,
    ingest,
    saveLabel,
    refresh,
  };
};

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useScreenCopy } from "@/hooks/useScreenCopy";

import { newsLabelingCopy } from "../i18n/newsLabeling.copy";
import { newsLabelingApi } from "../api/newsLabeling.api";
import { newsLabelingQueryKeys } from "../api/newsLabeling.queryKeys";
import { splitRequestError } from "@/lib/requestState";

import { useActionRefresh } from "./useActionRefresh";

export const useTrainingData = () => {
  const copy = useScreenCopy(newsLabelingCopy);
  const queryClient = useQueryClient();
  const { refresh, refreshInBackground } = useActionRefresh();
  const trainingStatusQuery = useQuery({
    queryKey: newsLabelingQueryKeys.trainingStatus,
    queryFn: newsLabelingApi.trainingStatus,
  });
  const disagreementQuery = useQuery({
    queryKey: newsLabelingQueryKeys.disagreement,
    queryFn: newsLabelingApi.disagreement,
  });

  // Export와 Training 응답에는 갱신된 training status가 들어 있다. 재조회를 기다리지
  // 않고 먼저 캐시에 넣어, 재조회가 실패해도 화면이 방금 끝난 작업을 반영하게 한다.
  const applyTrainingStatus = ({ training_status }: { training_status: unknown }) => {
    queryClient.setQueryData(newsLabelingQueryKeys.trainingStatus, training_status);
    refreshInBackground();
  };

  const exportMutation = useMutation({
    mutationFn: newsLabelingApi.exportDataset,
    onSuccess: applyTrainingStatus,
  });
  const trainMutation = useMutation({
    mutationFn: newsLabelingApi.trainBaseline,
    onSuccess: applyTrainingStatus,
  });

  const { error, refreshError } = splitRequestError({
    actionError: exportMutation.error ?? trainMutation.error,
    actionSucceeded: exportMutation.isSuccess || trainMutation.isSuccess,
    queryError: trainingStatusQuery.error ?? disagreementQuery.error,
  });

  const exportDataset = async (includeReviewRequired: boolean) => {
    trainMutation.reset();
    await exportMutation.mutateAsync(includeReviewRequired);
  };
  const trainBaseline = async (includeReviewRequired: boolean) => {
    exportMutation.reset();
    await trainMutation.mutateAsync(includeReviewRequired);
  };

  return {
    trainingStatus: trainingStatusQuery.data ?? null,
    disagreement: disagreementQuery.data ?? null,
    loading: trainingStatusQuery.isPending || disagreementQuery.isPending,
    pendingAction: exportMutation.isPending
      ? "export"
      : trainMutation.isPending
        ? "train"
        : null,
    error,
    // 재조회 실패는 action 실패와 별개로 알린다.
    refreshError,
    message: exportMutation.isSuccess
      ? copy.messages.exported
      : trainMutation.isSuccess
        ? copy.messages.trained
        : null,
    exportDataset,
    trainBaseline,
    refresh,
  };
};

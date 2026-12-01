import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useScreenCopy } from "@/hooks/useScreenCopy";

import { newsLabelingCopy } from "../i18n/newsLabeling.copy";
import { newsLabelingApi } from "../api/newsLabeling.api";
import { newsLabelingQueryKeys } from "../api/newsLabeling.queryKeys";
import type { Rater, RaterPayload } from "../model/newsLabeling.types";
import { splitRequestError } from "@/lib/requestState";

import { useActionRefresh } from "./useActionRefresh";

type RatersResponse = { count: number; raters: Rater[] };

export const useManagementData = () => {
  const copy = useScreenCopy(newsLabelingCopy);
  const queryClient = useQueryClient();
  const { refresh, refreshInBackground } = useActionRefresh();
  const ratersQuery = useQuery({
    queryKey: newsLabelingQueryKeys.raters,
    queryFn: newsLabelingApi.raters,
  });
  const auditQuery = useQuery({
    queryKey: newsLabelingQueryKeys.audit,
    queryFn: newsLabelingApi.audit,
  });

  const saveRaterMutation = useMutation({
    mutationFn: newsLabelingApi.saveRater,
    // 저장 응답에 갱신된 rater가 들어 있으므로 재조회를 기다리지 않고 목록에 반영한다.
    onSuccess: ({ rater }) => {
      queryClient.setQueryData<RatersResponse>(newsLabelingQueryKeys.raters, (previous) => {
        if (!previous) return previous;

        const exists = previous.raters.some((item) => item.rater_id === rater.rater_id);
        const raters = exists
          ? previous.raters.map((item) => item.rater_id === rater.rater_id ? rater : item)
          : [...previous.raters, rater];

        return { ...previous, count: raters.length, raters };
      });
      refreshInBackground();
    },
  });
  const { error, refreshError } = splitRequestError({
    actionError: saveRaterMutation.error,
    actionSucceeded: saveRaterMutation.isSuccess,
    queryError: ratersQuery.error ?? auditQuery.error,
  });

  const saveRater = async (payload: RaterPayload) => {
    await saveRaterMutation.mutateAsync(payload);
  };

  return {
    raters: ratersQuery.data?.raters ?? [],
    auditEvents: auditQuery.data?.events ?? [],
    loading: ratersQuery.isPending || auditQuery.isPending,
    savingRater: saveRaterMutation.isPending,
    error,
    // 재조회 실패는 저장 실패와 별개로 알린다.
    refreshError,
    message: saveRaterMutation.isSuccess ? copy.messages.raterSaved : null,
    saveRater,
    refresh,
  };
};

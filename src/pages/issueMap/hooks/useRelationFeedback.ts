import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useScreenCopy } from "@/hooks/useScreenCopy";
import { toErrorMessage } from "@/lib/errors";
import { ApiError } from "@/lib/http";

import { issueMapApi } from "../api/issueMap.api";
import { issueMapQueryKeys } from "../api/issueMap.queryKeys";
import { issueMapCopy } from "../i18n/issueMap.copy";
import type { RelationFeedbackList, RelationFeedbackPayload } from "../model/relationFeedback.types";

/** initialIssue: 처음부터 골라 둘 이슈. 지도 그림에서 "이 이슈로 연결 확인하기"를 누르면 넘어온다. */
export const useRelationFeedback = (initialIssue: string | null = null) => {
  const queryClient = useQueryClient();
  const copy = useScreenCopy(issueMapCopy);
  const [issueKey, setIssueKey] = useState<string | null>(initialIssue);

  const listQuery = useQuery({
    queryKey: issueMapQueryKeys.relationFeedback(issueKey ?? ""),
    queryFn: () => issueMapApi.relationFeedback(issueKey ?? ""),
    enabled: issueKey !== null,
    // 서버가 no-store로 보낸다. 같은 로그인으로 다른 곳에서 남긴 답이 있을 수 있어 고를 때마다 새로 받는다.
    staleTime: 0,
  });

  const saveMutation = useMutation({
    mutationFn: ({ payload, csrfToken }: { payload: RelationFeedbackPayload; csrfToken: string }) => {
      // 토큰 없이는 서버가 받지 않는다. 버튼은 잠가 두지만, 그 틈에 눌려도 아무 일 없이 사라지지 않게 까닭을 알린다.
      if (!csrfToken) return Promise.reject(new Error(copy.feedback.savingOff));
      return issueMapApi.saveRelationFeedback(payload, csrfToken);
    },
    // 저장 응답에 이 이슈의 답 목록이 새로 실려 온다. 다시 요청하지 않고 그대로 넣어서,
    // 재조회가 실패해도 저장이 실패한 것처럼 보이지 않게 한다.
    onSuccess: (saved, { payload }) => {
      queryClient.setQueryData<RelationFeedbackList>(
        issueMapQueryKeys.relationFeedback(payload.source),
        (current) => (current ? { ...current, feedback: saved.feedback } : current),
      );
    },
    // 세션이 바뀌면 토큰이 맞지 않아 403이 온다. 새 토큰을 받아 두면 다시 눌렀을 때 저장된다.
    onError: (error, { payload }) => {
      if (error instanceof ApiError && error.status === 403) {
        void queryClient.invalidateQueries({ queryKey: issueMapQueryKeys.relationFeedback(payload.source) });
      }
    },
  });

  const { error } = saveMutation;
  const saveError = error
    ? (error instanceof ApiError && error.status === 403 ? copy.feedback.sessionChanged : toErrorMessage(error))
    : null;

  return {
    issueKey,
    choose: (key: string | null) => {
      saveMutation.reset();
      setIssueKey(key);
    },
    opinions: listQuery.data?.feedback ?? [],
    loadingOpinions: issueKey !== null && listQuery.isPending,
    opinionsError: listQuery.error ? toErrorMessage(listQuery.error) : null,
    retryOpinions: () => {
      void listQuery.refetch();
    },
    // 토큰은 답 목록과 함께 온다. 목록을 받기 전이나, 403 뒤 새 토큰을 받는 중에는 저장하지 않는다.
    canSave: Boolean(listQuery.data?.csrf_token) && !listQuery.isFetching,
    save: async (payload: RelationFeedbackPayload) => {
      await saveMutation.mutateAsync({ payload, csrfToken: listQuery.data?.csrf_token ?? "" });
    },
    saving: saveMutation.isPending,
    lastPayload: saveMutation.variables?.payload ?? null,
    saved: saveMutation.data ?? null,
    saveError,
    resetSaveState: () => saveMutation.reset(),
  };
};

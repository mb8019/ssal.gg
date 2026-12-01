import { toErrorMessage } from "@/lib/errors";

/**
 * 조회 오류를 action 실패와 재조회 실패로 나눈다.
 *
 * invalidateQueries는 재조회가 실패해도 reject하지 않으므로, 재조회 실패는 해당
 * query의 error 상태로만 드러난다. action이 이미 성공한 뒤에 생긴 조회 오류는
 * 작업 실패가 아니라 화면 갱신 실패이므로 따로 표시한다.
 *
 * 이걸 구분하지 않으면 사용자가 성공한 작업을 실패로 보고 다시 실행한다.
 * 학습이나 평가처럼 무겁거나 기록을 남기는 작업에서는 그 대가가 크다.
 */
export const splitRequestError = ({
  actionError,
  actionSucceeded,
  queryError,
}: {
  actionError: unknown;
  actionSucceeded: boolean;
  queryError: unknown;
}) => {
  if (actionError) {
    return { error: toErrorMessage(actionError), refreshError: null };
  }

  if (queryError && actionSucceeded) {
    return { error: null, refreshError: toErrorMessage(queryError) };
  }

  return { error: queryError ? toErrorMessage(queryError) : null, refreshError: null };
};

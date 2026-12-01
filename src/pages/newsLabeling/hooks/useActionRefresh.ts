import { useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { newsLabelingQueryKeys } from "../api/newsLabeling.queryKeys";

/**
 * action 성공과 이후 재조회를 분리한다.
 *
 * mutation의 onSuccess에서 재조회를 await하면, 서버 작업은 성공했는데 재조회만
 * 실패한 경우에도 action 전체가 실패한 것처럼 표시된다. 사용자는 Export나 Training
 * 같은 무거운 작업을 다시 실행하게 된다.
 *
 * refreshInBackground는 await하지 않으므로 mutation 상태는 재조회 결과와 무관하다.
 */
export const useActionRefresh = () => {
  const queryClient = useQueryClient();

  const refresh = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: newsLabelingQueryKeys.all });
  }, [queryClient]);

  const refreshInBackground = useCallback(() => {
    void refresh();
  }, [refresh]);

  return { refresh, refreshInBackground };
};

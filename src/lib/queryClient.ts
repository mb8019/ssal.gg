import { QueryClient } from "@tanstack/react-query";

import { isSignInRefused } from "./http";

/**
 * 실패한 요청은 한 번 더 묻는다. 로그인하라는 답(401)만은 다시 묻지 않는다.
 * 다시 물어도 같은 답이고, 로그인 창을 닫은 사람에게 브라우저가 그 창을 곧바로 또 띄우게 된다.
 */
export const retryOnce = (failureCount: number, error: unknown) => failureCount < 1 && !isSignInRefused(error);

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      retry: retryOnce,
    },
  },
});

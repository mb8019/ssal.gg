import type { ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";

import type { PrefetchRequest } from "@/lib/prefetchRequest";

/**
 * 화면 코드를 받는 동안 그 화면의 첫 자료도 같이 받기 시작한다.
 *
 * 화면은 필요할 때 받아 오고(App.tsx의 lazy), 자료 요청은 화면이 그려진 뒤에야 나간다. 재 보니 그 사이가 0.3초쯤
 * 비었다. React가 기다리던 화면을 드러낼 때 깜빡임을 줄이려고 잠깐 모아서 드러내기 때문이다. 홈에서는 순위 요청이
 * 0.39초에야 나갔다. 이 감싸개는 화면 코드보다 먼저 그려져 그 자리에서 요청을 띄운다. 화면의 훅은 같은 요청을
 * 기다렸다가 받은 것을 쓰므로 두 번 받지 않는다.
 *
 * 이미 받아 둔 것(또는 받는 중인 것)이 있으면 아무것도 하지 않는다. 오래된 자료를 다시 받을지는 화면의 훅이 정한다.
 * TanStack Query의 usePrefetchQuery와 같은 규칙인데, 한 화면에 요청이 여럿이라 배열로 받는다.
 */
export const PrefetchData = ({ requests, children }: { requests: readonly PrefetchRequest[]; children: ReactNode }) => {
  const client = useQueryClient();
  for (const request of requests) {
    if (!client.getQueryState(request.queryKey)) void request.start(client);
  }
  return children;
};

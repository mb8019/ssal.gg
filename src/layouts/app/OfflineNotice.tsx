import { useSyncExternalStore } from "react";
import { onlineManager } from "@tanstack/react-query";
import { WifiOff } from "lucide-react";

import { useLanguage } from "@/hooks/useLanguage";

const subscribe = (onChange: () => void) => onlineManager.subscribe(onChange);
const isOnline = () => onlineManager.isOnline();

/**
 * 인터넷이 끊겼다고 브라우저가 알렸을 때, 머리글 아래에 한 줄로 알린다.
 *
 * 끊긴 동안에는 요청을 보내지 않고 기다렸다가, 다시 이어지면 저절로 이어서 받는다(TanStack Query의 기본 동작).
 * 그 동안 화면에는 "불러오는 중…"만 떠 있어서, 서버가 느린 것인지 내 인터넷이 끊긴 것인지 알 수 없었다
 * (끊긴 채로 화면 다섯 개를 열어 보니 요청은 하나도 나가지 않고 모두 불러오는 중이었다).
 */
export const OfflineNotice = () => {
  const { copy } = useLanguage();
  const online = useSyncExternalStore(subscribe, isOnline, () => true);

  if (online) return null;

  return (
    <p role="status" className="flex items-center gap-2 border-b border-warning/30 bg-warning/10 px-4 py-2 text-sm sm:px-6">
      <WifiOff aria-hidden="true" className="size-4 shrink-0 text-warning" />
      {copy.app.offline}
    </p>
  );
};

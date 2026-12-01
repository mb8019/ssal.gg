import { useEffect, useState } from "react";

/**
 * 어떤 일을 시작한 뒤 몇 초가 지났는지. 기다리는 동안만 1초마다 다시 센다(startedAt이 null이면 세지 않는다).
 * 오래 걸리는 요청에서 "멈춘 것이 아니라 기다리는 중"임을 보이는 데 쓴다.
 */
export const useElapsedSeconds = (startedAt: number | null) => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (startedAt === null) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [startedAt]);
  return startedAt === null ? 0 : Math.max(0, Math.floor((now - startedAt) / 1000));
};

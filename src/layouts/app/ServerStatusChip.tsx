import { Link } from "react-router-dom";

import { buttonVariants } from "@/components/ui/button";
import { useLanguage } from "@/hooks/useLanguage";
import { cn } from "@/lib/utils";
import { useSystemStatus } from "@pages/dashboard/hooks/useSystemStatus";
import { summarizeSystemStatus } from "@pages/dashboard/model/systemStatus";

type ChipState = "checking" | "unavailable" | "normal" | "attention";

// 점 색만으로 상태를 말하지 않는다. 좁은 화면에서 글자가 숨어도 링크 이름에 상태가 들어 있다.
const DOT: Record<ChipState, string> = {
  checking: "bg-muted-foreground/40",
  unavailable: "bg-muted-foreground/40",
  normal: "bg-success",
  attention: "bg-warning",
};

/**
 * 헤더에서 서버가 지금 도는지 알려 주고, 누르면 대시보드의 서버 상태 카드로 간다.
 *
 * 대시보드 카드와 같은 훅(같은 queryKey)을 쓰므로 두 곳이 같은 응답을 나눠 본다. 1분 타이머는 응답이
 * 올 때마다 양쪽 모두 다시 맞춰지고(TanStack Query의 onQueryUpdate), 겹친 요청은 하나로 합쳐지므로
 * 대시보드를 열어도 요청이 두 배가 되지 않는다. 받지 못해도 칩만 "읽지 못함"이 되고 화면은 그대로다.
 */
export const ServerStatusChip = () => {
  const { copy } = useLanguage();
  const words = copy.serverStatus;
  const { health, database, error } = useSystemStatus();

  // 한 번 받은 뒤 다시 받기에 실패해도 "읽지 못함"으로 바꾼다. 지난 값을 지금 상태처럼 보여 주지 않는다.
  const state: ChipState = error
    ? "unavailable"
    : !health
      ? "checking"
      : summarizeSystemStatus(health, database).needsAttention ? "attention" : "normal";
  const age = health?.collection_success_age_seconds ?? null;
  const detail = health && !error && age !== null ? words.collected(age) : null;

  // Base UI Button에 링크를 넘기면 <a>에 role="button"이 붙어 보조기기가 버튼으로 읽는다.
  // 다른 화면으로 가는 것이므로 진짜 링크로 두고 모양만 버튼에서 빌린다.
  return (
    <Link
      to="/dashboard"
      aria-label={words.announce(words[state], detail)}
      // 휴대폰에서는 점만 남으므로 옆 여백을 줄여, 화면 제목이 잘리지 않을 자리를 남긴다.
      className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "font-normal max-sm:px-1.5")}
    >
      <span aria-hidden="true" className={cn("size-2 shrink-0 rounded-full", DOT[state])} />
      <span className="hidden sm:inline">{words[state]}</span>
      {detail && <span className="hidden text-muted-foreground md:inline">· {detail}</span>}
    </Link>
  );
};

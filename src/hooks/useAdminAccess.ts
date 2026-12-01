import { useQuery } from "@tanstack/react-query";

import { isSignInRefused } from "@/lib/http";
import { healthQuery } from "@pages/dashboard/api/systemStatus.queries";

/**
 * 관리자 로그인이 확인됐는지.
 * - confirmed: 로그인해야 받는 자료(서버 상태)를 받았다.
 * - refused: 서버가 "로그인하세요"로 답했다(로그인 창을 닫았거나 아이디·비밀번호가 틀렸다).
 * - checking / unknown: 아직 답이 없거나, 서버가 다른 까닭으로 답하지 못했다. 로그인이 안 됐다고 볼 근거는 없다.
 */
export type AdminAccess = "checking" | "confirmed" | "refused" | "unknown";

/** 머리글의 서버 상태 칩과 같은 요청을 나눠 쓴다. 로그인 확인 때문에 서버에 요청이 더 가지 않는다. */
export const useAdminAccess = (): AdminAccess => {
  const query = useQuery(healthQuery);

  if (isSignInRefused(query.error)) return "refused";
  // 한 번 받았으면, 그 뒤에 서버가 잠깐 답하지 못해도 로그인은 된 것이다.
  if (query.data !== undefined) return "confirmed";
  return query.isError ? "unknown" : "checking";
};

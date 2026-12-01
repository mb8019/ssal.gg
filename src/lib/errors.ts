import { activeLanguage } from "@/i18n/activeLanguage";
import { dictionaries } from "@/i18n/dictionary";

import { ApiError, NetworkError, RequestTimeoutError } from "./http";

/**
 * 요청이 실패한 까닭을 사람에게 보여 줄 문장으로 바꾼다.
 *
 * 서버가 직접 적어 보낸 문장("query is required" 같은 것)은 그대로 둔다. 그 밖의 실패는 코드가 만든 영어 문장
 * ("Failed to fetch", "Request failed with status 502")뿐이라, 예전에는 한국어·일본어 화면에도 그 문장이 그대로
 * 나왔다. 서버가 꺼지거나 다시 켜지는 동안 사람들이 보는 문장이 바로 이것이어서, 고른 언어로 풀어 적는다.
 */
export const toErrorMessage = (error: unknown): string => {
  const words = dictionaries[activeLanguage()].requestErrors;

  if (error instanceof NetworkError) return words.network;
  if (error instanceof RequestTimeoutError) return words.timedOut(Math.round(error.timeoutMs / 1000));
  if (error instanceof ApiError) {
    if (error.fromServer) return error.message;
    // 성공이라고 답했는데 읽을 수 없는 것(프록시 안내 페이지나 index.html)이 왔다.
    if (error.status >= 200 && error.status < 300) return words.unreadable;
    if (error.status === 401) return words.needsLogin;
    if (error.status === 404) return words.notFound;
    if (error.status === 429) return words.tooMany;
    return error.status >= 500 ? words.server(error.status) : words.failed(error.status);
  }

  return error instanceof Error && error.message ? error.message : words.unknown;
};

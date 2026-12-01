import { audienceOf } from "@/config/audience";

/**
 * 모든 화면이 쓰는 JSON API 요청.
 *
 * 화면마다 같은 요청 코드를 복사해 두었더니, 성공 응답인데 JSON이 아닐 때 빈 객체를 데이터로 넘기는 실수가
 * 여덟 곳에 똑같이 퍼져 있었다. 프록시 안내 페이지나 index.html이 200으로 오면 화면이 없는 필드를 읽다가
 * 통째로 멈췄다. 이제 그런 응답은 오류로 올려서 각 화면이 자기 자리에서 오류를 보여 준다.
 */

/** 상태 코드를 함께 담는 요청 오류. 관계 의견 저장처럼 403(세션 토큰 불일치)을 따로 다루는 곳이 있다. */
export class ApiError extends Error {
  status: number;
  /**
   * 서버가 직접 적어 보낸 문장인지. 아니면 message는 여기서 만든 영어 문장("Request failed with status 502")이라,
   * 사람에게는 고른 언어의 문장으로 풀어서 보여 준다(lib/errors.ts).
   */
  fromServer: boolean;

  constructor(message: string, status: number, fromServer = false) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.fromServer = fromServer;
  }
}

/**
 * 서버가 "로그인하세요"(401)로 답한 것인지. 관리자용 주소는 서버가 로그인으로 막는다(config/audience.ts).
 * 이 답은 다시 물어도 같고, 물을 때마다 브라우저가 로그인 창을 다시 띄운다.
 */
export const isSignInRefused = (error: unknown): boolean => error instanceof ApiError && error.status === 401;

/**
 * 서버에 닿지 못했다. 인터넷이 끊겼거나 서버가 꺼져 있을 때다.
 *
 * 브라우저는 이것을 TypeError로, 그것도 브라우저마다 다른 영어 문장("Failed to fetch", "Load failed")으로 알린다.
 * 받은 자료를 다듬다 난 TypeError(코드의 잘못)와 섞이지 않게 여기서 이름을 붙인다. message에는 브라우저의 문장을 둔다.
 */
export class NetworkError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "NetworkError";
  }
}

/**
 * 정해 둔 시간 안에 서버가 답하지 않아 기다리기를 멈췄다. 요청은 이미 서버에 닿았으므로, 서버는 그 뒤에 일을
 * 끝낼 수도 있다. 화면은 "실패"가 아니라 "됐는지 모른다"로 알려야 한다.
 *
 * 트렌드 라벨 저장이 수집 중(한 번에 3분쯤 걸리는 단계가 있다)에는 수집이 끝날 때까지 기다렸는데, 시간 제한이 없어
 * 단추가 몇 분이고 "저장 중…"에 멈춰 있었다.
 */
export class RequestTimeoutError extends Error {
  timeoutMs: number;

  constructor(timeoutMs: number) {
    super(`The server did not answer within ${Math.round(timeoutMs / 1000)} seconds`);
    this.name = "RequestTimeoutError";
    this.timeoutMs = timeoutMs;
  }
}

/** 요청마다 고르는 것. timeoutMs를 주면 그 시간이 지나 기다리기를 멈추고 RequestTimeoutError를 던진다. */
export type RequestOptions = { timeoutMs?: number };

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;

const readBody = async (response: Response): Promise<unknown> => {
  try {
    return await response.json();
  } catch {
    return undefined;
  }
};

const receive = async <T>(response: Response): Promise<T> => {
  const body = await readBody(response);

  if (!response.ok) {
    const said = isObject(body) && typeof body.error === "string" && body.error ? body.error : null;
    throw new ApiError(said ?? `Request failed with status ${response.status}`, response.status, said !== null);
  }

  // 서버의 JSON API는 늘 객체를 보낸다. 읽을 수 없거나 객체가 아니면 받은 척하지 않는다.
  if (!isObject(body)) {
    throw new ApiError(`The server did not send JSON data (status ${response.status})`, response.status);
  }

  return body as T;
};

/**
 * 유저 앱의 요청에는 브라우저가 기억한 로그인을 싣지 않는다(credentials: "omit").
 *
 * 서버는 유저 화면이 쓰는 주소만 로그인 없이 연다(config/audience.ts의 PUBLIC_API). 아직 열지 않은 주소에 보통처럼 물으면
 * 서버가 "로그인하세요"(401)로 답하고, 브라우저가 유저 앞에 로그인 창을 띄운다. 유저는 아이디가 없으니 그 창은 막다른 길이다
 * (2026-10-14, 서버가 유저 쪽을 열었는데 뉴스 평가의 지난 평가와 검색은 아직 잠겨 있었다). 로그인을 싣지 않으면 브라우저는 창을
 * 띄우지 않고 401을 그대로 돌려주고, 화면은 그 기능이 아직 열리지 않았다고 적는다(lib/errors.ts).
 *
 * 관리자 앱은 브라우저가 기억한 로그인(관리자 로그인 화면이 맡긴 것)으로 서버를 지나야 하므로 그대로 싣는다.
 */
const credentials = (): RequestCredentials => (audienceOf(window.location.pathname) === "admin" ? "same-origin" : "omit");

const reach = async (path: string, init?: RequestInit): Promise<Response> => {
  try {
    return await fetch(path, { credentials: credentials(), ...init });
  } catch (error) {
    // 기다리기를 멈췄을 때도 여기로 온다. 그때는 send가 시간 초과로 바꿔 올린다.
    throw new NetworkError(error instanceof Error ? error.message : String(error));
  }
};

const send = async <T>(path: string, init?: RequestInit, { timeoutMs }: RequestOptions = {}): Promise<T> => {
  if (!timeoutMs) return receive<T>(await reach(path, init));

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await receive<T>(await reach(path, { ...init, signal: controller.signal }));
  } catch (error) {
    if (controller.signal.aborted) throw new RequestTimeoutError(timeoutMs);
    throw error;
  } finally {
    clearTimeout(timer);
  }
};

export const getJson = <T>(path: string, options?: RequestOptions) => send<T>(path, undefined, options);

export const postJson = <T>(path: string, payload: unknown, headers?: Record<string, string>, options?: RequestOptions) => send<T>(path, {
  method: "POST",
  headers: { "Content-Type": "application/json", ...headers },
  body: JSON.stringify(payload),
}, options);

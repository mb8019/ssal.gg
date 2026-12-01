/**
 * 관리자 로그인 화면이 적어 넣은 아이디·비밀번호를 서버에 확인한다.
 *
 * 서버의 자물쇠는 브라우저 기본 로그인(Basic)이다. 그 자물쇠로 잠긴 주소 하나(서버 상태)에 적어 넣은 값만 실어
 * 물어서, 서버가 받아 주면 맞는 것이고 401이면 틀린 것이다.
 *
 * - 브라우저가 기억하고 있는 로그인은 쓰지 않는다(credentials: "omit"). 쓰면 틀린 비밀번호를 적어도 브라우저가
 *   기억해 둔 맞는 값으로 통과해 버린다. 같은 까닭으로, 틀렸을 때 브라우저의 로그인 창이 뜨지도 않는다.
 * - 비밀번호는 이 요청에 한 번 쓰고 어디에도 남기지 않는다.
 */
export type SignInOutcome = "ok" | "wrong" | "unreachable";

/** 로그인해야 받는 주소. 관리자 앱이 로그인이 풀렸는지 볼 때도 같은 주소를 쓴다(hooks/useAdminAccess.ts). */
export const SIGN_IN_CHECK_PATH = "/api/health";

/** 확인을 기다리는 가장 긴 시간. */
export const SIGN_IN_WAIT_MS = 20_000;

// 한글 같은 글자도 그대로 보낼 수 있게 UTF-8로 바꾼 뒤 base64로 적는다(btoa는 그런 글자를 받지 못한다).
const basic = (name: string, password: string) => {
  let binary = "";
  for (const byte of new TextEncoder().encode(`${name}:${password}`)) binary += String.fromCharCode(byte);
  return `Basic ${btoa(binary)}`;
};

const isJsonObject = async (response: Response): Promise<boolean> => {
  try {
    const body: unknown = await response.json();
    return typeof body === "object" && body !== null;
  } catch {
    return false;
  }
};

export const checkAdminSignIn = async (name: string, password: string): Promise<SignInOutcome> => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), SIGN_IN_WAIT_MS);

  try {
    const response = await fetch(SIGN_IN_CHECK_PATH, {
      credentials: "omit",
      cache: "no-store",
      headers: { Authorization: basic(name, password) },
      signal: controller.signal,
    });
    if (response.status === 401 || response.status === 403) return "wrong";
    // 서버 상태가 아니라 안내 페이지 같은 것이 200으로 오면 무엇이든 통과한 것처럼 보인다. 확인하지 못한 것으로 둔다.
    return response.ok && await isJsonObject(response) ? "ok" : "unreachable";
  } catch {
    return "unreachable";
  } finally {
    clearTimeout(timer);
  }
};

/** 브라우저에 기억시키기를 기다리는 가장 긴 시간. 안 돼도 로그인은 된 것이라 오래 붙들지 않는다. */
const REMEMBER_WAIT_MS = 8_000;

/**
 * 확인된 아이디·비밀번호를 브라우저가 스스로 기억하게 한다(브라우저의 로그인 창에 적은 것과 같게).
 *
 * 관리자 화면의 요청들은 브라우저가 붙여 주는 로그인으로 서버를 지난다. 사이트 입구에서 이미 로그인한 브라우저라면
 * 할 일이 없지만, 서버가 유저 화면을 로그인 없이 열고 나면 이 브라우저는 아직 아무것도 기억하지 않는다. 그대로 두면
 * 방금 로그인했는데도 첫 요청에서 브라우저의 로그인 창이 한 번 더 뜬다. 비밀번호를 이 코드가 들고 다니지 않으려고
 * 브라우저에 맡긴다. 브라우저가 맡아 주지 않으면 그 창이 한 번 뜰 뿐이다.
 */
export const rememberInBrowser = (name: string, password: string) => new Promise<void>((resolve) => {
  try {
    const request = new XMLHttpRequest();
    request.open("GET", SIGN_IN_CHECK_PATH, true, name, password);
    request.timeout = REMEMBER_WAIT_MS;
    request.onloadend = () => resolve();
    request.send();
  } catch {
    resolve();
  }
});

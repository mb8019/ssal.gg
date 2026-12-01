import { BUILD_ID } from "@/config/build";

/**
 * 이 브라우저에서 관리자 로그인을 확인했다는 표시. 어느 빌드에서 확인했는지를 적는다.
 *
 * 관리자 앱은 열릴 때 이 표시가 지금 빌드의 것인지 본다. 아니면 로그인 화면을 띄운다(layouts/app/AdminGate.tsx).
 * 그래서 배포하면(빌드가 바뀌면) 다시 로그인하고, 로그아웃하면 다시 로그인한다.
 *
 * 비밀번호는 어디에도 적지 않는다. 그리고 이 표시는 자물쇠가 아니다. 누가 이 값을 손으로 적어 넣어도 관리자 화면의
 * 틀만 뜨고, 자료와 저장은 서버가 로그인으로 막는다(config/audience.ts).
 */
export const ADMIN_SESSION_KEY = "ssal-admin-session";

export const hasAdminSession = (): boolean => {
  try {
    return window.localStorage.getItem(ADMIN_SESSION_KEY) === BUILD_ID;
  } catch {
    // 저장소를 못 쓰면 표시를 남길 수 없다. 화면을 새로 열 때마다 로그인한다.
    return false;
  }
};

export const startAdminSession = () => {
  try {
    window.localStorage.setItem(ADMIN_SESSION_KEY, BUILD_ID);
  } catch {
    // 적지 못해도 지금 연 화면에서는 로그인된 것으로 둔다(AdminGate가 기억한다).
  }
};

export const endAdminSession = () => {
  try {
    window.localStorage.removeItem(ADMIN_SESSION_KEY);
  } catch {
    // 지우지 못해도 지금 연 화면은 로그인 화면으로 돌아간다.
  }
};

import { useCallback, useMemo, useState, type PropsWithChildren } from "react";

import { AuthContext, type AuthUser } from "./auth.context";

const STORAGE_KEY = "ssal.auth.user";

// 백엔드에 인증 엔드포인트와 사용자 저장소가 아직 없다. 지금은 닉네임만 브라우저에
// 보관해 로그인 상태를 흉내내며, UI 흐름을 먼저 확정하기 위한 자리표시자다.
// 서버가 준비되면 logIn/signUp을 API 호출로 바꾸고 이 저장소를 걷어내면 된다.
// 비밀번호는 어디에도 저장하지 않는다.
const readStoredUser = (): AuthUser | null => {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AuthUser>;
    return parsed.nickname ? { nickname: parsed.nickname } : null;
  } catch {
    return null;
  }
};

const writeStoredUser = (user: AuthUser | null) => {
  try {
    if (user) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
      return;
    }
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // 저장소를 못 쓰는 환경에서도 화면 동작은 유지한다.
  }
};

export const AuthProvider = ({ children }: PropsWithChildren) => {
  const [user, setUser] = useState<AuthUser | null>(readStoredUser);

  const setSignedInUser = useCallback((nickname: string) => {
    const nextUser = { nickname: nickname.trim() };
    setUser(nextUser);
    writeStoredUser(nextUser);
  }, []);

  const logOut = useCallback(() => {
    setUser(null);
    writeStoredUser(null);
  }, []);

  const value = useMemo(
    () => ({ user, logIn: setSignedInUser, signUp: setSignedInUser, logOut }),
    [user, setSignedInUser, logOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

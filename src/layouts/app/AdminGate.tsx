import { useCallback, useEffect, useState, type PropsWithChildren } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { useAdminAccess } from "@/hooks/useAdminAccess";
import { ADMIN_SESSION_KEY, endAdminSession, hasAdminSession, startAdminSession } from "@/lib/adminSession";

import { AdminSignIn } from "./AdminSignIn";

/**
 * 관리자 앱의 문. 이 빌드에서 로그인을 확인한 브라우저에만 관리자 화면을 그린다. 아니면 로그인 화면을 띄운다.
 *
 * 유저는 주소를 치고 들어와 로그인 없이 본다. 관리자는 화면 아래의 "관리자 접속"이나 주소의 /admin으로 여기에 오고,
 * 로그인 화면에 적은 아이디·비밀번호가 서버에서 확인되면 관리자 화면(대시보드부터)이 열린다. 배포하면 다시 로그인한다.
 *
 * 로그인해 있는 동안에도 서버의 답을 본다. 서버가 "로그인하세요"(401)로 답하면(비밀번호가 바뀌었다) 로그인을 끝내고
 * 로그인 화면으로 돌아간다. 서버가 느리거나 아파서 답하지 못하는 것은 로그인이 풀린 것이 아니라 화면을 그대로 둔다.
 *
 * 자물쇠는 서버에 있다(config/audience.ts). 이 문은 관리자에게 로그인할 자리를 주는 것이고, 문을 건너뛰어도
 * 자료와 저장은 서버가 막는다. 로그인 화면이 떠 있는 동안에는 관리자 화면을 그리지 않으므로 서버에 묻지도 않는다.
 */
export const AdminGate = ({ children }: PropsWithChildren) => {
  const queryClient = useQueryClient();
  const [signedIn, setSignedIn] = useState(hasAdminSession);
  const [expired, setExpired] = useState(false);

  const enter = () => {
    // 로그인 전에 받아 둔 답(거절당한 것 포함)은 버린다. 남아 있으면 들어가자마자 그 답을 보고 다시 문을 닫는다.
    queryClient.clear();
    startAdminSession();
    setExpired(false);
    setSignedIn(true);
  };

  const close = useCallback(() => {
    endAdminSession();
    setExpired(true);
    setSignedIn(false);
  }, []);

  // 다른 탭에서 로그아웃하면 이 탭도 로그인 화면으로 돌아간다.
  useEffect(() => {
    const follow = (event: StorageEvent) => {
      if (event.key === ADMIN_SESSION_KEY && !hasAdminSession()) setSignedIn(false);
    };
    window.addEventListener("storage", follow);
    return () => window.removeEventListener("storage", follow);
  }, []);

  if (!signedIn) return <AdminSignIn expired={expired} onSignedIn={enter} />;

  return <WhileSignedIn onRefused={close}>{children}</WhileSignedIn>;
};

const WhileSignedIn = ({ onRefused, children }: PropsWithChildren<{ onRefused: () => void }>) => {
  const refused = useAdminAccess() === "refused";

  useEffect(() => {
    if (refused) onRefused();
  }, [refused, onRefused]);

  return refused ? null : children;
};

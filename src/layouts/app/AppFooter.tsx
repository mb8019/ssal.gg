import { Link } from "react-router-dom";

import { ADMIN_BASE, SUPPORT_PATH, VERIFICATION_PATH } from "@/config/audience";
import { useAudience } from "@/hooks/useAudience";
import { useLanguage } from "@/hooks/useLanguage";
import { endAdminSession } from "@/lib/adminSession";
import { leaveTo } from "@/lib/leave";

const LINK = "inline-flex min-h-9 items-center rounded-sm px-2 underline-offset-4 hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-ring";
const ACTION_LINK = "inline-flex min-h-10 items-center rounded-lg border px-3 font-medium shadow-xs focus-visible:outline-2 focus-visible:outline-ring";

/**
 * 화면 맨 아래. 유저 앱에는 "관리자 접속"을, 관리자 앱에는 "유저 화면 보기"와 "로그아웃"을 둔다.
 *
 * 관리자 접속은 /admin을 새로 여는 링크다. 관리자 앱이 켜지면서 로그인 화면을 띄우고(layouts/app/AdminGate.tsx),
 * 로그인이 확인되면 대시보드부터 열린다(config/navigation.ts의 ADMIN_START). 이 링크가 보인다고 열리는 것은 없다.
 * 관리자 화면의 자료는 서버가 로그인으로 막는다.
 *
 * 로그아웃은 이 브라우저의 "로그인 확인됨" 표시를 지우고 유저 화면으로 나간다. 다음에 관리자 접속을 누르면 다시
 * 로그인한다.
 *
 * 버그 문의는 두 앱 모두에, 검증·자료 관리는 관리자 앱에만 둔다. 검증·자료 관리는 관리자 도구를 모은 화면이라 유저에게
 * 보이면 안 된다(2026-11-09). 예전에는 서버 쪽에서 화면 오른쪽 아래에 떠 있는 단추로 붙였는데, 휴대폰에서 글과 단추를
 * 가렸다(2026-11-06). 여기서는 다른 링크처럼 맨 아래 줄에 있어 아무것도 가리지 않는다. 좁은 화면에서는 줄을 바꾼다.
 */
export const AppFooter = () => {
  const { copy } = useLanguage();
  const admin = useAudience() === "admin";

  const signOut = () => {
    endAdminSession();
    leaveTo("/");
  };

  return (
    <footer data-app-footer="" className="page-wrap flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t px-4 py-2 text-xs text-muted-foreground sm:px-6">
      <div className="min-w-0 leading-relaxed">
        <p>© 2026 @TeamUree · {copy.app.footerOriginalContent}</p>
        <p>{copy.app.footerThirdPartyRights}</p>
      </div>
      <nav aria-label={copy.app.footerNavigation} className="flex flex-wrap items-center gap-2">
        <Link to={SUPPORT_PATH} className={`${ACTION_LINK} bg-background hover:bg-muted hover:text-foreground`}>{copy.app.bugReport}</Link>
        {admin ? (
          <>
            <Link to={VERIFICATION_PATH} className={`${ACTION_LINK} bg-card text-card-foreground hover:opacity-85 dark:bg-foreground dark:text-background`}>{copy.app.legacyTools}</Link>
            <a href="/" className={LINK}>{copy.app.toUserSite}</a>
            <button type="button" onClick={signOut} className={LINK}>{copy.app.adminSignOut}</button>
          </>
        ) : (
          <a href={ADMIN_BASE} className={LINK}>{copy.app.adminEntry}</a>
        )}
      </nav>
    </footer>
  );
};

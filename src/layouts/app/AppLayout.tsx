import { Suspense, useEffect, useRef, type CSSProperties } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { matchPath, Outlet, useLocation, useNavigationType } from "react-router-dom";

import { ErrorState, LoadingState } from "@/components/feedback";
import { ScreenErrorBoundary } from "@/components/feedback/ScreenErrorBoundary";
import { isStaleBuildError } from "@/components/feedback/staleBuild";

import { SUPPORT_PATH, VERIFICATION_PATH } from "@/config/audience";
import { getNavigationTrail, navigationFor } from "@/config/navigation";
import { useAudience } from "@/hooks/useAudience";
import { useLanguage } from "@/hooks/useLanguage";

import { AppFooter } from "./AppFooter";
import { AppHeader } from "./AppHeader";
import { AppSidebar } from "./AppSidebar";
import { OfflineNotice } from "./OfflineNotice";
import { useHashScroll } from "./useHashScroll";
import { useSidebarWidth } from "./useSidebarWidth";

export const AppLayout = () => {
  const location = useLocation();
  const navigationType = useNavigationType();
  const main = useRef<HTMLElement>(null);
  const { copy } = useLanguage();
  const trail = getNavigationTrail(location.pathname, navigationFor(useAudience()));
  const footerTitle = matchPath(SUPPORT_PATH, location.pathname) ? copy.app.bugReport
    : matchPath(VERIFICATION_PATH, location.pathname) ? copy.app.legacyTools : undefined;
  const title = trail ? copy.nav[trail.item.id] : footerTitle ?? "SSAL.GG";
  const isFooterPage = footerTitle !== undefined;
  const sidebar = useSidebarWidth();
  const queryClient = useQueryClient();
  useHashScroll();

  // 푸터에서 넘어오면 새 화면도 맨 아래부터 보일 수 있어 본문 시작으로 옮긴다.
  useEffect(() => {
    if (!isFooterPage || navigationType !== "PUSH") return;
    main.current?.focus({ preventScroll: true });
    if (window.scrollY > 0) window.scrollTo({ top: 0, behavior: "instant" });
  }, [isFooterPage, location.pathname, navigationType]);

  // 화면이 멈추는 까닭은 거의 늘 받아 둔 답이다(서버 응답에 필드 하나가 빠진 것). 화면만 다시 그리면 같은 답으로
  // 또 멈추고, 그 답이 낡을 때까지(지난 기간의 지도는 한 시간) 단추가 아무 일도 하지 않는다. 멈춘 화면이 쓰던 답을
  // 버려서 서버에 다시 묻게 한다. 헤더처럼 지금 그려져 있는 곳의 답은 건드리지 않는다.
  const retryScreen = (reset: () => void) => {
    queryClient.removeQueries({ type: "inactive" });
    reset();
  };

  return (
    <div className="min-h-svh bg-background" style={{ "--sidebar-width": `${sidebar.width}px` } as CSSProperties}>
      <AppSidebar sidebar={sidebar} />
      {/* 내용이 짧은 화면에서도 아랫줄(AppFooter)이 화면 맨 아래에 있도록 세로로 채운다. 불러오는 동안 가운데 떠 있다가
          내용이 오면 밀려 내려가지 않는다. */}
      <div className="flex min-h-svh min-w-0 flex-col lg:pl-(--sidebar-width)">
        <AppHeader
          title={title}
          section={trail?.group ? copy.nav[trail.group.id] : undefined}
          navId={trail?.item.id}
          icon={trail?.item.icon}
        />
        <OfflineNotice />
        <main ref={main} tabIndex={-1} className="page-wrap flex-1 px-3 py-4 outline-none sm:px-6 sm:py-8">
          <div className="flex flex-col gap-4 sm:gap-6">
            {/* 화면이 그리다 멈추면 이 자리에만 오류 카드를 둔다. 다른 화면으로 옮기면 새 화면을 다시 그린다. */}
            <ScreenErrorBoundary
              key={location.pathname}
              fallback={(error, reset) => (
                <ErrorState
                  title={title}
                  message={copy.feedback.screenCrashed}
                  onRetry={isStaleBuildError(error) ? () => window.location.reload() : () => retryScreen(reset)}
                />
              )}
            >
              {/* 화면 코드를 따로 받아 오는 동안 메뉴와 제목은 그대로 두고 이 카드만 바뀐다. */}
              <Suspense fallback={<LoadingState
                title={title}
                description={copy.feedback.loadingScreen}
              />}>
                <Outlet />
              </Suspense>
            </ScreenErrorBoundary>
          </div>
        </main>
        <AppFooter />
      </div>
    </div>
  );
};

import { lazy, useState, type ReactNode } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";

import { PrefetchData } from "@/components/PrefetchData";
import { ADMIN_BASE, SUPPORT_PATH, VERIFICATION_PATH, audienceOf } from "@/config/audience";
import { ADMIN_HOME, ADMIN_START, adminOnlyPaths, userHiddenPaths } from "@/config/navigation";
import { AudienceProvider } from "@/contexts/AudienceProvider";
import { AppLayout } from "@/layouts/app";
import { AdminGate } from "@/layouts/app/AdminGate";
import { prefetchRequest, type PrefetchRequest } from "@/lib/prefetchRequest";
import { issueMapQuery } from "@pages/issueMap/api/issueMap.queries";
import { asksForPeriod } from "@pages/issueMap/model/mapPeriod";
import { issueTimelineQuery } from "@pages/issueTimeline/api/issueTimeline.queries";
import { rankingQuery } from "@pages/liveTrends/api/liveTrends.queries";
import { readTrendDays } from "@pages/liveTrends/model/trendPaths";
import { calibrationQuery, historyQuery } from "@pages/newsEvaluator/api/newsEvaluator.queries";

// 화면 코드는 그 화면을 열 때 받아 온다. 한 덩어리로 묶으면 Dashboard만 볼 사람도
// 모든 화면을 내려받는다. AppLayout이 Suspense로 기다리므로 메뉴는 그대로 남는다.
const HomePage = lazy(() => import("@pages/home/HomePage"));
const DashboardPage = lazy(() => import("@/pages/dashboard/DashboardPage"));
const SearchPage = lazy(() => import("@pages/search/routes/SearchPage"));
const NewsEvaluatorPage = lazy(() => import("@pages/newsEvaluator/routes/NewsEvaluatorPage"));
const LiveTrendsPage = lazy(() => import("@pages/liveTrends/routes/LiveTrendsPage"));
const TrendIssuePage = lazy(() => import("@pages/liveTrends/routes/TrendIssuePage"));
const IssueMapPage = lazy(() => import("@pages/issueMap/routes/IssueMapPage"));
const IssueTimelinePage = lazy(() => import("@pages/issueTimeline/routes/IssueTimelinePage"));
const TrendMonitorPage = lazy(() => import("@pages/trendMonitor/routes/TrendMonitorPage"));
const ProjectHistoryPage = lazy(() => import("@pages/projectHistory/routes/ProjectHistoryPage"));
const SupportPage = lazy(() => import("@pages/support/routes/SupportPage"));
const VerificationPage = lazy(() => import("@pages/verification/routes/VerificationPage"));
// 이름 붙은 export라서 default 자리에 넣어 넘긴다.
const NewsLabelingRoute = lazy(() => import("@pages/newsLabeling/routes/NewsLabelingRoute")
  .then((module) => ({ default: module.NewsLabelingRoute })));
const LabelingPage = lazy(() => import("@pages/newsLabeling/routes/LabelingPage"));
const TrainingPage = lazy(() => import("@pages/newsLabeling/routes/TrainingPage"));
const ManagementPage = lazy(() => import("@pages/newsLabeling/routes/ManagementPage"));
const NotFoundPage = lazy(() => import("@pages/notFound/NotFoundPage"));
const MovedToAdminPage = lazy(() => import("@pages/movedToAdmin/MovedToAdminPage"));

/**
 * 화면 코드를 받는 동안 그 화면의 첫 자료도 같이 받기 시작한다(components/PrefetchData.tsx).
 * 무겁거나 느린 첫 요청만 적는다. 순위는 홈·실시간 트렌드·이슈 화면·트렌드 모니터·검색 옆 목록이 함께 쓴다.
 */
const withData = (page: ReactNode, ...requests: PrefetchRequest[]) => <PrefetchData requests={requests}>{page}</PrefetchData>;
const ranking = prefetchRequest(rankingQuery);
const liveRanking = prefetchRequest(rankingQuery, () => readTrendDays(new URLSearchParams(window.location.search).get("period")) === null);
// 지난 하루·한 주·한 달의 지도를 열 때는 지금의 지도를 쓰지 않는다(그 화면에서 받던 530KB가 헛걸음이었다).
const issueMap = prefetchRequest(issueMapQuery, () => !asksForPeriod(window.location.search));
const issueTimeline = prefetchRequest(issueTimelineQuery, () => !new URLSearchParams(window.location.search).get("issue_key"));
const evaluationHistory = prefetchRequest(historyQuery);
const calibration = prefetchRequest(calibrationQuery);

/**
 * 주소가 /admin으로 시작하면 관리자 앱, 아니면 유저 앱이다(config/audience.ts).
 *
 * 관리자 앱은 지금까지의 화면을 /admin 뒤에 그대로 둔 것이다. 라우터의 basename으로 붙여서, 앱 안의 링크는
 * 하나도 고치지 않아도 /admin 안에 머문다. /admin 자체는 대시보드로 간다(로그인하면 관리자만 보는 화면부터 보인다).
 * 유저 앱의 화면은 관리자 앱에도 빠짐없이 있다. 홈만 주소가 다르다(/admin/home).
 * 유저 앱에는 읽는 화면만 있고, 관리자 화면의 예전 주소는 /admin으로 보낸다.
 * 어느 앱인지는 켜질 때 한 번 정한다. 두 앱 사이는 화면 전환이 아니라 주소를 새로 여는 것으로 오간다(lib/leave.ts).
 */
const App = () => {
  const [audience] = useState(() => audienceOf(window.location.pathname));
  const admin = audience === "admin";

  const screens = (
    <BrowserRouter basename={admin ? ADMIN_BASE : undefined}>
      <Routes>
        <Route element={<AppLayout />}>
          {/* 유저 앱은 홈에서 시작한다. 관리자 앱은 /admin을 열면(서버가 로그인을 묻는 주소) 관리자만 보는 화면에서
              시작하고, 홈은 그 옆의 주소에 그대로 있다. 관리자 앱에는 유저 앱의 화면이 빠짐없이 있다. */}
          {admin ? (
            <>
              <Route path="/" element={<Navigate to={ADMIN_START} replace />} />
              <Route path={ADMIN_HOME} element={withData(<HomePage />, ranking)} />
            </>
          ) : (
            <Route path="/" element={withData(<HomePage />, ranking)} />
          )}
          {/* 유저에게도 여는 화면. 여기 화면이 서버에 묻는 것은 config/audience.ts의 PUBLIC_API 안에 있어야 한다. */}
          <Route path="/search" element={withData(<SearchPage />, ranking)} />
          {/* 보정 현황은 관리자에게만 보여 주므로(로그인이 필요한 요청이다) 유저 앱에서는 미리 받지도 않는다.
              유저 앱에서 숨긴 화면이면(서버가 아직 유저에게 열지 않았다) 이 주소는 아래에서 홈으로 보낸다. */}
          {(admin || !userHiddenPaths().includes("/news-evaluator")) && (
            <Route path="/news-evaluator" element={withData(<NewsEvaluatorPage />, evaluationHistory, ...(admin ? [calibration] : []))} />
          )}
          <Route path="/live-trends" element={withData(<LiveTrendsPage />, liveRanking)} />
          <Route path="/live-trends/:issueId" element={withData(<TrendIssuePage />, ranking)} />
          <Route path="/issue-map" element={withData(<IssueMapPage />, issueMap)} />
          <Route path="/issue-timeline" element={withData(<IssueTimelinePage />, issueTimeline)} />
          <Route path="/project-history" element={<ProjectHistoryPage />} />
          <Route path={SUPPORT_PATH} element={<SupportPage />} />
          {/* 검증·자료 관리는 관리자 도구를 모은 화면이라 관리자 앱에만 둔다(2026-11-09 "관리자 권한인데 일반 유저한테도
              보인다"). 유저 앱의 이 주소는 홈으로 보낸다. 프로젝트 기록은 일부러 모두에게 연다. */}
          {admin
            ? <Route path={VERIFICATION_PATH} element={<VerificationPage />} />
            : <Route path={`${VERIFICATION_PATH}/*`} element={<Navigate to="/" replace />} />}
          {admin ? (
            <>
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/trend-monitor" element={withData(<TrendMonitorPage />, ranking)} />
              <Route path="/news-labeling" element={<NewsLabelingRoute />}>
                <Route index element={<Navigate to="labeling" replace />} />
                <Route path="labeling" element={<LabelingPage />} />
                <Route path="training" element={<TrainingPage />} />
                <Route path="management" element={<ManagementPage />} />
              </Route>
            </>
          ) : (
            <>
              {/* 관리자 화면의 예전 주소(/dashboard, /trend-monitor …)는 같은 화면의 새 주소(/admin/…)로 보낸다. */}
              {adminOnlyPaths().map((path) => <Route key={path} path={`${path}/*`} element={<MovedToAdminPage />} />)}
              {/* 유저 앱에서 숨긴 화면(config/navigation.ts의 userFeatures)의 주소는 홈으로 보낸다. */}
              {userHiddenPaths().map((path) => <Route key={path} path={`${path}/*`} element={<Navigate to="/" replace />} />)}
            </>
          )}
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );

  // 관리자 앱은 로그인이 거절되면 화면 대신 "로그인이 필요해요"를 보여 준다. 유저 앱에는 문이 없다.
  return (
    <AudienceProvider audience={audience}>
      {admin ? <AdminGate>{screens}</AdminGate> : screens}
    </AudienceProvider>
  );
};

export default App;

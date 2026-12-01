import { useEffect, useMemo, useRef, useState } from "react";
import { Navigate, useSearchParams } from "react-router-dom";

import { ErrorState, LoadingState } from "@/components/feedback";
import { useAudience } from "@/hooks/useAudience";
import { useLanguage } from "@/hooks/useLanguage";
import { LOCALES } from "@/hooks/useLocaleFormat";
import { useScreenCopy } from "@/hooks/useScreenCopy";

import { IssueArchive } from "../components/IssueArchive";
import { IssueGraphMap } from "../components/IssueGraphMap";
import { MAP_PERIOD_ID, MapPeriodBar, PeriodFailed, PeriodWaiting } from "../components/MapPeriodBar";
import { MapOverview } from "../components/MapOverview";
import { PastDays } from "../components/PastDays";
import { RelationFeedback } from "../components/RelationFeedback";
import { StorylineList } from "../components/StorylineList";
import { PeriodMapContext } from "../context/periodMap.context";
import { useIssueMap } from "../hooks/useIssueMap";
import { useIssueMapPeriod } from "../hooks/useIssueMapPeriod";
import { lastMapSearch, MAP_STATE_PARAMS, rememberMapSearch, useMapState } from "../hooks/useMapState";
import { usePeriodTitle } from "../hooks/usePeriodTitle";
import { issueMapCopy } from "../i18n/issueMap.copy";
import { LINK_CHECK_ID, storylineAnchor, type LinkCheckRequest, type StorylineFocus } from "../model/anchors";
import { ARCHIVE_SINCE } from "../model/archiveDays";
import { dayValue } from "../model/calendar";
import { coveredTimes } from "../model/coveredTimes";
import { dayPeriod, monthPeriod, PERIOD_PARAMS, periodFromSearch, periodSearch, type MapPeriod } from "../model/mapPeriod";

/** 그 자리로 옮겨 가고 키보드 초점도 옮긴다. 화면 읽기 프로그램도 어디로 왔는지 알 수 있다. */
const reveal = (elementId: string) => {
  const target = document.getElementById(elementId);
  target?.scrollIntoView?.({ block: "start", behavior: "smooth" });
  target?.focus({ preventScroll: true });
};

/**
 * 메뉴나 홈에서 주소 없이 이슈 지도를 열면, 이 탭에서 마지막으로 보던 지도(기간·고른 이슈·펼친 묶음…)로 돌아간다.
 * 2026-11-10 팀 요청: "다른 화면을 다녀와도 같은 지점을 열 수 있게". 화면을 그리기 전에 주소를 바꿔, 지금의 지도를
 * 먼저 받았다가 버리는 일이 없게 한다. 주소에 무엇이든 적혀 있으면(링크를 받은 경우) 그 주소를 그대로 연다.
 */
const IssueMapRoute = () => {
  const [search] = useSearchParams();
  const [restore, setRestore] = useState(() => (search.toString() ? "" : lastMapSearch()));
  // 한 번만 옮긴다. 옮겨서 주소가 차면 잊는다. 잊지 않으면 나중에 전체 그림으로 돌아가 주소가 다시 비었을 때
  // 또 옮겨, 펼쳤던 묶음이 다시 펼쳐진다(2026-11-15 팀 버그 제보: "전체그림으로 눌러도 안넘어가짐").
  if (restore && search.toString()) setRestore("");
  if (restore && !search.toString()) return <Navigate to={{ search: `?${restore}` }} replace />;
  return <IssueMapPage />;
};

const IssueMapPage = () => {
  const { copy, language } = useLanguage();
  const words = useScreenCopy(issueMapCopy);
  // 연결 확인하기(두 이슈가 정말 관련 있는지 답하기)는 답을 서버에 남기는 관리자 기능이다. 유저 앱에는 두지 않는다.
  const admin = useAudience() === "admin";
  const screen = copy.nav["issue-map"];
  // 기록이 있는 날은 보관함이 시작된 날부터 오늘까지다. 자정을 넘겨도 바뀌지 않게 처음 그릴 때 정한다.
  const [today] = useState(() => dayValue(new Date()));
  // 볼 기간. null이면 지금의 지도(실시간), 아니면 보관함에서 꺼낸 지난 하루·한 주·한 달의 지도다.
  // 화면이 따로 기억하지 않고 주소에서 읽는다("?day=2026-10-11"). 그래서 새로고침해도 보던 지도가 그대로이고,
  // 주소를 보내면 같은 날의 지도가 열리며, 브라우저의 뒤로 가기가 앞서 보던 기간으로 돌아간다.
  const [search, setSearch] = useSearchParams();
  // 기간은 기간을 적는 이름만 보고 다시 읽는다. 고른 이슈가 바뀔 때마다 기간이 새 값이 되면 아래가 다시 계산한다.
  const periodKey = PERIOD_PARAMS.map((name) => search.get(name) ?? "").join("|");
  // eslint-disable-next-line react-hooks/exhaustive-deps -- periodKey가 기간을 적는 값을 모두 담는다.
  const period = useMemo(() => periodFromSearch(search, ARCHIVE_SINCE, today), [periodKey, today]);
  const mapState = useMapState();
  const past = useIssueMapPeriod(period);
  // 지금의 지도는 지금을 볼 때만 받는다. 지난 기간을 보는 동안 받던 530KB는 화면 어디에도 쓰이지 않았다.
  const state = useIssueMap({ enabled: period === null });
  const titleOf = usePeriodTitle();
  // 그림에서 누른 것을 아래 카드로 넘긴다. 카드가 새로 그려진 뒤에 옮겨 가야 해서 옮기는 일은 effect에서 한다.
  // 주소에 스토리라인이 적혀 있으면 처음 그릴 때 펼친다. 고른 이슈나 펼친 묶음도 함께 적혀 있으면 지도를 보던 중이었으니
  // 그 자리에 머물고(quiet), 스토리라인만 적혀 있으면(스토리라인 링크를 받은 경우) 그 스토리라인으로 옮겨 간다.
  const [storylineFocus, setStorylineFocus] = useState<StorylineFocus | null>(() => {
    const id = mapState.read("storyline");
    if (!id) return null;
    const quiet = mapState.read("issue") !== null || mapState.read("group") !== null || mapState.read("zoom") !== null;
    return { id, at: Date.now(), quiet };
  });
  const [linkCheck, setLinkCheck] = useState<LinkCheckRequest | null>(null);
  // 달력에서 "그 달 전체 지도 보기"를 누르면 기간을 바꾸고, 맨 아래에서 지도가 있는 위로 올라온다.
  const [periodFocus, setPeriodFocus] = useState<number | null>(null);

  // 스토리라인 목록이 그려진 뒤에 옮겨 간다. 주소로 되살릴 때는 지도를 받기 전이라 옮겨 갈 자리가 아직 없다.
  // 같은 요청으로는 한 번만 옮긴다(지도를 새로 받아도 다시 끌려가지 않는다).
  const storylinesLoaded = period === null ? Boolean(state.map) : Boolean(past.map);
  const revealedAt = useRef<number | null>(null);
  useEffect(() => {
    if (!storylineFocus || storylineFocus.quiet || revealedAt.current === storylineFocus.at) return;
    if (!document.getElementById(storylineAnchor(storylineFocus.id))) return;
    revealedAt.current = storylineFocus.at;
    reveal(storylineAnchor(storylineFocus.id));
  }, [storylineFocus, storylinesLoaded]);

  // 이 탭에서 마지막으로 본 지도의 주소를 기억한다. 메뉴로 다시 오면 그 자리로 돌아간다(IssueMapRoute).
  useEffect(() => {
    rememberMapSearch(search.toString());
  }, [search]);

  const showStoryline = (id: string) => {
    mapState.update({ storyline: id });
    setStorylineFocus({ id, at: Date.now() });
  };
  // 목록에서 스토리라인을 펼치면 주소에 적고, 그것을 접으면 지운다.
  const storylineOpened = (id: string, open: boolean) => {
    if (open) mapState.update({ storyline: id });
    else if (mapState.read("storyline") === id) mapState.update({ storyline: null });
  };

  useEffect(() => {
    if (linkCheck) reveal(LINK_CHECK_ID);
  }, [linkCheck]);

  useEffect(() => {
    if (periodFocus !== null) reveal(MAP_PERIOD_ID);
  }, [periodFocus]);

  // 하루의 지도는 서버의 하루(세계 표준시)가 이 기기의 날짜와 어긋난다. 실제로 담은 때를 요약에 적는다
  // (model/coveredTimes.ts). 한 주·한 달은 아홉 시간 어긋나도 뜻이 달라지지 않아 적지 않는다.
  const covered = period?.kind === "day" && past.map ? coveredTimes(past.map.period, LOCALES[language]) : null;

  const changePeriod = (next: MapPeriod | null) => {
    // 기간을 적는 이름만 바꾸고, 주소의 다른 값은 그대로 둔다.
    setSearch((current) => {
      const params = new URLSearchParams(current);
      PERIOD_PARAMS.forEach((name) => params.delete(name));
      // 다른 기간의 지도에는 그 이슈·묶음·스토리라인이 없을 수 있다. 지도에서 고른 것도 함께 푼다.
      MAP_STATE_PARAMS.forEach((name) => params.delete(name));
      Object.entries(periodSearch(next)).forEach(([name, value]) => params.set(name, value));
      return params;
    });
    setStorylineFocus(null);
  };

  return (
    <>
      {/* 탭 이름에도 기간을 적는다. 방문 기록과 즐겨찾기에서 어느 날의 지도인지 알아볼 수 있다. */}
      <title>{period ? `${screen} · ${titleOf(period)} | SSAL.GG` : `${screen} | SSAL.GG`}</title>
      {/* 기간 고르기는 지도를 불러오지 못했을 때도 둔다. 지난 기간의 지도는 실시간 지도와 다른 길로 받는다. */}
      <MapPeriodBar period={period} onChange={changePeriod} since={ARCHIVE_SINCE} until={today} />

      {period === null ? (
        <>
          {state.loading && <LoadingState title={screen} />}
          {!state.loading && !state.map && <ErrorState title={screen} message={state.error} onRetry={state.refresh} />}
          {state.map && (
            <>
              <MapOverview map={state.map} onRefresh={state.refresh} refreshing={state.refreshing} refreshFailed={Boolean(state.error)} />
              <IssueGraphMap
                nodes={state.map.nodes}
                edges={state.map.edges}
                storylines={state.storylines}
                onShowStoryline={showStoryline}
                onCheckLinks={admin ? (issueKey) => setLinkCheck({ issueKey, at: Date.now() }) : undefined}
              />
              <StorylineList
                storylines={state.storylines}
                nodesByKey={state.nodesByKey}
                edges={state.map.edges}
                focus={storylineFocus}
                onOpenChange={storylineOpened}
              />
              {/* 이슈를 골라 넘어오면 새로 그려서 그 이슈를 골라 둔 채로 시작한다. */}
              {admin && (
                <RelationFeedback
                  key={linkCheck?.at ?? "start"}
                  nodes={state.map.nodes}
                  edges={state.map.edges}
                  nodesByKey={state.nodesByKey}
                  initialIssueKey={linkCheck?.issueKey ?? null}
                />
              )}
            </>
          )}
        </>
      ) : (
        // 지난 기간의 지도. 같은 그림과 목록으로 그리되, 수의 뜻이 다르다는 것을 안쪽까지 알린다(PeriodMapContext).
        // 연결 확인하기는 지금 살아 있는 연결에 답하는 일이라 여기에는 두지 않는다.
        <PeriodMapContext value={period}>
          {past.loading && <PeriodWaiting key={`${period.from}/${period.to}`} period={period} />}
          {!past.loading && past.error && <PeriodFailed timedOut={past.timedOut} message={past.error} onRetry={past.retry} />}
          {past.map && past.map.node_count === 0 && (
            <p className="rounded-xl border border-dashed bg-card p-4 sm:p-5 text-sm text-muted-foreground">
              {words.period.empty(titleOf(period))}
            </p>
          )}
          {past.map && past.map.node_count > 0 && (
            <>
              <MapOverview
                map={past.map}
                periodTitle={titleOf(period)}
                periodRange={covered ? words.period.dayRange(covered) : undefined}
              />
              <IssueGraphMap
                // 기간이 바뀌면 새로 그려, 앞 기간에서 고른 날과 펼친 묶음을 가져오지 않는다.
                key={`${period.from}/${period.to}`}
                // 기간이 넓을수록 이슈가 많아, 묶어서 보기로 연다(팀 요청, 2026-10-14). 위의 단추로 예전 그림도 본다.
                defaultView="zoom"
                nodes={past.map.nodes}
                edges={past.map.edges}
                storylines={past.map.storylines}
                onShowStoryline={showStoryline}
              />
              <StorylineList
                storylines={past.map.storylines}
                nodesByKey={past.nodesByKey}
                edges={past.map.edges}
                focus={storylineFocus}
                onOpenChange={storylineOpened}
              />
            </>
          )}
        </PeriodMapContext>
      )}

      {/* 보관함은 지도와 다른 API를 쓴다. 지도를 불러오지 못해도 지난 이슈는 찾을 수 있어야 한다. */}
      <IssueArchive />
      {/*
        지도는 최근 하루쯤만 담는다. 지난 날은 맨 아래 달력에서 골라 본다(팀 요청으로 맨 아래로 옮겼다). 시간 막대의
        "지난 날 달력" 링크가 여기로 내려온다. 보관함에서 꺼내므로 지도를 불러오지 못해도 쓸 수 있어야 한다.
        달력의 "그날의 지도 보기"와 "그 달 전체 지도 보기"는 위의 기간을 그날·그 달로 바꾸고 지도 쪽으로 올라간다.
      */}
      <PastDays
        onShowMonth={(day) => {
          changePeriod(monthPeriod(day));
          setPeriodFocus(Date.now());
        }}
        onShowDay={(day) => {
          changePeriod(dayPeriod(day));
          setPeriodFocus(Date.now());
        }}
      />
    </>
  );
};

export default IssueMapRoute;

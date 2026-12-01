import type { ScoreHistoryLabels } from "@/components/ScoreHistory";
import type { Language } from "@/i18n/dictionary";
import { englishCount, englishList } from "@/i18n/english";
import { withParticle } from "@/i18n/korean";
import { readableKey, wordForKey } from "@/i18n/serverKeys";

import type { RelationVerdict } from "../model/relationFeedback.types";

export type IssueMapCopy = {
  /**
   * 지도를 볼 기간(지금·주간·월간)과, 지난 기간의 지도를 읽는 법. 지난 기간의 지도는 보관함의 기록으로 그린다
   * (GET /api/issue-map?from=&to=). 받는 데 길게는 2분이 걸리고, 이슈의 순서가 관심도가 아니라 관측된 횟수다.
   */
  period: {
    label: string;
    live: string;
    day: string;
    week: string;
    month: string;
    previous: (kind: "day" | "week" | "month") => string;
    next: (kind: "day" | "week" | "month") => string;
    /** 날짜 칸의 이름. 고르면 그날의 지도로 간다. */
    pickDay: string;
    /** 지금의 지도를 볼 때 기간 고르기 아래에 적는 한 줄. 지난 지도를 볼 수 있다는 것을 알린다. */
    hint: string;
    /** 하루의 이름("2026년 10월 11일 (일)"). 날짜와 요일은 화면이 고른 언어로 적어 넘긴다. */
    dayTitle: (facts: { date: string; weekday: string }) => string;
    /** 한 주의 이름("9월 27일 ~ 10월 3일"). 날짜는 화면이 고른 언어로 적어 넘긴다. */
    weekTitle: (facts: { from: string; to: string }) => string;
    /** 기다리는 동안. 몇 초째인지 적어 멈춘 것이 아님을 보인다. */
    loading: (facts: { kind: "day" | "week" | "month"; title: string; seconds: number }) => string;
    timedOut: (minutes: number) => string;
    failed: (detail: string) => string;
    retry: string;
    empty: (title: string) => string;
    /** 요약 카드의 설명. 실시간 지도의 "…기준입니다" 자리에 온다. */
    description: (title: string) => string;
    /** 이 지도를 어떻게 읽어야 하는지. shown은 받은 이슈 수, total은 그 기간의 이슈 전체다. */
    note: (facts: { shown: number; total: number }) => string;
    /** 달력 아래의 단추. 그 달의 지도를 위에서 연다. */
    showMonth: (month: string) => string;
    /** 달력에서 고른 날의 지도를 위에서 여는 단추. */
    showDay: (day: string) => string;
    /**
     * 하루의 지도가 실제로 담은 때. 서버는 하루를 세계 표준시로 끊어서, 한국에서는 그날 오전 9시부터 다음 날 오전 9시까지다.
     * from과 to는 이 기기의 시각으로 적은 것("10월 11일 오전 9시")이다.
     */
    dayRange: (facts: { from: string; to: string }) => string;
  };
  map: {
    description: (updated: string) => string;
    issues: string;
    links: string;
    storylines: string;
    /**
     * 받아온 것이 이 지도의 일부일 때 요약 숫자 아래에 적는 문장. 서버는 순위가 높은 이슈부터 limit개를 보내고, 연결은
     * 그 이슈끼리의 것, 스토리라인은 그 이슈가 하나라도 든 것만 센다. 수는 화면이 고른 언어로 다듬어 넘긴다("1,600").
     */
    scope: (facts: { issues: string; links: string; storylines: string; shown: string }) => string;
    whatLinksThem: string;
    /** 연결을 원인으로 읽지 말라는 안내를 접어 두는 단추. */
    howToReadTitle: string;
    inferredNote: string;
    refresh: string;
  };
  /** 관계 종류 이름. 서버가 새 종류를 보내면 값을 그대로 읽을 수 있게 돌려준다. */
  picture: {
    title: string;
    description: string;
    label: (facts: { issues: number; links: number }) => string;
    note: string;
    /** 묶음이 몇 개인지. 셋 이상 이어진 것은 그림에, 둘만 이어진 것은 목록에 있다. */
    groups: (count: number, hasPairs: boolean) => string;
    /** 둘만 이어진 짝의 목록 이름. */
    pairs: (count: number) => string;
    /** 색의 뜻. 같은 스토리라인의 점과 선은 같은 색, 선 모양은 연결 종류다. */
    colors: string;
    legend: { storyline: string; actor: string; context: string };
    hint: string;
    isolated: (count: number) => string;
    empty: string;
    viewAllIssues: string;
    /** 전체 그림에서 묶음 하나를 여는 단추의 이름. topics는 묶음 이름(겹쳐 나온 낱말)이다. */
    openGroup: (facts: { topics: string; issues: number }) => string;
    back: string;
    groupFacts: (facts: { issues: number; links: number }) => string;
    storylineLegend: string;
    noStorylineColor: string;
    highlightedStoryline: (title: string) => string;
    /** 이슈를 고르면 그 이슈의 선 위에 둘이 함께 가진 말을 적는다. 그 말이 무엇인지 그림 밑에 한 줄로 알린다. */
    lineWords: string;
    groupLabel: (topics: string) => string;
    pickIssue: string;
    /** 휴대폰에서 그림 아래에 두는 묶음 목록의 이름. 그림이 작아 글자를 읽을 수 없어서다. */
    groupList: string;
    groupIssues: (count: number) => string;
    storylineNavigation: string;
    /** 펼친 묶음의 이슈 목록 이름. 작은 점을 찾지 않고 제목으로 고를 수 있다. */
    issueList: string;
    /** 그림 위의 시간 막대. 지도가 담은 하루를 시간 토막으로 나눠 고른다. */
    time: {
      label: string;
      hint: string;
      /** 날짜별로 나눴을 때의 안내. */
      dayHint: string;
      block: (facts: { time: string; issues: number }) => string;
      showing: (facts: { time: string; issues: number }) => string;
      dayShowing: (facts: { day: string; issues: number }) => string;
      all: string;
      /** 시간대별·날짜별 가운데 무엇으로 나눌지 고르는 단추와 그 묶음의 이름. */
      units: { hour: string; day: string };
      unitLabel: string;
      /** 지도 아래 지난 날짜 달력으로 내려가는 링크. 하루보다 앞선 날은 거기서 해·달을 넘겨 고른다. */
      calendar: string;
    };
    /** 크게 펼친 그림에서 고른 이슈 하나. */
    issue: {
      /** observed가 참이면 score는 관심도가 아니라 그 기간에 관측된 횟수다(지난 기간의 지도). */
      facts: (facts: { score: number; articles: number; links: number; observed: boolean }) => string;
      keywords: string;
      /** 이어진 이슈와 그 까닭. relations는 연결 종류의 이름, words는 둘이 함께 가진 낱말이다. */
      linked: string;
      linkedBy: (relations: string[], words: string[]) => string;
      linkedMore: (count: number) => string;
      selectLinkedIssue: (title: string) => string;
      storylines: string;
      storyline: (facts: { title: string; issues: number }) => string;
      noStoryline: string;
      articles: string;
      articlesLoading: string;
      articlesFailed: string;
      retry: string;
      noArticles: string;
      searchNews: string;
      checkLinks: string;
      viewScoreHistory: string;
      showDetails: string;
      clearSelection: string;
    };
  };
  /** 묶어서 보기(model/zoomMap.ts). 기간이 넓어도 정해 둔 점 수 안에 담고, 원을 누르면 그 안으로 들어간다. */
  zoom: {
    views: { label: string; zoom: string; links: string };
    description: (points: number) => string;
    label: (facts: { points: number }) => string;
    /** 무엇을 몇 개로 정리했는지. 묶음이나 따로 보이는 이슈가 0개일 수 있다. */
    summary: (facts: { issues: number; groups: number; singles: number }) => string;
    focusSummary: (facts: { name: string; issues: number; groups: number; singles: number }) => string;
    /** 버린 연결이 없다는 것을 수로 보인다. inside + between (+ outside) = lines. */
    footnote: (facts: { lines: number; inside: number; between: number; outside: number }) => string;
    /** 원·점·선이 무엇을 뜻하는지 알려 준다. */
    guide: { label: string; group: string; issue: string; line: string };
    /** 점의 종류. 색의 뜻과, 가리켰을 때의 설명에 쓴다. */
    kinds: { subject: string; storyline: string; others: string; rest: string; issue: string };
    colors: string;
    /** 가리키거나 키보드로 고른 것의 설명. */
    hover: {
      group: (facts: { kind: string; name: string; issues: number; inside: number; lines: number }) => string;
      issue: (title: string, lines: number) => string;
      idle: string;
    };
    /** 묶음 원 안에 이름 밑으로 적는 이슈 수. */
    count: (count: number) => string;
    /** 나머지 원 안의 수("+11"). 이름은 그것을 품은 묶음의 원에 적혀 있다. */
    more: (count: string) => string;
    /** 그림에 넣지 않은 것(그 밖의 이슈, 그 밖의 것들) 앞에 적는 말. */
    outside: string;
    trail: string;
    all: string;
    back: string;
    /** 어디에도 묶이지 않은 이슈. day는 이미 이 화면의 말로 적은 날짜다. */
    others: (day: string | null) => string;
    /** 다 펼치지 못한 나머지. name은 원래 묶음의 이름이고, 전체의 나머지면 비어 있다. */
    rest: (name: string) => string;
    facts: (facts: { issues: number; server: number; inside: number }) => string;
    open: (facts: { name: string; issues: number }) => string;
    groups: string;
    issues: string;
    link: (count: number) => string;
    pickIssue: string;
    /** 그릴 이슈가 하나도 없을 때(서버가 키 없는 이슈만 보냈다). */
    empty: string;
  };
  relation: (type: string) => string;
  storylines: {
    title: string;
    description: string;
    empty: string;
    backToMap: string;
    attention: (score: number, observed: boolean) => string;
    scoreHistoryLoading: string;
    scoreHistoryError: string;
    scoreHistoryRetry: string;
    scoreHistoryRefresh: string;
    scoreHistoryRange: string;
    recentScoreHistory: string;
    allScoreHistory: string;
    periodTrends: string;
    scoreHistory: ScoreHistoryLabels;
    /** 스토리라인마다 한 줄로 적는 이슈 수, 연결 수, 기간. */
    summary: (facts: { issues: number; links: number; dates: string }) => string;
    /** 펼쳤을 때 위에 적는 연결 확신도와 묶은 기준. */
    /** 보관된 기록에는 연결 확신도가 없을 때가 있다. 없으면(null) 묶은 기준만 적는다. */
    detailFacts: (facts: { confidence: number | null; basis: string }) => string;
    /** 묶은 기준(서버 값)의 이름. 모르는 기준은 서버 값을 읽을 수 있게만 다듬는다. */
    basis: Readonly<Record<string, string>>;
    more: (count: number) => string;
    members: (facts: { shown: number; total: number; partial: boolean }) => string;
    missing: (count: number) => string;
    memberFacts: (facts: { score: number; articles: number; sources: number; observed: boolean }) => string;
    mapLabel: string;
    mapNote: string;
    /** 그림의 선마다 무엇 때문에 이어졌는지(두 번호, 연결 종류, 함께 가진 낱말). */
    linksTitle: string;
    linkPair: (from: number, to: number) => string;
    linksMore: (count: number) => string;
    /** 여러 선이 함께 가진 말. 줄마다에서는 빼고 한 번만 적는다. */
    commonLinkWords: (words: string[]) => string;
    /** 모든 이슈가 서로 이어졌을 때 선 목록 앞에 적는 말. */
    allLinked: (count: number) => string;
    /** 스토리라인 이름 아래에 적는 대표 이슈(받아온 이슈 가운데 관심도가 가장 높은 것)의 제목. */
    lead: (title: string) => string;
    /** 같은 사건으로 보여 목록의 한 줄(그림의 점 하나)에 함께 묶은 다른 이슈 수. */
    sameEvent: (count: number) => string;
    /** 이슈마다 붙는 기사 링크 앞의 말. */
    memberArticles: string;
    searchNews: string;
  };
  archive: {
    title: string;
    /** 날짜를 골라 그날 기록만 보는 부분. 보관함 검색이 기간을 받지 못해 화면이 찾아 준다. */
    day: {
      title: string;
      description: string;
      /** 달력 위의 넘기기 단추와, 가운데 이름을 눌러 여는 열두 달. */
      previousMonth: string;
      nextMonth: string;
      previousYear: string;
      nextYear: string;
      pickMonth: (month: string) => string;
      monthsOf: (year: string) => string;
      /** 달력 아래 한 줄. since는 보관함이 시작된 날이다. */
      calendarHint: (facts: { since: string }) => string;
      /** 오늘 칸에 마우스를 올리면 나오는 말. 오늘은 고를 수 없다. */
      todayNote: string;
      looking: string;
      /** 고른 날에 기록이 몇 건인지. more는 더 받을 것이 남았는지. */
      found: (facts: { issues: number; more: boolean }) => string;
      hour: (facts: { time: string; issues: number }) => string;
      none: string;
      after: string;
      more: string;
      loadingMore: string;
    };
    description: string;
    searchLabel: string;
    searchPlaceholder: string;
    search: string;
    searching: string;
    kept: (facts: { issues: string; links: string; semantics: string }) => string;
    noMatch: string;
    lastRecorded: (time: string) => string;
    open: string;
    showing: string;
    more: string;
    loadingMore: string;
    loadingDetail: string;
    detailLabel: string;
    seen: (facts: { first: string; last: string; articles: number }) => string;
    linksCapped: (count: number) => string;
    linksRecorded: (count: number) => string;
    scoresNote: (semantics: string) => string;
    noLinks: string;
    linkFacts: (facts: { score: number; lastRecorded: string }) => string;
    openLinked: string;
  };
  feedback: {
    title: string;
    description: string;
    pickIssue: string;
    findIssue: string;
    linkCount: (count: number) => string;
    /** 버튼에 보이는 짧은 말. 보조기기용 이름은 제목까지 붙인 choose/change를 쓴다. */
    chooseLabel: string;
    changeLabel: string;
    choose: (title: string) => string;
    change: (title: string) => string;
    showingOf: (facts: { shown: number; total: number }) => string;
    noIssueMatch: string;
    pickOther: string;
    linkedOnMap: string;
    nothingLinked: string;
    outsideSlice: (count: number) => string;
    orUnlinked: string;
    findOther: string;
    compareWith: (title: string) => string;
    compare: string;
    score: (score: number) => string;
    question: string;
    /** 관계 이름 목록. 언어마다 나열하는 부호가 달라서(일본어는 "、") 문구 쪽에서 잇는다. */
    linkedBy: (types: string[]) => string;
    notLinked: string;
    answerSoFar: (facts: { verdict: string; time: string }) => string;
    verdict: Record<RelationVerdict, string>;
    why: string;
    whyPlaceholder: string;
    save: string;
    saving: string;
    savingOff: string;
    saved: string;
    withdrawn: string;
    serverConfirmed: string;
    /** 세션이 바뀌어 서버가 저장을 거절했을 때. 화면이 새 토큰을 받아 두므로 다시 누르면 된다. */
    sessionChanged: string;
    answersTitle: string;
    answersNote: string;
    loadingAnswers: string;
    tryAgain: string;
    noAnswers: string;
    edit: string;
    editAnswer: (title: string) => string;
    withdraw: string;
    withdrawAnswer: (title: string) => string;
    answerLimit: (limit: number) => string;
  };
};

// SHARED_ACTOR → shared actor. 뜻이 없는 종류는 이렇게 읽을 수 있게만 다듬는다.
const plainRelation = (type: string) => readableKey(type.toLowerCase());

const renderRelation = (type: string, words: Record<string, string>) => wordForKey(words, type, plainRelation);

const enRelations: Record<string, string> = {
  SHARED_ORGANIZATION: "Same organization",
  SHARED_PLACE: "Same place",
  REFERENCE_ENTITY: "Reference link only; not used to group events",
  SHARED_ACTOR: "Same person",
  SHARED_ENTITY: "Same organization",
  SHARED_TOPIC: "Same topic",
  SHARED_CONTEXT: "Same context",
};

// "Same person" → "the same person". 문장 가운데에 넣을 때만 소문자로 바꾸고 관사를 붙인다.
const inSentence = (name: string) => `the ${name.charAt(0).toLowerCase()}${name.slice(1)}`;

const en: IssueMapCopy = {
  period: {
    label: "Period to show",
    live: "Now",
    day: "Day",
    week: "Week",
    month: "Month",
    previous: (kind) => (kind === "day" ? "Previous day" : kind === "week" ? "Previous week" : "Previous month"),
    next: (kind) => (kind === "day" ? "Next day" : kind === "week" ? "Next week" : "Next month"),
    pickDay: "Go to a date",
    hint: "Now is the map of roughly the last day. A past day, week or month is drawn from the archived records each time you pick one.",
    dayTitle: ({ date, weekday }) => `${weekday}, ${date}`,
    weekTitle: ({ from, to }) => `${from} – ${to}`,
    loading: ({ kind, title, seconds }) => (
      `Gathering the map for ${title} from the archive… ${seconds}s. `
      + (kind === "day" ? "A day takes ten to twenty seconds." : kind === "week" ? "A week takes about half a minute." : "A month takes about two minutes.")
    ),
    timedOut: (minutes) => `The server gave no answer for ${englishCount(minutes, "minute")}, so this stopped waiting. It may be busy; try again in a little while.`,
    failed: (detail) => `The map for that period could not be loaded. ${detail}`,
    retry: "Try again",
    empty: (title) => `Nothing was recorded in ${title}.`,
    description: (title) => `The map for ${title}, drawn from archived records.`,
    note: ({ shown, total }) => (
      `These are the ${englishCount(shown, "issue")} seen most often in that period, out of ${total}, with the links inferred at the time. `
      + "An issue that simply stayed around longest comes first, not the one with the most coverage. Dot size is the number of times "
      + "it was observed, not attention, and the links may no longer hold; they are not causes or facts."
    ),
    showMonth: (month) => `Show the map for all of ${month}`,
    showDay: (day) => `Show the map for ${day}`,
    dayRange: ({ from, to }) => `The server cuts its days in universal time, so this map covers ${from} to ${to}.`,
  },
  map: {
    description: (updated) => `Issues grouped by shared context. Updated ${updated}.`,
    issues: "Issues",
    links: "Links",
    storylines: "Storylines",
    scope: ({ issues, links, storylines, shown }) => (
      `This map holds ${englishCount(issues, "issue")}, ${englishCount(links, "link")}, and ${englishCount(storylines, "storyline")}. `
      + `The figures above count only the ${englishCount(shown, "top-ranked issue")}, the links between them, and the storylines they belong to.`
    ),
    whatLinksThem: "What links them",
    howToReadTitle: "How to read the links",
    inferredNote: (
      "Links are inferred from the people, organizations, and context that issues share. They show that two "
      + "issues keep turning up together, not that one caused the other."
    ),
    refresh: "Refresh",
  },
  picture: {
    title: "Issue connections",
    description: "Select a group to see its issues and links.",
    label: ({ issues, links }) => (
      `Diagram of ${englishCount(issues, "issue")} and ${englishCount(links, "link")}`
    ),
    note: (
      "Dots sitting together in one box are issues the map linked to each other. Inside a box the distance "
      + "between dots means nothing. Dot size is attention, line width is link confidence, and a bigger box holds more issues."
    ),
    groups: (count, hasPairs) => (
      `${englishCount(count, "group")} of linked issues.`
      + (hasPairs ? " Three or more linked together are drawn above; two linked only to each other are listed below the picture." : "")
    ),
    pairs: (count) => `Linked in pairs (${count})`,
    colors: "What the colours mean",
    legend: { storyline: "Dots and lines in the same storyline share a colour", actor: "Same person", context: "Same context" },
    hint: "Pick a group to open it up. Each group is named after the words its issues share.",
    isolated: (count) => (
      `${englishCount(count, "issue")} in the loaded map ${String(count) === "1" ? "has" : "have"} no link, so `
      + `${String(count) === "1" ? "it is" : "they are"} left out of the picture.`
    ),
    empty: "The loaded part of the map has no links to draw yet.",
    viewAllIssues: "View all issues on the map",
    openGroup: ({ topics, issues }) => `Open the group about ${topics} (${englishCount(issues, "issue")})`,
    back: "Back to the whole picture",
    groupFacts: ({ issues, links }) => `${englishCount(issues, "issue")} · ${englishCount(links, "link")}`,
    storylineLegend: "Highlight a storyline",
    noStorylineColor: "No storyline",
    highlightedStoryline: (title) => `In the highlighted storyline “${title}”`,
    lineWords: "The word on each line of the picked issue is what the two issues share. The card below says more.",
    groupLabel: (topics) => `Close-up of the group about ${topics}`,
    pickIssue: "Pick an issue to highlight its connections.",
    groupList: "Groups",
    groupIssues: (count) => englishCount(count, "issue"),
    storylineNavigation: "Go to a storyline",
    issueList: "Issues in this group",
    time: {
      label: "When issues first appeared",
      hint: "Each bar is a slice of the day. Pick one to see only the issues that first appeared then.",
      dayHint: "Each bar is a day. Pick one to see only the issues that first appeared that day.",
      block: ({ time, issues }) => `${time}, ${englishCount(issues, "issue")}`,
      showing: ({ time, issues }) => `Showing ${englishCount(issues, "issue")} that first appeared around ${time}.`,
      dayShowing: ({ day, issues }) => `Showing ${englishCount(issues, "issue")} that first appeared on ${day}.`,
      all: "Show the whole map",
      units: { hour: "By hour", day: "By day" },
      unitLabel: "Split the map",
      calendar: "Past days calendar",
    },
    issue: {
      facts: ({ score, articles, links, observed }) => (
        `${observed ? `Observed ${englishCount(score, "time")}` : `Attention ${score}`} · ${englishCount(articles, "article")} · linked to ${englishCount(links, "issue")} here`
      ),
      keywords: "Keywords",
      linked: "Linked issues and why",
      linkedBy: (relations, words) => [
        ...relations,
        ...(words.length ? [`shared words: ${words.join(", ")}`] : []),
      ].join(" · ") || "No connection details available.",
      linkedMore: (count) => `Show ${englishCount(count, "more issue")}`,
      selectLinkedIssue: (title) => `${title} (select on map)`,
      storylines: "Storylines it belongs to",
      storyline: ({ title, issues }) => `${title} (${englishCount(issues, "issue")})`,
      noStoryline: "This issue is not part of any storyline in the loaded map.",
      articles: "Articles",
      articlesLoading: "Looking for articles…",
      articlesFailed: "The articles couldn't be loaded.",
      retry: "Try again",
      noArticles: "No stored original links were found for this issue. Article counts and available links may cover different records.",
      searchNews: "Search the news for it",
      checkLinks: "Check this issue's links",
      viewScoreHistory: "View score history",
      showDetails: "View issue details",
      clearSelection: "Clear selection",
    },
  },
  zoom: {
    views: { label: "View", zoom: "Grouped", links: "Links only" },
    description: () => "Similar issues are gathered into circles, the way a map looks from far away. Pick a circle to open it up.",
    label: ({ points }) => `Grouped map in ${englishCount(points, "point")}`,
    summary: ({ issues, groups, singles }) => (
      groups === 0
        ? `All ${englishCount(issues, "issue")} shown one by one.`
        : `${englishCount(issues, "issue")} shown as ${englishCount(groups, "group")}${singles > 0 ? ` and ${englishCount(singles, "single issue")}` : ""}.`
    ),
    focusSummary: ({ name, issues, groups, singles }) => (
      groups === 0
        ? `The ${englishCount(issues, "issue")} in ${name}, one by one.`
        : `The ${englishCount(issues, "issue")} in ${name}, shown as ${englishCount(groups, "group")}${singles > 0 ? ` and ${englishCount(singles, "single issue")}` : ""}.`
    ),
    footnote: ({ lines, inside, between, outside }) => (
      `No link was dropped (${englishCount(lines, "link")} in all): ${inside} inside groups, ${between} between them`
      + `${outside > 0 ? `, ${outside} leading outside` : ""}.`
    ),
    guide: {
      label: "How to read it",
      group: "A big circle is a group. The bigger it is, the more issues it holds. Pick it to open it up.",
      issue: "A small dot is one issue. Pick it to highlight its links.",
      line: "Point at a circle or a dot to see, as lines, what it is linked to. Thicker means more links.",
    },
    kinds: { subject: "Person, body or topic", storyline: "Storyline", others: "Other issues", rest: "The rest", issue: "Issue" },
    colors: "Colours",
    hover: {
      group: ({ kind, name, issues, inside, lines }) => (
        `${kind} · ${name}: ${englishCount(issues, "issue")}, ${englishCount(inside, "link")} inside, `
        + `${englishCount(lines, "line")} to others. Pick it to open it up.`
      ),
      issue: (title, lines) => `${title} · ${englishCount(lines, "visible link")}`,
      idle: "Point at a circle or a dot to see what it is.",
    },
    count: (count) => englishCount(count, "issue"),
    more: (count) => `+${count}`,
    outside: "Left out of the picture:",
    trail: "Where you are",
    all: "Everything",
    back: "Up one level",
    others: (day) => (day ? `Other issues, ${day}` : "Other issues"),
    rest: (name) => (name ? `More of ${name}` : "Everything else"),
    facts: ({ issues, server, inside }) => (
      `${englishCount(issues, "issue")}${server > issues ? ` (${server} on the server)` : ""} · ${englishCount(inside, "link")} inside`
    ),
    open: ({ name, issues }) => `${name}, ${englishCount(issues, "issue")}. Go inside`,
    groups: "Groups",
    issues: "Issues",
    link: (count) => englishCount(count, "link"),
    pickIssue: "Pick an issue to highlight its connections.",
    empty: "There is no issue to draw here.",
  },
  relation: (type) => renderRelation(type, enRelations),
  storylines: {
    title: "Storylines",
    description: (
      "Issues that keep appearing together, grouped into one storyline and ranked by attention. Storylines that show "
      + "only one event in the loaded part of the map, so no link can be seen, come last."
    ),
    empty: "No storylines have formed in the loaded part of the map yet.",
    backToMap: "Back to the map",
    attention: (score, observed) => (observed ? `Observed ${englishCount(score, "time")}` : `Attention ${score}`),
    scoreHistoryLoading: "Loading attention history…",
    scoreHistoryError: "Could not load attention history.",
    scoreHistoryRetry: "Retry",
    scoreHistoryRefresh: "Refresh observations",
    scoreHistoryRange: "Attention history range",
    recentScoreHistory: "24 hours to last observation",
    allScoreHistory: "All observations",
    periodTrends: "View weekly and monthly trends",
    scoreHistory: {
      title: "Attention over time",
      unavailable: "No past attention scores are available for this storyline.",
      one: "There is one recorded score so far. The timeline appears after another observation is collected.",
      records: "View recorded scores",
    },
    summary: ({ issues, links, dates }) => `${englishCount(issues, "issue")} · ${englishCount(links, "link")} · ${dates}`,
    detailFacts: ({ confidence, basis }) => `${confidence === null ? "" : `Link confidence ${confidence} · `}grouped by ${basis}`,
    basis: { event_context: "shared event context" },
    more: (count) => `Show ${count} more`,
    members: ({ shown, total, partial }) => (
      `Issues in this storyline (${partial ? `${shown} of ${total} loaded` : shown})`
    ),
    missing: (count) => (
      `${englishCount(count, "more issue")} in this storyline ${String(count) === "1" ? "is" : "are"} outside `
      + "the loaded part of the map."
    ),
    memberFacts: ({ score, articles, sources, observed }) => (
      `${observed ? `Observed ${englishCount(score, "time")}` : `Score ${score}`} · ${englishCount(articles, "article")} · ${englishCount(sources, "source")}`
    ),
    mapLabel: "Diagram of the issues in this storyline and the links between them",
    mapNote: (
      "The numbers follow when each issue first appeared and match the list below. The dot size is attention, and "
      + "lines are thin, medium or thick by link confidence. Solid lines link the same person and dashed lines link the same context. "
      + "The distance between dots means nothing. Issues on the same event share one dot."
    ),
    linksTitle: "What each line shares",
    linkPair: (from, to) => `${from} – ${to}`,
    linksMore: (count) => `and ${englishCount(count, "more line")}`,
    commonLinkWords: (words) => `Most lines share: ${words.join(", ")}`,
    allLinked: (count) => `Each of the ${englishCount(count, "issue")} links to all the others.`,
    lead: (title) => `Lead issue: ${title}`,
    sameEvent: (count) => `${englishCount(count, "more issue")} on this event`,
    memberArticles: "Articles",
    searchNews: "Search the news",
  },
  archive: {
    title: "Issue archive",
    day: {
      title: "Past days",
      description: (
        "The map above holds about the last day. Pick an earlier day on the calendar to see the issues last recorded "
        + "that day, by the hour. An issue that ran over several days shows up on its last day. The buttons under "
        + "the calendar open that day's map, or the whole month's, at the top of this page."
      ),
      previousMonth: "Previous month",
      nextMonth: "Next month",
      previousYear: "Previous year",
      nextYear: "Next year",
      pickMonth: (month) => `Pick a month (showing ${month})`,
      monthsOf: (year) => `Months of ${year}`,
      calendarHint: ({ since }) => `Tap a coloured day to see its issues. Today is on the map above, and nothing was recorded before ${since}.`,
      todayNote: "Today is on the map above",
      looking: "Looking for that day in the archive… (a few seconds; the archive cannot be asked by date yet)",
      found: ({ issues, more }) => (more
        ? `${englishCount(issues, "issue")} so far, newest first.`
        : `${englishCount(issues, "issue")} last recorded that day.`),
      hour: ({ time, issues }) => `${time} · ${englishCount(issues, "issue")}`,
      none: "Nothing was recorded on that day.",
      after: "The archive has not reached that day yet.",
      more: "Load more of that day",
      loadingMore: "Loading…",
    },
    description: (
      "Issues that have dropped off the map above are kept here. Search by words in the title, or leave the box "
      + "empty to list the most recently recorded."
    ),
    searchLabel: "Archived issue title",
    searchPlaceholder: "호르무즈, 태풍…",
    search: "Search archive",
    searching: "Searching…",
    kept: ({ issues, links, semantics }) => (
      `The archive holds ${englishCount(issues, "issue")} and ${englishCount(links, "link")}. These are past `
      + `observations, not verified facts or links that still hold. Server note: ${semantics}`
    ),
    noMatch: "No archived issues match that.",
    lastRecorded: (time) => `Last recorded ${time}`,
    open: "Open",
    showing: "Showing",
    more: "More results",
    loadingMore: "Loading…",
    loadingDetail: "Loading the recorded links…",
    detailLabel: "Archived issue details",
    seen: ({ first, last, articles }) => (
      `First seen ${first} · last seen ${last} · ${englishCount(articles, "article")}`
    ),
    linksCapped: (count) => `Showing the ${count} most recent links; older ones aren't listed. `,
    linksRecorded: (count) => `${englishCount(count, "link")} recorded. `,
    scoresNote: (semantics) => (
      `Scores are internal relation scores, not probabilities. Server note: ${semantics}`
    ),
    noLinks: "No links were recorded for this issue.",
    linkFacts: ({ score, lastRecorded }) => `Score ${score} · last recorded ${lastRecorded}`,
    openLinked: "Open linked issue",
  },
  feedback: {
    title: "Check a link",
    description: (
      "Say whether two issues on the map really belong together. Answers are kept only to measure how often "
      + "the automatic links are right. They are not used for article scores, the links on the map, or learning."
    ),
    pickIssue: "1. Pick an issue",
    findIssue: "Find an issue on the map",
    linkCount: (count) => (count === 0 ? "No links on the map" : `${englishCount(count, "link")} on the map`),
    chooseLabel: "Choose",
    changeLabel: "Change",
    choose: (title) => `Choose ${title}`,
    change: (title) => `Change ${title}`,
    showingOf: ({ shown, total }) => `Showing ${shown} of ${total}. Type more of the title to narrow it down.`,
    noIssueMatch: "No issues on the map match that.",
    pickOther: "2. Pick an issue to compare it with",
    linkedOnMap: "Linked on the map",
    nothingLinked: "Nothing in the loaded part of the map is linked to this issue.",
    outsideSlice: (count) => (
      `${englishCount(count, "more linked issue")} ${String(count) === "1" ? "is" : "are"} outside the loaded `
      + "part of the map."
    ),
    orUnlinked: "Or pick an issue the map didn't link",
    findOther: "Find another issue on the map",
    compareWith: (title) => `Compare with ${title}`,
    compare: "Compare",
    score: (score) => `Score ${score}`,
    question: "3. Are they related?",
    linkedBy: (types) => `The map links these two through ${englishList(types.map(inSentence))}.`,
    notLinked: "The map doesn't link these two.",
    answerSoFar: ({ verdict, time }) => ` Answer so far: ${verdict} (${time}).`,
    verdict: { related: "Related", unrelated: "Not related", withdrawn: "Withdrawn" },
    why: "Why? (optional)",
    whyPlaceholder: "What connects them, or sets them apart?",
    save: "Save answer",
    saving: "Saving…",
    savingOff: "You can save once the earlier answers have loaded.",
    saved: "Answer saved.",
    withdrawn: "Answer withdrawn. It stays in the record, marked as withdrawn.",
    serverConfirmed: " The server confirmed that article scores and map links were not changed.",
    sessionChanged: "Your session changed, so the server didn't save that. Please try again.",
    answersTitle: "Answers about this issue",
    answersNote: (
      "Answers are saved under the sign-in name the server receives, and this site uses one shared login. So "
      + "these are everyone's answers, and anyone can change an answer someone else gave. Without a sign-in, the "
      + "server keeps answers for this browser only."
    ),
    loadingAnswers: "Loading answers…",
    tryAgain: "Try again",
    noAnswers: "No answers yet.",
    edit: "Edit",
    editAnswer: (title) => `Edit the answer about ${title}`,
    withdraw: "Withdraw",
    withdrawAnswer: (title) => `Withdraw the answer about ${title}`,
    answerLimit: (limit) => `Only the ${limit} most recent answers are listed.`,
  },
};

const koRelations: Record<string, string> = {
  SHARED_ORGANIZATION: "같은 기관",
  SHARED_PLACE: "같은 장소",
  REFERENCE_ENTITY: "참고 연결 · 사건 묶음에는 사용 안 함",
  SHARED_ACTOR: "같은 인물",
  SHARED_ENTITY: "같은 기관·개체",
  SHARED_TOPIC: "같은 주제",
  SHARED_CONTEXT: "같은 맥락",
};

const ko: IssueMapCopy = {
  period: {
    label: "보는 기간",
    live: "지금",
    day: "일간",
    week: "주간",
    month: "월간",
    previous: (kind) => (kind === "day" ? "이전 날" : kind === "week" ? "이전 주" : "이전 달"),
    next: (kind) => (kind === "day" ? "다음 날" : kind === "week" ? "다음 주" : "다음 달"),
    pickDay: "날짜로 가기",
    hint: "지금은 최근 하루쯤의 지도예요. 지난 날·주·달의 지도는 보관된 기록에서 고를 때마다 새로 그려요.",
    dayTitle: ({ date, weekday }) => `${date} (${weekday})`,
    weekTitle: ({ from, to }) => `${from} ~ ${to}`,
    loading: ({ kind, title, seconds }) => (
      `보관함에서 ${title}의 지도를 모으는 중… ${seconds}초. `
      + (kind === "day" ? "하루는 10~20초쯤 걸려요." : kind === "week" ? "한 주는 30초쯤 걸려요." : "한 달은 2분쯤 걸려요.")
    ),
    timedOut: (minutes) => `서버가 ${minutes}분 넘게 답하지 않아 기다리기를 멈췄어요. 서버가 바쁠 수 있어요. 조금 뒤에 다시 해 보세요.`,
    failed: (detail) => `그 기간의 지도를 불러오지 못했어요. ${detail}`,
    retry: "다시 시도",
    empty: (title) => `${title}에는 기록된 것이 없어요.`,
    description: (title) => `보관된 기록으로 그린 ${title}의 지도예요.`,
    note: ({ shown, total }) => (
      `그 기간의 이슈 ${total}개 가운데 가장 자주 관측된 ${shown}개와, 그때 추론된 연결이에요. `
      + "기사가 많은 이슈가 아니라 오래 남아 있던 이슈가 앞에 와요. 점 크기는 관심도가 아니라 관측된 횟수이고, "
      + "연결은 지금은 맞지 않을 수 있으며 원인이나 사실을 뜻하지 않아요."
    ),
    showMonth: (month) => `${month} 전체 지도 보기`,
    showDay: (day) => `${day}의 지도 보기`,
    dayRange: ({ from, to }) => `서버가 하루를 세계 표준시로 끊어서, 이 지도는 ${from}부터 ${to}까지를 담아요.`,
  },
  map: {
    description: (updated) => `공통 맥락으로 묶은 이슈 · ${updated} 기준`,
    issues: "이슈",
    links: "연결",
    storylines: "스토리라인",
    scope: ({ issues, links, storylines, shown }) => (
      `이 지도에는 이슈 ${issues}개·연결 ${links}개·스토리라인 ${storylines}개가 있어요. `
      + `위 숫자는 그중 순위가 높은 이슈 ${shown}개와, 그 이슈끼리의 연결, 그 이슈가 든 스토리라인만 센 거예요.`
    ),
    whatLinksThem: "무엇으로 이어졌나",
    howToReadTitle: "연결을 읽는 법",
    inferredNote: (
      "연결은 함께 등장한 인물·기관·맥락에서 추론한 것이에요. 두 이슈가 자꾸 같이 나온다는 뜻이고, "
      + "하나가 다른 하나의 원인이라는 뜻은 아니에요."
    ),
    refresh: "새로 받기",
  },
  picture: {
    title: "이슈 연결 그림",
    description: "묶음을 고르면 그 안의 이슈와 연결을 볼 수 있어요.",
    label: ({ issues, links }) => `이슈 ${issues}개와 연결 ${links}개 그림`,
    note: (
      "한 칸에 모여 있는 점들이 서로 이어진 묶음이에요. 칸 안에서 점 사이의 거리 자체에는 뜻이 없어요. "
      + "점 크기는 관심도, 선 굵기는 연결 확신도이고, 칸이 클수록 이슈가 많아요."
    ),
    groups: (count, hasPairs) => `이어진 묶음이 ${count}개예요.`
      + (hasPairs ? " 셋 이상 이어진 것은 위 그림에, 둘만 이어진 것은 그림 아래 목록에 있어요." : ""),
    pairs: (count) => `둘만 이어진 이슈 (${count}쌍)`,
    colors: "색의 뜻",
    legend: { storyline: "같은 스토리라인의 점과 선은 같은 색", actor: "같은 인물", context: "같은 맥락" },
    hint: "묶음을 누르면 크게 펼쳐져요. 묶음 이름은 그 안의 이슈들에 겹쳐 나온 낱말이에요.",
    isolated: (count) => `받아온 지도에서 이어진 데가 없는 이슈 ${count}개는 그림에 넣지 않았어요.`,
    empty: "받아온 지도 범위에는 아직 그릴 연결이 없어요.",
    viewAllIssues: "전체 이슈 지도 보기",
    openGroup: ({ topics, issues }) => `${topics} 묶음 펼치기 (이슈 ${issues}개)`,
    back: "전체 그림으로",
    groupFacts: ({ issues, links }) => `이슈 ${issues}개 · 연결 ${links}개`,
    storylineLegend: "스토리라인 강조하기",
    noStorylineColor: "스토리라인 없음",
    highlightedStoryline: (title) => `강조된 스토리라인 ‘${title}’에 속한 이슈`,
    lineWords: "고른 이슈의 선 위에 적은 말은 두 이슈가 함께 가진 말이에요. 자세한 까닭은 아래 카드에 있어요.",
    groupLabel: (topics) => `${topics} 묶음을 크게 펼친 그림`,
    pickIssue: "이슈를 고르면 어떤 이슈와 이어졌는지 보여요.",
    groupList: "묶음 목록",
    groupIssues: (count) => `이슈 ${count}개`,
    storylineNavigation: "스토리라인으로 이동",
    issueList: "이 묶음의 이슈",
    time: {
      label: "이슈가 처음 나온 때",
      hint: "막대 하나가 시간 토막이에요. 누르면 그때 처음 나온 이슈만 봐요.",
      dayHint: "막대 하나가 하루예요. 누르면 그날 처음 나온 이슈만 봐요.",
      block: ({ time, issues }) => `${time}, 이슈 ${issues}개`,
      showing: ({ time, issues }) => `${time}쯤 처음 나온 이슈 ${issues}개만 보고 있어요.`,
      dayShowing: ({ day, issues }) => `${day}에 처음 나온 이슈 ${issues}개만 보고 있어요.`,
      all: "지도 전체 보기",
      units: { hour: "시간대별", day: "날짜별" },
      unitLabel: "나눠 보기",
      calendar: "지난 날 달력",
    },
    issue: {
      facts: ({ score, articles, links, observed }) => (
        `${observed ? `관측 ${score}회` : `관심도 ${score}`} · 기사 ${articles}건 · 이 묶음에서 ${links}개와 연결`
      ),
      keywords: "키워드",
      linked: "이어진 이슈와 까닭",
      linkedBy: (relations, words) => [
        ...relations,
        ...(words.length ? [`함께 나온 말: ${words.join(", ")}`] : []),
      ].join(" · ") || "표시할 연결 근거가 없어요.",
      linkedMore: (count) => `이어진 이슈 ${count}개 더 보기`,
      selectLinkedIssue: (title) => `${title} (지도에서 선택)`,
      storylines: "속한 스토리라인",
      storyline: ({ title, issues }) => `${title} (이슈 ${issues}개)`,
      noStoryline: "받아온 지도에서는 이 이슈가 속한 스토리라인이 없어요.",
      articles: "기사",
      articlesLoading: "기사를 찾는 중…",
      articlesFailed: "기사를 불러오지 못했어요.",
      retry: "다시 시도",
      noArticles: "이 이슈에 저장된 원문 링크를 찾지 못했어요. 기사 집계와 원문 링크의 보관 범위가 다를 수 있어요.",
      searchNews: "뉴스에서 찾아보기",
      checkLinks: "이 이슈로 연결 확인하기",
      viewScoreHistory: "점수 변화 보기",
      showDetails: "이슈 상세 보기",
      clearSelection: "선택 해제",
    },
  },
  zoom: {
    views: { label: "보는 방식", zoom: "묶어서 보기", links: "이어진 것만 보기" },
    description: () => "멀리서 본 지도처럼 비슷한 이슈를 원으로 묶었어요. 원을 누르면 그 안을 펼쳐 봐요.",
    label: ({ points }) => `점 ${points}개로 묶어 본 지도`,
    summary: ({ issues, groups, singles }) => (
      groups === 0
        ? `받은 이슈 ${issues}개를 하나하나 보여 줘요.`
        : `받은 이슈 ${issues}개를 묶음 ${groups}개${singles > 0 ? `와 이슈 ${singles}개` : ""}로 정리했어요.`
    ),
    focusSummary: ({ name, issues, groups, singles }) => (
      groups === 0
        ? `${name} 안의 이슈 ${issues}개를 하나하나 보여 줘요.`
        : `${name} 안의 이슈 ${issues}개를 묶음 ${groups}개${singles > 0 ? `와 이슈 ${singles}개` : ""}로 보여 줘요.`
    ),
    footnote: ({ lines, inside, between, outside }) => (
      `연결 ${lines}개는 하나도 버리지 않았어요(묶음 안 ${inside}개 · 묶음 사이 ${between}개${outside > 0 ? ` · 바깥과 ${outside}개` : ""}).`
    ),
    guide: {
      label: "읽는 법",
      group: "큰 원은 묶음이에요. 클수록 이슈가 많고, 누르면 안을 펼쳐 봐요.",
      issue: "작은 점은 이슈 하나예요. 누르면 이어진 선이 강조돼요.",
      line: "원이나 점을 가리키면 이어진 것이 선으로 나와요. 굵을수록 많이 이어져 있어요.",
    },
    kinds: { subject: "인물·기관·주제", storyline: "이야기 흐름", others: "그 밖의 이슈", rest: "나머지", issue: "이슈" },
    colors: "색의 뜻",
    hover: {
      group: ({ kind, name, issues, inside, lines }) => (
        `${kind} · ${name} — 이슈 ${issues}개, 안에 숨은 연결 ${inside}개, 다른 것과 이어진 선 ${lines}줄. 누르면 안을 펼쳐 봐요.`
      ),
      issue: (title, lines) => `${title} · 표시된 연결 ${lines}개`,
      idle: "원이나 점에 마우스를 올리면 무엇인지 여기에 적어요.",
    },
    count: (count) => `이슈 ${count}개`,
    more: (count) => `+${count}`,
    outside: "그림에 넣지 않은 것:",
    trail: "지금 보는 묶음",
    all: "전체",
    back: "한 단계 위로",
    others: (day) => (day ? `${day} 그 밖의 이슈` : "그 밖의 이슈"),
    // "X 외"는 "X와 다른 것들"로 읽힌다. 뜻은 "X 가운데 자리를 못 받은 나머지"다. 원 안의 이름은 뒤가 잘리므로 "나머지"를 앞에 둔다.
    rest: (name) => (name ? `나머지: ${name}` : "그 밖의 것들"),
    facts: ({ issues, server, inside }) => (
      `이슈 ${issues}개${server > issues ? `(서버 기준 ${server}개)` : ""} · 안에 숨은 연결 ${inside}개`
    ),
    open: ({ name, issues }) => `${name}, 이슈 ${issues}개. 안으로 들어가기`,
    groups: "묶음",
    issues: "이슈",
    link: (count) => `연결 ${count}개`,
    pickIssue: "이슈를 고르면 어떤 이슈와 이어졌는지 보여요.",
    empty: "여기에는 그릴 이슈가 없어요.",
  },
  relation: (type) => renderRelation(type, koRelations),
  storylines: {
    title: "스토리라인",
    description: (
      "자꾸 같이 등장하는 이슈를 한 묶음으로 모으고, 관심도 순으로 놓았어요. 받아온 범위에서 사건이 하나뿐이라 "
      + "이어진 모습을 볼 수 없는 스토리라인은 맨 뒤에 두었어요."
    ),
    empty: "받아온 지도 범위에서는 아직 스토리라인이 만들어지지 않았어요.",
    backToMap: "지도로 돌아가기",
    attention: (score, observed) => (observed ? `관측 ${score}회` : `관심도 ${score}`),
    scoreHistoryLoading: "관심도 기록을 불러오는 중이에요…",
    scoreHistoryError: "관심도 기록을 불러오지 못했어요.",
    scoreHistoryRetry: "다시 시도",
    scoreHistoryRefresh: "관심도 기록 새로고침",
    scoreHistoryRange: "관심도 기록 기간",
    recentScoreHistory: "마지막 관측까지 24시간",
    allScoreHistory: "전체 기록",
    periodTrends: "주간·월간 추이 보기",
    scoreHistory: {
      title: "시간별 관심도",
      unavailable: "이 스토리라인의 시간별 관심도 기록이 아직 없어요.",
      one: "지금까지 기록된 점수는 한 건이에요. 다음 수집 기록이 들어오면 추이가 보여요.",
      records: "시각별 점수 보기",
    },
    summary: ({ issues, links, dates }) => `이슈 ${issues}개 · 연결 ${links}개 · ${dates}`,
    detailFacts: ({ confidence, basis }) => `${confidence === null ? "" : `연결 확신도 ${confidence} · `}묶은 기준: ${basis}`,
    basis: { event_context: "같은 사건 맥락" },
    more: (count) => `${count}개 더 보기`,
    members: ({ shown, total, partial }) => (
      `이 스토리라인의 이슈 (${partial ? `전체 ${total}개 중 ${shown}개` : shown})`
    ),
    missing: (count) => `이 스토리라인에 속한 이슈 ${count}개가 받아온 지도 범위 밖에 있어요.`,
    memberFacts: ({ score, articles, sources, observed }) => (
      `${observed ? `관측 ${score}회` : `점수 ${score}`} · 기사 ${articles}개 · 출처 ${sources}곳`
    ),
    mapLabel: "이 스토리라인의 이슈와 연결 그림",
    mapNote: (
      "번호는 처음 보인 순서이고 아래 목록과 같아요. 점 크기는 관심도이고, 선은 연결 확신도에 따라 가늘게·보통·굵게 "
      + "그려요. 같은 인물은 실선, 같은 맥락은 점선이에요. 점 사이의 거리에는 뜻이 없어요. 같은 사건을 다룬 이슈는 "
      + "점 하나로 묶었어요."
    ),
    linksTitle: "선마다 이어진 까닭",
    linkPair: (from, to) => `${from}번 – ${to}번`,
    linksMore: (count) => `외 ${count}개`,
    commonLinkWords: (words) => `여러 선이 함께 가진 말: ${words.join(", ")}`,
    allLinked: (count) => `${count}개 이슈가 모두 서로 이어져 있어요.`,
    lead: (title) => `대표 이슈: ${title}`,
    sameEvent: (count) => `같은 사건의 다른 이슈 ${count}개`,
    memberArticles: "기사",
    searchNews: "뉴스에서 찾아보기",
  },
  archive: {
    title: "이슈 보관함",
    day: {
      title: "지난 날짜",
      description: (
        "위 지도는 최근 하루쯤만 담아요. 달력에서 지난 날을 누르면 그날 마지막으로 기록된 이슈를 시간대별로 보여 줘요. "
        + "여러 날 이어진 이슈는 마지막 날에 나와요. 달력 아래 단추로 그날의 지도나 그 달 전체의 지도를 위에서 열 수 있어요."
      ),
      previousMonth: "이전 달",
      nextMonth: "다음 달",
      previousYear: "이전 해",
      nextYear: "다음 해",
      pickMonth: (month) => `달 고르기 (지금 ${month})`,
      monthsOf: (year) => `${year}의 달`,
      calendarHint: ({ since }) => `색이 있는 날을 누르면 그날 이슈가 나와요. 오늘은 위 지도에 있고, ${since} 전에는 기록이 없어요.`,
      todayNote: "오늘은 위 지도에서 봐요",
      looking: "보관함에서 그날을 찾는 중… (몇 초 걸려요. 보관함이 날짜로는 못 찾아 줘서 자리를 짚어 가며 찾아요.)",
      found: ({ issues, more }) => (more ? `최근 순으로 ${issues}개까지 받았어요.` : `그날 마지막으로 기록된 이슈가 ${issues}개예요.`),
      hour: ({ time, issues }) => `${time} · 이슈 ${issues}개`,
      none: "그날은 기록된 것이 없어요.",
      after: "보관함이 아직 그날까지 오지 않았어요.",
      more: "그날 기록 더 받기",
      loadingMore: "받는 중…",
    },
    description: (
      "위 지도에서 밀려난 이슈는 여기에 남아 있어요. 제목에 든 단어로 찾을 수 있고, 빈칸으로 검색하면 "
      + "가장 최근에 기록된 것부터 보여 줘요."
    ),
    searchLabel: "보관된 이슈 제목",
    searchPlaceholder: "호르무즈, 태풍…",
    search: "보관함 검색",
    searching: "찾는 중…",
    kept: ({ issues, links, semantics }) => (
      `보관함에 이슈 ${issues}개와 연결 ${links}개가 있어요. 지난 관측 기록일 뿐, 확인된 사실이나 지금도 `
      + `유효한 연결은 아니에요. 서버 설명: ${semantics}`
    ),
    noMatch: "그 말에 맞는 보관된 이슈가 없어요.",
    lastRecorded: (time) => `마지막 기록 ${time}`,
    open: "열기",
    showing: "보고 있음",
    more: "더 보기",
    loadingMore: "불러오는 중…",
    loadingDetail: "기록된 연결을 불러오는 중…",
    detailLabel: "보관된 이슈 상세",
    seen: ({ first, last, articles }) => `처음 ${first} · 마지막 ${last} · 기사 ${articles}개`,
    linksCapped: (count) => `최근 연결 ${count}개만 보여 줘요. 더 오래된 것은 목록에 없어요. `,
    linksRecorded: (count) => `기록된 연결이 ${count}개예요. `,
    scoresNote: (semantics) => `점수는 서버 내부의 관계 점수이고 확률이 아니에요. 서버 설명: ${semantics}`,
    noLinks: "이 이슈에 기록된 연결이 없어요.",
    linkFacts: ({ score, lastRecorded }) => `점수 ${score} · 마지막 기록 ${lastRecorded}`,
    openLinked: "이어진 이슈 열기",
  },
  feedback: {
    title: "연결 확인하기",
    description: (
      "지도의 두 이슈가 정말 관련 있는지 답해 주세요. 이 답은 자동 연결이 얼마나 맞는지 재는 기록으로만 "
      + "남아요. 기사 점수나 지도의 연결, 학습에는 쓰이지 않아요."
    ),
    pickIssue: "1. 이슈 고르기",
    findIssue: "지도에서 이슈 찾기",
    linkCount: (count) => (count === 0 ? "지도에서 이어진 이슈 없음" : `지도에서 이어진 이슈 ${count}개`),
    chooseLabel: "고르기",
    changeLabel: "바꾸기",
    choose: (title) => `${title} 고르기`,
    change: (title) => `${title} 바꾸기`,
    showingOf: ({ shown, total }) => `${total}개 중 ${shown}개를 보여 줘요. 제목을 더 입력하면 좁혀져요.`,
    noIssueMatch: "그 말에 맞는 지도 위 이슈가 없어요.",
    pickOther: "2. 견줄 이슈 고르기",
    linkedOnMap: "지도에서 이어진 이슈",
    nothingLinked: "받아온 지도 범위에서 이 이슈와 이어진 것이 없어요.",
    outsideSlice: (count) => `이어진 이슈 ${count}개가 받아온 지도 범위 밖에 있어요.`,
    orUnlinked: "또는 지도가 잇지 않은 이슈",
    findOther: "지도에서 다른 이슈 찾기",
    compareWith: (title) => `${withParticle(title, "와/과")} 견주기`,
    compare: "견주기",
    score: (score) => `점수 ${score}`,
    question: "3. 두 이슈가 관련 있나요?",
    linkedBy: (types) => `지도는 이 둘을 ${withParticle(types.join(", "), "으로/로")} 이었어요.`,
    notLinked: "지도는 이 둘을 잇지 않았어요.",
    answerSoFar: ({ verdict, time }) => ` 지금까지 남긴 답: ${verdict}, ${time}.`,
    verdict: { related: "관련 있음", unrelated: "관련 없음", withdrawn: "취소됨" },
    why: "이유 (선택)",
    whyPlaceholder: "무엇이 둘을 잇거나, 갈라 놓나요?",
    save: "답 저장",
    saving: "저장 중…",
    savingOff: "먼저 지난 답을 불러온 뒤에 저장할 수 있어요.",
    saved: "답을 저장했어요.",
    withdrawn: "답을 취소했어요. 기록에는 '취소됨'으로 남아요.",
    serverConfirmed: " 기사 점수도, 지도의 연결도 바꾸지 않았다고 서버가 알려 줬어요.",
    sessionChanged: "서버 세션이 바뀌어서 저장이 거절됐어요. 한 번 더 눌러 주세요.",
    answersTitle: "이 이슈에 남긴 답",
    answersNote: (
      "답은 서버가 받은 로그인 이름으로 저장되고, 이 사이트는 로그인 하나를 함께 써요. 그래서 여기 보이는 "
      + "답은 모두의 답이고, 다른 사람이 판단한 쌍도 바꿀 수 있어요. 로그인이 전달되지 않으면 이 브라우저의 "
      + "답만 보여요."
    ),
    loadingAnswers: "남긴 답을 불러오는 중…",
    tryAgain: "다시 시도",
    noAnswers: "아직 남긴 답이 없어요.",
    edit: "수정",
    editAnswer: (title) => `${title}에 대한 답 수정`,
    withdraw: "취소",
    withdrawAnswer: (title) => `${title}에 대한 답 취소`,
    answerLimit: (limit) => `가장 최근 답 ${limit}개만 보여 줘요.`,
  },
};

const jaRelations: Record<string, string> = {
  SHARED_ORGANIZATION: "同じ組織",
  SHARED_PLACE: "同じ場所",
  REFERENCE_ENTITY: "参考の関連のみ・事件のグループ化には使用しません",
  SHARED_ACTOR: "同じ人物",
  SHARED_ENTITY: "同じ組織・対象",
  SHARED_TOPIC: "同じ話題",
  SHARED_CONTEXT: "同じ文脈",
};

const ja: IssueMapCopy = {
  period: {
    label: "表示する期間",
    live: "いま",
    day: "日間",
    week: "週間",
    month: "月間",
    previous: (kind) => (kind === "day" ? "前の日" : kind === "week" ? "前の週" : "前の月"),
    next: (kind) => (kind === "day" ? "次の日" : kind === "week" ? "次の週" : "次の月"),
    pickDay: "日付で移動",
    hint: "「いま」は直近1日ほどの地図です。過去の日・週・月の地図は、選ぶたびに保管された記録から描きます。",
    dayTitle: ({ date, weekday }) => `${date}（${weekday}）`,
    weekTitle: ({ from, to }) => `${from}〜${to}`,
    loading: ({ kind, title, seconds }) => (
      `保管庫から${title}の地図を集めています…${seconds}秒。`
      + (kind === "day" ? "1日は10〜20秒ほどかかります。" : kind === "week" ? "1週間は30秒ほどかかります。" : "1か月は2分ほどかかります。")
    ),
    timedOut: (minutes) => `サーバーが${minutes}分以上応答しないため、待つのをやめました。サーバーが混んでいるかもしれません。少ししてからもう一度お試しください。`,
    failed: (detail) => `その期間の地図を読み込めませんでした。${detail}`,
    retry: "もう一度試す",
    empty: (title) => `${title}には記録がありません。`,
    description: (title) => `保管された記録で描いた${title}の地図です。`,
    note: ({ shown, total }) => (
      `その期間のトピック${total}件のうち、いちばん多く観測された${shown}件と、当時推定されたつながりです。`
      + "記事の多いトピックではなく、長く残っていたトピックが先に来ます。点の大きさは注目度ではなく観測された回数で、"
      + "つながりはいまは当てはまらないことがあり、原因や事実を意味しません。"
    ),
    showMonth: (month) => `${month}全体の地図を見る`,
    showDay: (day) => `${day}の地図を見る`,
    dayRange: ({ from, to }) => `サーバーは1日を協定世界時で区切るため、この地図は${from}から${to}までを含みます。`,
  },
  map: {
    description: (updated) => `共通の文脈でまとめたトピック · ${updated}時点`,
    issues: "トピック",
    links: "つながり",
    storylines: "ストーリーライン",
    scope: ({ issues, links, storylines, shown }) => (
      `この地図にはトピック${issues}件・つながり${links}件・ストーリーライン${storylines}件があります。`
      + `上の数は、そのうち順位の高いトピック${shown}件と、それらどうしのつながり、それらを含むストーリーラインだけを数えたものです。`
    ),
    whatLinksThem: "何でつながっているか",
    howToReadTitle: "つながりの読み方",
    inferredNote: (
      "つながりは、一緒に登場した人物・組織・文脈から推測したものです。2つのトピックがよく一緒に現れるという意味で、"
      + "一方が他方の原因だという意味ではありません。"
    ),
    refresh: "更新",
  },
  picture: {
    title: "トピックのつながり図",
    description: "集まりを選ぶと、トピックとそのつながりを確認できます。",
    label: ({ issues, links }) => `トピック${issues}件とつながり${links}件の図`,
    note: (
      "1つの枠に集まっている点が、マップがつないだトピックの集まりです。枠の中での点と点の距離そのものに意味は"
      + "ありません。点の大きさは注目度、線の太さはつながりの確信度で、枠が大きいほどトピックが多くあります。"
    ),
    groups: (count, hasPairs) => `つながった集まりは${count}件です。`
      + (hasPairs ? "3件以上つながったものは上の図に、2件だけのものは図の下の一覧にあります。" : ""),
    pairs: (count) => `2件だけつながったトピック（${count}組）`,
    colors: "色の意味",
    legend: { storyline: "同じストーリーラインの点と線は同じ色", actor: "同じ人物", context: "同じ文脈" },
    hint: "集まりを押すと大きく広がります。集まりの名前は、中のトピックに共通して出てくる言葉です。",
    isolated: (count) => `読み込んだマップでどこにもつながっていないトピック${count}件は、図に入れていません。`,
    empty: "読み込んだ範囲には、まだ描けるつながりがありません。",
    viewAllIssues: "すべてのトピックを地図で見る",
    openGroup: ({ topics, issues }) => `${topics}の集まりを広げる（トピック${issues}件）`,
    back: "全体の図に戻る",
    groupFacts: ({ issues, links }) => `トピック${issues}件・つながり${links}件`,
    storylineLegend: "ストーリーラインを強調表示",
    noStorylineColor: "ストーリーラインなし",
    highlightedStoryline: (title) => `強調表示中のストーリーライン「${title}」のトピック`,
    lineWords: "選んだトピックの線の上の語は、2つのトピックに共通する語です。詳しい理由は下のカードにあります。",
    groupLabel: (topics) => `${topics}の集まりの拡大図`,
    pickIssue: "トピックを選ぶと、つながりを強調表示します。",
    groupList: "集まりの一覧",
    groupIssues: (count) => `トピック${count}件`,
    storylineNavigation: "ストーリーラインへ移動",
    issueList: "この集まりのトピック",
    time: {
      label: "トピックが初めて現れた時",
      hint: "棒ひとつが時間の区切りです。押すと、その時間に初めて現れたトピックだけを表示します。",
      dayHint: "棒ひとつが1日です。押すと、その日に初めて現れたトピックだけを表示します。",
      block: ({ time, issues }) => `${time}、トピック${issues}件`,
      showing: ({ time, issues }) => `${time}ごろに初めて現れたトピック${issues}件だけを表示しています。`,
      dayShowing: ({ day, issues }) => `${day}に初めて現れたトピック${issues}件だけを表示しています。`,
      all: "地図全体を表示",
      units: { hour: "時間帯別", day: "日付別" },
      unitLabel: "分けて見る",
      calendar: "過去の日のカレンダー",
    },
    issue: {
      facts: ({ score, articles, links, observed }) => (
        `${observed ? `観測${score}回` : `注目度${score}`}・記事${articles}件・この集まりで${links}件とつながり`
      ),
      keywords: "キーワード",
      linked: "つながったトピックと理由",
      linkedBy: (relations, words) => [
        ...relations,
        ...(words.length ? [`共通の語：${words.join("、")}`] : []),
      ].join("・") || "つながりの詳細はありません。",
      linkedMore: (count) => `ほか${count}件を表示`,
      selectLinkedIssue: (title) => `${title}（マップで選択）`,
      storylines: "含まれるストーリーライン",
      storyline: ({ title, issues }) => `${title}（トピック${issues}件）`,
      noStoryline: "読み込んだマップでは、このトピックが含まれるストーリーラインはありません。",
      articles: "記事",
      articlesLoading: "記事を探しています…",
      articlesFailed: "記事を読み込めませんでした。",
      retry: "再試行",
      noArticles: "このトピックの保存済み原文リンクが見つかりません。記事の集計範囲とリンクの保存範囲が異なる場合があります。",
      searchNews: "ニュースで探す",
      checkLinks: "このトピックのつながりを確かめる",
      viewScoreHistory: "スコアの変化を見る",
      showDetails: "トピックの詳細を見る",
      clearSelection: "選択を解除",
    },
  },
  zoom: {
    views: { label: "表示", zoom: "まとめて見る", links: "つながりだけ見る" },
    description: () => "遠くから見た地図のように、似たトピックを円にまとめました。円を押すと、その中を広げて見られます。",
    label: ({ points }) => `${points}個の点でまとめた地図`,
    summary: ({ issues, groups, singles }) => (
      groups === 0
        ? `受け取ったトピック${issues}件を1件ずつ見せています。`
        : `受け取ったトピック${issues}件を、まとまり${groups}個${singles > 0 ? `とトピック${singles}件` : ""}に整理しました。`
    ),
    focusSummary: ({ name, issues, groups, singles }) => (
      groups === 0
        ? `${name}の中のトピック${issues}件を1件ずつ見せています。`
        : `${name}の中のトピック${issues}件を、まとまり${groups}個${singles > 0 ? `とトピック${singles}件` : ""}で見せています。`
    ),
    footnote: ({ lines, inside, between, outside }) => (
      `つながり${lines}件は1つも捨てていません（まとまりの中${inside}件・まとまりの間${between}件${outside > 0 ? `・外へ${outside}件` : ""}）。`
    ),
    guide: {
      label: "読み方",
      group: "大きな円はまとまりです。大きいほどトピックが多く、押すと中を広げて見られます。",
      issue: "小さな点はトピック1件です。選ぶとつながりを強調表示します。",
      line: "円や点を指すと、つながっているものが線で出ます。太いほど多くつながっています。",
    },
    kinds: { subject: "人・機関・テーマ", storyline: "ストーリーライン", others: "その他のトピック", rest: "残り", issue: "トピック" },
    colors: "色の意味",
    hover: {
      group: ({ kind, name, issues, inside, lines }) => (
        `${kind}・${name}：トピック${issues}件、中のつながり${inside}件、ほかとの線${lines}本。押すと中を広げて見られます。`
      ),
      issue: (title, lines) => `${title} · 表示中のつながり${lines}件`,
      idle: "円や点にマウスを合わせると、それが何かをここに書きます。",
    },
    count: (count) => `トピック${count}件`,
    more: (count) => `+${count}`,
    outside: "図に入れていないもの：",
    trail: "いま見ているまとまり",
    all: "全体",
    back: "1つ上へ",
    others: (day) => (day ? `${day} その他のトピック` : "その他のトピック"),
    rest: (name) => (name ? `残り：${name}` : "その他"),
    facts: ({ issues, server, inside }) => (
      `トピック${issues}件${server > issues ? `（サーバーでは${server}件）` : ""}・中のつながり${inside}件`
    ),
    open: ({ name, issues }) => `${name}、トピック${issues}件。中に入る`,
    groups: "まとまり",
    issues: "トピック",
    link: (count) => `つながり${count}件`,
    pickIssue: "トピックを選ぶと、つながりを強調表示します。",
    empty: "ここには描けるトピックがありません。",
  },
  relation: (type) => renderRelation(type, jaRelations),
  storylines: {
    title: "ストーリーライン",
    description: (
      "よく一緒に現れるトピックを1つの流れにまとめ、注目度の高い順に並べました。読み込んだ範囲で出来事が1つだけで、"
      + "つながりが見えないストーリーラインは最後に置きました。"
    ),
    empty: "読み込んだ範囲には、まだストーリーラインがありません。",
    backToMap: "地図に戻る",
    attention: (score, observed) => (observed ? `観測${score}回` : `注目度 ${score}`),
    scoreHistoryLoading: "注目度の履歴を読み込み中…",
    scoreHistoryError: "注目度の履歴を読み込めませんでした。",
    scoreHistoryRetry: "再試行",
    scoreHistoryRefresh: "注目度の履歴を更新",
    scoreHistoryRange: "注目度履歴の期間",
    recentScoreHistory: "最終観測までの24時間",
    allScoreHistory: "すべての記録",
    periodTrends: "週別・月別の推移を見る",
    scoreHistory: {
      title: "注目度の推移",
      unavailable: "このストーリーラインの注目度履歴はまだありません。",
      one: "現在の記録は1件です。次の観測が記録されると推移が表示されます。",
      records: "記録されたスコアを見る",
    },
    summary: ({ issues, links, dates }) => `トピック${issues}件 · つながり${links}件 · ${dates}`,
    detailFacts: ({ confidence, basis }) => `${confidence === null ? "" : `つながりの確信度 ${confidence} · `}まとめた基準：${basis}`,
    basis: { event_context: "同じ出来事の文脈" },
    more: (count) => `さらに${count}件表示`,
    members: ({ shown, total, partial }) => (
      `このストーリーラインのトピック（${partial ? `全${total}件中、読み込んだ${shown}件` : `${shown}件`}）`
    ),
    missing: (count) => `このストーリーラインにはほかに${count}件のトピックがありますが、読み込んだ範囲の外にあります。`,
    memberFacts: ({ score, articles, sources, observed }) => (
      `${observed ? `観測${score}回` : `スコア ${score}`} · 記事${articles}件 · 情報源${sources}件`
    ),
    mapLabel: "このストーリーラインのトピックとつながりの図",
    mapNote: (
      "番号は最初に現れた順で、下の一覧と同じです。点の大きさは注目度で、線はつながりの確信度に応じて細・中・太で"
      + "描きます。同じ人物は実線、同じ文脈は点線です。点どうしの距離に意味はありません。同じ出来事を扱ったトピックは"
      + "一つの点にまとめています。"
    ),
    linksTitle: "線ごとのつながりの理由",
    linkPair: (from, to) => `${from} – ${to}`,
    linksMore: (count) => `ほか${count}本`,
    commonLinkWords: (words) => `多くの線に共通する語：${words.join("、")}`,
    allLinked: (count) => `${count}件のトピックがすべて互いにつながっています。`,
    lead: (title) => `代表トピック：${title}`,
    sameEvent: (count) => `同じ出来事の関連トピック${count}件`,
    memberArticles: "記事",
    searchNews: "ニュースで探す",
  },
  archive: {
    title: "トピックのアーカイブ",
    day: {
      title: "過去の日付",
      description: (
        "上の地図は直近1日ほどだけを載せています。カレンダーで過去の日を押すと、その日に最後に記録されたトピックを時間帯別に表示します。"
        + "複数日にわたるトピックは最後の日に表示されます。カレンダーの下のボタンで、その日の地図やその月全体の地図を上で開けます。"
      ),
      previousMonth: "前の月",
      nextMonth: "次の月",
      previousYear: "前の年",
      nextYear: "次の年",
      pickMonth: (month) => `月を選ぶ（いま${month}）`,
      monthsOf: (year) => `${year}の月`,
      calendarHint: ({ since }) => `色のついた日を押すと、その日のトピックが出ます。今日は上の地図にあり、${since}より前は記録がありません。`,
      todayNote: "今日は上の地図で見られます",
      looking: "保管庫でその日を探しています…（数秒かかります。日付では検索できないため、位置を探りながら読んでいます）",
      found: ({ issues, more }) => (more ? `新しい順に${issues}件まで取得しました。` : `その日に最後に記録されたトピックは${issues}件です。`),
      hour: ({ time, issues }) => `${time} · トピック${issues}件`,
      none: "その日に記録されたものはありません。",
      after: "保管庫はまだその日に達していません。",
      more: "その日の記録をもっと取得",
      loadingMore: "取得中…",
    },
    description: (
      "上のマップから外れたトピックは、ここに残ります。見出しの言葉で検索でき、空欄のまま検索すると"
      + "最近記録されたものから表示します。"
    ),
    searchLabel: "アーカイブされたトピックの見出し",
    searchPlaceholder: "호르무즈, 태풍…",
    search: "アーカイブを検索",
    searching: "検索中…",
    kept: ({ issues, links, semantics }) => (
      `アーカイブにはトピック${issues}件とつながり${links}件があります。これは過去の観測記録で、確認された事実でも、`
      + `いまも有効なつながりでもありません。サーバーの注記：${semantics}`
    ),
    noMatch: "その言葉に一致するトピックは、アーカイブにありません。",
    lastRecorded: (time) => `最終記録 ${time}`,
    open: "開く",
    showing: "表示中",
    more: "さらに表示",
    loadingMore: "読み込み中…",
    loadingDetail: "記録されたつながりを読み込んでいます…",
    detailLabel: "アーカイブされたトピックの詳細",
    seen: ({ first, last, articles }) => `初出 ${first} · 最終 ${last} · 記事${articles}件`,
    linksCapped: (count) => `直近のつながり${count}件だけを表示しています。それより古いものは表示されません。`,
    linksRecorded: (count) => `記録されたつながりは${count}件です。`,
    scoresNote: (semantics) => `スコアはサーバー内部の関係スコアで、確率ではありません。サーバーの注記：${semantics}`,
    noLinks: "このトピックに記録されたつながりはありません。",
    linkFacts: ({ score, lastRecorded }) => `スコア ${score} · 最終記録 ${lastRecorded}`,
    openLinked: "つながっているトピックを開く",
  },
  feedback: {
    title: "つながりを確かめる",
    description: (
      "マップ上の2つのトピックが本当に関係しているか答えてください。回答は、自動でつないだ結果がどれくらい正しいかを"
      + "測るためだけに記録されます。記事のスコアやマップのつながり、学習には使いません。"
    ),
    pickIssue: "1. トピックを選ぶ",
    findIssue: "マップからトピックを探す",
    linkCount: (count) => (count === 0 ? "マップ上のつながりなし" : `マップ上のつながり${count}件`),
    chooseLabel: "選ぶ",
    changeLabel: "変更",
    choose: (title) => `${title}を選ぶ`,
    change: (title) => `${title}を変更`,
    showingOf: ({ shown, total }) => `${total}件中${shown}件を表示しています。見出しをもっと入力すると絞り込めます。`,
    noIssueMatch: "その言葉に一致するトピックは、マップ上にありません。",
    pickOther: "2. 比べるトピックを選ぶ",
    linkedOnMap: "マップでつながっているトピック",
    nothingLinked: "読み込んだ範囲には、このトピックとつながっているものはありません。",
    outsideSlice: (count) => `ほかに${count}件のつながっているトピックが、読み込んだ範囲の外にあります。`,
    orUnlinked: "または、マップがつないでいないトピック",
    findOther: "マップから別のトピックを探す",
    compareWith: (title) => `${title}と比べる`,
    compare: "比べる",
    score: (score) => `スコア ${score}`,
    question: "3. この2つは関係していますか？",
    linkedBy: (types) => `マップは、この2つを${types.join("、")}でつないでいます。`,
    notLinked: "マップは、この2つをつないでいません。",
    answerSoFar: ({ verdict, time }) => `これまでの回答：${verdict}（${time}）。`,
    verdict: { related: "関係あり", unrelated: "関係なし", withdrawn: "取り消し済み" },
    why: "理由（任意）",
    whyPlaceholder: "2つを結びつけるもの、または分けるものは何ですか？",
    save: "回答を保存",
    saving: "保存中…",
    savingOff: "これまでの回答を読み込むと、保存できるようになります。",
    saved: "回答を保存しました。",
    withdrawn: "回答を取り消しました。記録には「取り消し済み」として残ります。",
    serverConfirmed: "記事のスコアもマップのつながりも変わっていないことを、サーバーが確認しました。",
    sessionChanged: "セッションが変わったため、サーバーが保存を受け付けませんでした。もう一度押してください。",
    answersTitle: "このトピックへの回答",
    answersNote: (
      "回答は、サーバーに渡されたログイン名で保存されます。このサイトは1つのログインを共有しているため、ここに表示されるのは"
      + "全員の回答で、ほかの人が判断した組み合わせの回答も誰でも変更できます。ログイン情報が渡されない場合は、"
      + "このブラウザの回答だけが表示されます。"
    ),
    loadingAnswers: "回答を読み込んでいます…",
    tryAgain: "再試行",
    noAnswers: "まだ回答はありません。",
    edit: "編集",
    editAnswer: (title) => `${title}への回答を編集`,
    withdraw: "取り消す",
    withdrawAnswer: (title) => `${title}への回答を取り消す`,
    answerLimit: (limit) => `直近の回答${limit}件だけを表示しています。`,
  },
};

export const issueMapCopy: Record<Language, IssueMapCopy> = { ko, en, ja };

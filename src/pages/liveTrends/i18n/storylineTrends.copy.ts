import type { ScoreHistoryLabels } from "@/components/ScoreHistory";
import type { Language } from "@/i18n/dictionary";
import type { StorylineActivity, StorylineGroupKind, StorylineSort } from "../model/storylineTrends";

type StorylineTrendsCopy = {
  refreshStatus: { failed: string; delayed: string; refreshing: string; unknown: string };
  periodLabel: string;
  live: string;
  week: string;
  month: string;
  title: string;
  modeLabel: string;
  topicMode: string;
  individualMode: string;
  description: string;
  pick: string;
  count: (count: string) => string;
  searchLabel: string;
  search: string;
  clear: string;
  searching: string;
  matches: (count: string) => string;
  noMatch: string;
  linked: (count: string) => string;
  more: string;
  loadingMore: string;
  noScore: string;
  unsupported: string;
  empty: string;
  controls: {
    sortLabel: string;
    sorts: Record<StorylineSort, string>;
    activityLabel: string;
    activities: Record<StorylineActivity, string>;
    basis: (days: number) => string;
    recentNote: string;
    asOf: string;
    preparingMetadata: string;
    range: (first: string, last: string, span: string, days: string) => string;
    observedDays: (days: string) => string;
    noMatch: (topic: boolean) => string;
  };
  history: ScoreHistoryLabels;
  canonical: {
    counts: (source: string, active: string) => string;
    record: string;
    sourceRecord: string;
    sourceCount: (count: string) => string;
    sourceNotice: string;
    links: string;
    originals: string;
    originalScores: string;
    noAttributedScore: string;
    inheritedScores: string;
  };
  topic: Pick<StorylineTrendsCopy, "description" | "pick" | "count" | "searchLabel" | "searching" | "matches" | "noMatch" | "linked" | "more" | "loadingMore" | "unsupported" | "empty" | "history"> & {
    preparing: string;
    generated: string;
    refresh: string;
    members: string;
    shown: (count: string) => string;
    filter: string;
    all: string;
    kinds: Record<StorylineGroupKind, string>;
    contentEvidence: string;
    broadEvidence: string;
    memberHistory: { title: string; description: string };
    events: string;
    articleEvents: string;
    actor: string;
    articlePublished: string;
    sourceArticles: (count: string) => string;
    subtopics: string;
    eventCount: (count: string) => string;
    categories: Record<string, string>;
    groupMembers: (count: string) => string;
    covered: (count: string) => string;
    browseItems: (count: string) => string;
    moreMembers: string;
    loadingMembers: string;
    noMembers: string;
  };
};

export const storylineTrendsCopy: Record<Language, StorylineTrendsCopy> = {
  en: {
    refreshStatus: {
      failed: "Map refresh failed. Showing the last successful map and its timestamp below; the current data may be newer.",
      delayed: "Map refresh is delayed. Showing the last successful map, not a newly calculated result.",
      refreshing: "A new map is being calculated. The last successful map remains available.",
      unknown: "Refresh status could not be verified. The saved map is still available.",
    },
    periodLabel: "Trend period",
    live: "Live",
    week: "Last 7 days",
    month: "Last 30 days",
    title: "Storyline attention trends",
    modeLabel: "Storyline view",
    topicMode: "Topic trends",
    individualMode: "Individual storylines",
    description: "Choose a storyline observed in this period. The chart shows the last recorded score on each day with a record, in Korea Standard Time.",
    pick: "Storyline",
    count: (count) => `Storylines in this period · ${count}`,
    searchLabel: "Search titles or keywords",
    search: "Search",
    clear: "Clear search",
    searching: "Searching storylines…",
    matches: (count) => `Matching storylines · ${count}`,
    noMatch: "No storylines match this search.",
    linked: (count) => `Includes ${count} storylines linked through follow-up coverage.`,
    more: "Load more storylines",
    loadingMore: "Loading more storylines…",
    noScore: "No score recorded",
    unsupported: "This server does not yet provide attention trends by period.",
    empty: "There are no recorded storylines for this period.",
    controls: {
      sortLabel: "Storyline order",
      sorts: { default: "Default order", longest: "Longest span", recent: "Recently observed", most_days: "Most observed days" },
      activityLabel: "Observation filter",
      activities: { all: "All", recent: "Observed recently", multi_day: "Observed on multiple days" },
      basis: (days) => `Order and filters use map observations within the selected ${days} days.`,
      recentNote: "Observed recently means seen on the map within 24 hours of the reference time. Observed days may have gaps.",
      asOf: "Observation reference time",
      preparingMetadata: "Period records for some groups are being collected. They will count toward period order and the multiple-day filter when ready.",
      range: (first, last, span, days) => `${first} – ${last} · Observed on ${days} days across a ${span}-day span`,
      observedDays: (days) => `Observed on ${days} days`,
      noMatch: (topic) => topic ? "No groups match these filters." : "No storylines match these filters.",
    },
    canonical: {
      counts: (source, active) => `Original storylines ${source} → consolidated storylines ${active}`,
      record: "Consolidated event storyline",
      sourceRecord: "Preserved original",
      sourceCount: (count) => `${count} linked originals`,
      sourceNotice: "This is a preserved original record. Follow the related event storylines below.",
      links: "Related event storylines",
      originals: "Preserved originals and score records",
      originalScores: "View this original's score records",
      noAttributedScore: "No separate score can be attributed to this event yet. The original score records are preserved below.",
      inheritedScores: "Observed scores inherited from the original records",
    },
    history: {
      title: "Daily attention",
      unavailable: "There are no recorded scores for this storyline.",
      one: "There is one recorded day. The trend appears after two days have records.",
      records: "View daily records",
    },
    topic: {
      description: "Browse storylines by subject, recurring topic, article-based topic, or observation date. Topic charts use the last recorded member score of each day in Korea Standard Time.",
      pick: "Storyline groups",
      count: (count) => `Groups in this period · ${count}`,
      searchLabel: "Search groups or member storylines",
      searching: "Searching groups…",
      matches: (count) => `Matching groups · ${count}`,
      noMatch: "No groups match this search.",
      linked: (count) => `Includes ${count} storylines.`,
      more: "Load more groups",
      loadingMore: "Loading more groups…",
      unsupported: "Topic trends are unavailable on this server. You can still browse individual storylines.",
      empty: "There are no groups for this period.",
      preparing: "Topic trends are being prepared.",
      generated: "Topic data updated",
      refresh: "Refresh topic trends",
      members: "Member storylines",
      shown: (count) => `Showing ${count} members.`,
      filter: "Filter groups",
      all: "All groups",
      kinds: { recurring: "Recurring topics", content: "Article-based topics", category: "Subject categories", date: "By date" },
      contentEvidence: "Grouped using original article headlines and keywords from the linked issues.",
      broadEvidence: "Article summaries and text establish the shared topic. Related coverage of each event appears together below.",
      memberHistory: {
        title: "Daily attention across member storylines",
        description: "Each point shows the last score recorded among this topic’s storylines on that day in Korea Standard Time.",
      },
      events: "Events in this topic",
      articleEvents: "Article-based child storylines",
      actor: "Actor",
      articlePublished: "Article published",
      sourceArticles: (count) => `${count} source articles`,
      subtopics: "Subjects in this category",
      eventCount: (count) => `${count} events`,
      categories: {
        politics: "Politics and government", economy: "Economy and industry", society: "Society and incidents",
        international: "International affairs and security", technology: "Science and technology",
        "health-education": "Health and education", culture: "Culture and entertainment", sports: "Sports", environment: "Environment and weather",
      },
      groupMembers: (count) => `${count} storylines`,
      covered: (count) => `${count} storylines across all groups`,
      browseItems: (count) => `Topics and ungrouped items · ${count}`,
      moreMembers: "Load more members",
      loadingMembers: "Loading members…",
      noMembers: "No members match this search.",
      history: {
        title: "Daily topic attention",
        unavailable: "There are no recorded scores for this topic.",
        one: "There is one recorded day. The trend appears after two days have records.",
        records: "View daily records",
      },
    },
  },
  ko: {
    refreshStatus: {
      failed: "지도 갱신에 실패했습니다. 아래 시각에 완성된 마지막 정상 지도를 유지하고 있으며, 최신 수집 내용은 아직 반영되지 않았을 수 있습니다.",
      delayed: "지도 갱신이 지연되고 있습니다. 새 계산 결과가 아닌 마지막 정상 지도를 보여드립니다.",
      refreshing: "새 지도를 계산하고 있습니다. 완료될 때까지 마지막 정상 지도를 유지합니다.",
      unknown: "지도 갱신 상태를 확인하지 못했습니다. 저장된 지도는 계속 볼 수 있습니다.",
    },
    periodLabel: "트렌드 기간",
    live: "실시간",
    week: "주간 · 7일",
    month: "월간 · 30일",
    title: "스토리라인 관심도 추이",
    modeLabel: "스토리라인 보기 방식",
    topicMode: "주제 흐름",
    individualMode: "개별 스토리라인",
    description: "선택한 기간에 등장한 스토리라인을 고를 수 있어요. 한국 시간 기준으로 기록이 있는 날짜의 마지막 관심도를 보여 줘요.",
    pick: "스토리라인",
    count: (count) => `기간 내 스토리라인 ${count}개`,
    searchLabel: "스토리라인 제목·키워드 검색",
    search: "검색",
    clear: "검색 지우기",
    searching: "스토리라인을 검색하는 중…",
    matches: (count) => `검색 결과 ${count}개`,
    noMatch: "검색어와 맞는 스토리라인이 없어요.",
    linked: (count) => `후속보도로 이어진 스토리라인 ${count}개를 모아 보여 줘요.`,
    more: "스토리라인 더 보기",
    loadingMore: "스토리라인을 더 불러오는 중…",
    noScore: "점수 기록 없음",
    unsupported: "이 서버에서는 기간별 관심도 추이를 아직 제공하지 않아요.",
    empty: "선택한 기간에 기록된 스토리라인이 없어요.",
    controls: {
      sortLabel: "스토리라인 정렬",
      sorts: { default: "기본순", longest: "오래 이어진 순", recent: "최근 관측 순", most_days: "관측일 많은 순" },
      activityLabel: "관측 기록 필터",
      activities: { all: "전체", recent: "최근까지 관측", multi_day: "여러 날 관측" },
      basis: (days) => `정렬과 필터는 선택한 ${days}일 안의 지도 관측 기록을 기준으로 해요.`,
      recentNote: "최근까지 관측은 집계 시각 기준 24시간 안에 지도에서 관측된 흐름이에요. 관측하지 않은 날짜가 사이에 있을 수 있어요.",
      asOf: "관측 기준 시각",
      preparingMetadata: "일부 묶음의 기간 기록을 집계하고 있어요. 집계가 끝나면 기간 정렬과 여러 날 필터에 반영돼요.",
      range: (first, last, span, days) => `${first} – ${last} · ${span}일 기간 중 ${days}일 관측`,
      observedDays: (days) => `${days}일 관측`,
      noMatch: (topic) => topic ? "조건에 맞는 묶음이 없어요." : "조건에 맞는 스토리라인이 없어요.",
    },
    canonical: {
      counts: (source, active) => `원본 스토리라인 ${source}개 → 정리 후 ${active}개`,
      record: "사건별로 정리한 스토리라인",
      sourceRecord: "보존한 원본",
      sourceCount: (count) => `연결된 원본 ${count}개`,
      sourceNotice: "이전 스토리라인의 기록이에요. 현재 사건은 아래에서 이어 볼 수 있어요.",
      links: "연결된 대표 스토리라인",
      originals: "보존한 원본과 점수 기록",
      originalScores: "이 원본의 점수 기록 보기",
      noAttributedScore: "이 사건에 따로 귀속할 수 있는 점수 기록은 아직 없어요. 아래 원본별 기록을 확인해 주세요.",
      inheritedScores: "원본에서 승계한 관측 점수",
    },
    history: {
      title: "날짜별 관심도",
      unavailable: "이 스토리라인의 관심도 기록이 없어요.",
      one: "기록이 있는 날짜가 하루예요. 이틀 이상부터 추이를 볼 수 있어요.",
      records: "날짜별 기록 보기",
    },
    topic: {
      description: "선택한 기간의 스토리라인을 분야, 반복 주제, 기사 기반 주제, 관측 날짜별로 볼 수 있어요. 주제 그래프는 한국 시간 기준 날짜별로 마지막에 기록된 관심도를 보여 줘요.",
      pick: "스토리라인 묶음",
      count: (count) => `기간 내 묶음 ${count}개`,
      searchLabel: "묶음·구성 스토리라인 검색",
      searching: "묶음을 검색하는 중…",
      matches: (count) => `묶음 검색 결과 ${count}개`,
      noMatch: "검색어와 맞는 묶음이 없어요.",
      linked: (count) => `스토리라인 ${count}개가 포함돼 있어요.`,
      more: "묶음 더 보기",
      loadingMore: "묶음을 더 불러오는 중…",
      unsupported: "이 서버에서는 주제 흐름을 아직 제공하지 않아요. 개별 스토리라인은 볼 수 있어요.",
      empty: "선택한 기간에 묶음이 없어요.",
      preparing: "주제 흐름을 준비하고 있어요.",
      generated: "주제 집계 시각",
      refresh: "주제 흐름 새로 고침",
      members: "구성 스토리라인",
      shown: (count) => `구성 스토리라인 ${count}개를 표시했어요.`,
      filter: "묶음 유형 필터",
      all: "전체 묶음",
      kinds: { recurring: "반복 주제", content: "기사 기반 주제", category: "분야별", date: "날짜별 미분류" },
      contentEvidence: "원문 기사 제목과 연결된 이슈의 키워드를 바탕으로 묶었어요.",
      broadEvidence: "기사 요약과 본문에서 공통 주제를 찾았어요. 각 사건 아래에 관련 스토리라인을 표시해요.",
      memberHistory: {
        title: "구성 스토리라인의 날짜별 관심도",
        description: "한국 시간 기준으로 날짜마다 이 주제의 구성 스토리라인에서 마지막으로 기록된 관심도를 보여 줘요.",
      },
      events: "주제에 포함된 사건",
      articleEvents: "기사별 하위 스토리라인",
      actor: "주체",
      articlePublished: "기사 발행",
      sourceArticles: (count) => `근거 기사 ${count}개`,
      subtopics: "분야 안의 세부 주제",
      eventCount: (count) => `사건 ${count}개`,
      categories: {
        politics: "정치·행정", economy: "경제·산업", society: "사회·사건", international: "국제·안보", technology: "과학·기술",
        "health-education": "보건·교육", culture: "문화·연예", sports: "스포츠", environment: "환경·기상",
      },
      groupMembers: (count) => `스토리라인 ${count}개`,
      covered: (count) => `전체 묶음에 스토리라인 ${count}개`,
      browseItems: (count) => `주제와 미분류 항목 ${count}개`,
      moreMembers: "구성 스토리라인 더 보기",
      loadingMembers: "구성 스토리라인을 불러오는 중…",
      noMembers: "검색어와 맞는 구성 스토리라인이 없어요.",
      history: {
        title: "날짜별 주제 관심도",
        unavailable: "이 주제의 관심도 기록이 없어요.",
        one: "기록이 있는 날짜가 하루예요. 이틀 이상부터 추이를 볼 수 있어요.",
        records: "날짜별 기록 보기",
      },
    },
  },
  ja: {
    refreshStatus: {
      failed: "マップの更新に失敗しました。下記の時刻に完成した最後のマップを表示しています。最新の収集内容は未反映の可能性があります。",
      delayed: "マップの更新が遅れています。新しい計算結果ではなく、最後に完成したマップを表示しています。",
      refreshing: "新しいマップを計算中です。完了するまで最後に完成したマップを表示します。",
      unknown: "更新状況を確認できませんでした。保存済みのマップは引き続き表示できます。",
    },
    periodLabel: "トレンドの期間",
    live: "リアルタイム",
    week: "直近7日間",
    month: "直近30日間",
    title: "ストーリーラインの注目度の推移",
    modeLabel: "ストーリーラインの表示方法",
    topicMode: "テーマの動き",
    individualMode: "個別のストーリーライン",
    description: "選択した期間に観測されたストーリーラインを選べます。記録がある日ごとに、韓国標準時で最後に記録された注目度を表示します。",
    pick: "ストーリーライン",
    count: (count) => `期間内のストーリーライン ${count}件`,
    searchLabel: "タイトルやキーワードを検索",
    search: "検索",
    clear: "検索をクリア",
    searching: "ストーリーラインを検索中…",
    matches: (count) => `検索結果 ${count}件`,
    noMatch: "検索に一致するストーリーラインがありません。",
    linked: (count) => `続報でつながった${count}件のストーリーラインをまとめて表示します。`,
    more: "ストーリーラインをさらに表示",
    loadingMore: "ストーリーラインを読み込み中…",
    noScore: "スコアの記録なし",
    unsupported: "このサーバーは期間別の注目度の推移をまだ提供していません。",
    empty: "選択した期間に記録されたストーリーラインはありません。",
    controls: {
      sortLabel: "ストーリーラインの並び順",
      sorts: { default: "標準順", longest: "観測期間が長い順", recent: "最近観測された順", most_days: "観測日数が多い順" },
      activityLabel: "観測記録の絞り込み",
      activities: { all: "すべて", recent: "最近も観測", multi_day: "複数日に観測" },
      basis: (days) => `並び順と絞り込みは、選択した${days}日間の地図の観測記録に基づきます。`,
      recentNote: "最近も観測は、基準時刻から24時間以内に地図で観測された流れです。観測されない日が間に入ることがあります。",
      asOf: "観測の基準時刻",
      preparingMetadata: "一部のグループの期間記録を集計しています。完了すると期間の並び順と複数日の絞り込みに反映されます。",
      range: (first, last, span, days) => `${first} – ${last} · ${span}日間のうち${days}日に観測`,
      observedDays: (days) => `${days}日に観測`,
      noMatch: (topic) => topic ? "条件に合うグループがありません。" : "条件に合うストーリーラインがありません。",
    },
    canonical: {
      counts: (source, active) => `元のストーリーライン ${source}件 → 整理後 ${active}件`,
      record: "出来事ごとに整理したストーリーライン",
      sourceRecord: "保存された元の記録",
      sourceCount: (count) => `関連する元の記録 ${count}件`,
      sourceNotice: "これは保存された元の記録です。現在の出来事は以下から確認できます。",
      links: "関連する代表ストーリーライン",
      originals: "保存された元の記録とスコア",
      originalScores: "この元の記録のスコアを見る",
      noAttributedScore: "この出来事に個別に対応するスコアはまだありません。元の記録を以下で確認できます。",
      inheritedScores: "元の記録から引き継いだ観測スコア",
    },
    history: {
      title: "日ごとの注目度",
      unavailable: "このストーリーラインの注目度の記録はありません。",
      one: "記録がある日は1日です。2日以上の記録がそろうと推移を確認できます。",
      records: "日ごとの記録を見る",
    },
    topic: {
      description: "選択した期間のストーリーラインを分野、繰り返し登場したテーマ、記事をもとにしたテーマ、観測日ごとに確認できます。テーマのグラフは、韓国標準時でその日に最後に記録された注目度を表示します。",
      pick: "ストーリーラインのグループ",
      count: (count) => `期間内のグループ ${count}件`,
      searchLabel: "グループや構成ストーリーラインを検索",
      searching: "グループを検索中…",
      matches: (count) => `グループの検索結果 ${count}件`,
      noMatch: "検索に一致するグループがありません。",
      linked: (count) => `${count}件のストーリーラインが含まれています。`,
      more: "グループをさらに表示",
      loadingMore: "グループを読み込み中…",
      unsupported: "このサーバーではテーマの動きをまだ表示できません。個別のストーリーラインは確認できます。",
      empty: "選択した期間にグループはありません。",
      preparing: "テーマの動きを準備しています。",
      generated: "テーマの集計時刻",
      refresh: "テーマの動きを更新",
      members: "構成ストーリーライン",
      shown: (count) => `構成ストーリーラインを${count}件表示しています。`,
      filter: "グループを絞り込む",
      all: "すべてのグループ",
      kinds: { recurring: "繰り返し登場したテーマ", content: "記事をもとにしたテーマ", category: "分野別", date: "日付別・未分類" },
      contentEvidence: "元の記事の見出しと、関連するイシューのキーワードをもとにまとめています。",
      broadEvidence: "記事の要約と本文から共通のテーマを見つけ、出来事ごとに関連するストーリーラインを表示しています。",
      memberHistory: {
        title: "構成ストーリーラインの日別注目度",
        description: "各日の点は、韓国標準時でその日にこのテーマの構成ストーリーラインの中で最後に記録された注目度を示します。",
      },
      events: "テーマに含まれる出来事",
      articleEvents: "記事ごとの下位ストーリーライン",
      actor: "主体",
      articlePublished: "記事公開",
      sourceArticles: (count) => `根拠となる記事 ${count}件`,
      subtopics: "分野内の詳しいテーマ",
      eventCount: (count) => `出来事 ${count}件`,
      categories: {
        politics: "政治・行政", economy: "経済・産業", society: "社会・事件", international: "国際・安全保障", technology: "科学・技術",
        "health-education": "保健・教育", culture: "文化・芸能", sports: "スポーツ", environment: "環境・気象",
      },
      groupMembers: (count) => `ストーリーライン ${count}件`,
      covered: (count) => `全グループのストーリーライン ${count}件`,
      browseItems: (count) => `テーマと未分類の項目 ${count}件`,
      moreMembers: "構成ストーリーラインをさらに表示",
      loadingMembers: "構成ストーリーラインを読み込み中…",
      noMembers: "検索に一致する構成ストーリーラインがありません。",
      history: {
        title: "日ごとのテーマの注目度",
        unavailable: "このテーマの注目度の記録はありません。",
        one: "記録がある日は1日です。2日以上の記録がそろうと推移を確認できます。",
        records: "日ごとの記録を見る",
      },
    },
  },
};

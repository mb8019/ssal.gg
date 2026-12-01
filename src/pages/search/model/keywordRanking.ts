import { cleanKeyword, displayKeyword, isNoiseKeyword, keywordIdentity } from "@/lib/keywords";

/** 하루 이슈 가운데 낱말을 셀 이슈 수. 서버가 기간 지도에 주는 최대치다(2026-11-18에 1,000을 물으니 500개가 왔다). */
export const KEYWORD_ISSUES = 500;

/** 검색 화면에 늘어놓는 낱말 수. */
export const KEYWORD_COUNT = 10;

const DAY = 24 * 3600_000;

/**
 * 하루가 끝난 뒤 이만큼 더 기다렸다가 그날을 센다. 수집기는 10분마다 돌아서, 마지막 수집이 보관함에 들어갈 틈을 둔다.
 */
export const SETTLE_MS = 10 * 60_000;

/**
 * 순위를 셀 날("2026-11-17"). 서버는 하루를 세계 표준시로 끊으므로(issueMap/model/mapPeriod.ts), 다 끝난 가장 최근의
 * 세계 표준시 하루다. 모든 사람이 같은 날을 물어 같은 순위를 보고, 그 하루가 끝날 때마다(한국 시각 오전 9시 10분) 바뀐다.
 */
export const rankingDay = (now: number) => new Date(now - SETTLE_MS - DAY).toISOString().slice(0, 10);

/** 다음 날로 넘어가는 때(밀리초). 화면을 열어 둔 채 그때가 지나면 새 순위를 묻는다. */
export const nextRankingChange = (now: number) => {
  const settled = now - SETTLE_MS;
  return settled - (settled % DAY) + DAY + SETTLE_MS;
};

/**
 * 두 낱말이 붙은 기사가 서로 이만큼 겹치면 같은 사건의 낱말로 보고 한 칸으로 묶는다(겹친 기사 ÷ 둘 중 하나에라도 붙은 기사).
 * 한쪽이 다른 쪽에 들어가기만 하는 것으로는 묶지 않는다. 그래야 "AI"처럼 넓은 낱말이 "부정행위" 같은 사건 낱말을 삼키지 않는다.
 * 2026-11-24에 11/17·11/20~23의 실제 하루치로 견주어 정했다(11/23의 최교진·교육부·교육부장관이 3~5위를 차지하던 것).
 */
export const SAME_STORY = 0.6;

/** 묶음의 이름이 될 낱말은 기사의 이만큼이 그 사건이어야 한다. "대통령"보다 "최교진"이 그 사건을 가리킨다. */
export const MOSTLY_THIS_STORY = 0.8;

/** related: 같은 사건이라 이 칸에 함께 묶은 낱말. 그 사건을 더 잘 가리키는 낱말부터. */
export type RankedKeyword = { word: string; articles: number; issues: number; related: string[] };

type Tallied = { word: string; articles: number; issues: number; members: number[] };
type StoryGroup = { members: Tallied[]; centers: Tallied[]; support: Map<number, number> };

/**
 * 하루치 이슈에서 많이 나온 낱말. 그 낱말이 붙은 이슈의 기사 수를 더해 많은 순으로 늘어놓는다.
 *
 * - 낱말은 순위·지도 화면과 같은 손질을 거친다(매체 이름·날짜·서술어 조각은 빼고, 나라 이름은 한국어로, "korea"와
 *   "한국"은 한 낱말).
 * - 한 이슈에 같은 낱말이 두 번 있어도 한 번만 센다.
 * - 같은 사건의 낱말은 한 칸으로 묶는다(SAME_STORY). 모든 낱말과 직접 겹치는 대표가 있어야 한다.
 *   예전에는 꼭 같은 이슈들에서만 나온 낱말(배정혜 · 창작춤 · 선구자)만 묶어, 조금씩 다른 이슈에 붙은 최교진 · 교육부 ·
 *   교육부장관이 순위를 셋이나 차지했다. 묶여서 빈 자리는 다음 낱말이 채운다.
 * - 칸의 이름과 수: 모든 구성원과 직접 겹치는 대표 후보 중 기사 대부분(MOSTLY_THIS_STORY)이 그 사건인 낱말을 우선한다. 없으면
 *   기사가 가장 많은 낱말. 수는 그 이름 낱말의 기사 수이고, 누르면 그 낱말로 찾는다.
 * - 기사 수가 같으면 더 많은 이슈에 나온 낱말이, 그것도 같으면 먼저 나온 낱말이 앞선다.
 */
export const rankKeywords = (
  issues: readonly { keywords: readonly string[]; item_count: number }[],
  count = KEYWORD_COUNT,
): RankedKeyword[] => {
  const articlesOf = issues.map(({ item_count }) => (Number.isFinite(item_count) && item_count > 0 ? item_count : 0));
  const tally = new Map<string, Tallied>();

  issues.forEach((issue, index) => {
    if (articlesOf[index] === 0) return;
    const counted = new Set<string>();
    for (const raw of issue.keywords) {
      const clean = cleanKeyword(raw);
      if (!clean || isNoiseKeyword(clean)) continue;
      const word = displayKeyword(clean);
      const key = keywordIdentity(word);
      if (counted.has(key)) continue;
      counted.add(key);
      const entry = tally.get(key) ?? { word, articles: 0, issues: 0, members: [] };
      entry.articles += articlesOf[index];
      entry.issues += 1;
      entry.members.push(index);
      tally.set(key, entry);
    }
  });

  // Map은 넣은 차례를 지키고 sort는 안정적이라, 같은 수끼리는 먼저 나온 낱말이 앞에 남는다.
  // Limit display rows only after grouping: many raw aliases can collapse below ten stories.
  const ranked = [...tally.values()].sort((a, b) => b.articles - a.articles || b.issues - a.issues);
  const issueSets = new Map(ranked.map((word) => [word, new Set(word.members)]));
  const sameStory = (a: Tallied, b: Tallied) => {
    if (Math.min(a.articles, b.articles) / Math.max(a.articles, b.articles) < SAME_STORY) return false;
    const [smaller, larger] = a.members.length <= b.members.length ? [a, b] : [b, a];
    const other = issueSets.get(larger)!;
    let both = 0;
    for (const index of smaller.members) if (other.has(index)) both += articlesOf[index];
    return both / (a.articles + b.articles - both) >= SAME_STORY;
  };

  const groups: StoryGroup[] = [];
  const groupsByIssue = new Map<number, Set<number>>();
  for (const word of ranked) {
    // Disjoint groups cannot match. The reverse index avoids comparing every keyword pair.
    const candidates = new Set<number>();
    for (const index of word.members) {
      for (const id of groupsByIssue.get(index) ?? []) candidates.add(id);
    }
    let selected: number | undefined;
    for (const id of [...candidates].sort((a, b) => a - b)) {
      const group = groups[id];
      // Keep only centers that directly cover EVERY member, including this new word.
      // A new word may itself become the center, but a chain alone never suffices.
      const centers = group.centers.filter((center) => sameStory(word, center));
      if (group.members.every((member) => sameStory(word, member))) centers.push(word);
      if (centers.length === 0) continue;
      group.centers = centers;
      selected = id;
      break;
    }
    if (selected === undefined) {
      selected = groups.length;
      groups.push({ members: [], centers: [word], support: new Map() });
    }
    const group = groups[selected];
    group.members.push(word);
    for (const index of word.members) {
      group.support.set(index, (group.support.get(index) ?? 0) + 1);
      const ids = groupsByIssue.get(index) ?? new Set<number>();
      ids.add(selected);
      groupsByIssue.set(index, ids);
    }
  }

  return groups
    .map(({ members, centers, support }) => {
      // 기사 가운데 묶음의 다른 낱말과 함께 나온 몫. 혼자인 낱말은 온전히 제 사건이다.
      const inStory = (word: Tallied) => {
        if (members.length === 1) return 1;
        let shared = 0;
        for (const index of word.members) if ((support.get(index) ?? 0) > 1) shared += articlesOf[index];
        return shared / word.articles;
      };
      // 묶음은 기사가 많은 순으로 들어 있다. 그 사건인 낱말을 앞에, 넓은 낱말을 뒤에 둔다.
      const mostly = members.filter((word) => inStory(word) >= MOSTLY_THIS_STORY);
      const mostlySet = new Set(mostly);
      const ordered = [...mostly, ...members.filter((word) => !mostlySet.has(word))];
      const centerSet = new Set(centers);
      const name = ordered.find((word) => centerSet.has(word))!;
      return { name, related: ordered.filter((word) => word !== name).map(({ word }) => word) };
    })
    .sort((a, b) => b.name.articles - a.name.articles || b.name.issues - a.name.issues)
    .slice(0, count)
    .map(({ name, related }) => ({ word: name.word, articles: name.articles, issues: name.issues, related }));
};

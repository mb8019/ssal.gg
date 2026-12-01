/**
 * 트렌드 이슈의 한 줄 요약(issue_brief.summary)을 읽어 낸 것.
 *
 * 서버(ssal/services/trend_monitor.py)는 이 요약을 영어 틀에 숫자를 넣어 만들고 ". "로 잇는다.
 *   "13 linked items across 10 sources. centered on china, korea, usa. with 60 additional related materials from deep
 *    exploration. 6 of them already include text previews. while title sentiment currently looks negative."
 * 틀을 알아볼 수 있으면 고른 언어로 다시 쓰고, 알아볼 수 없으면 받은 그대로 보여 준다.
 *
 * 끝의 "제목 분위기" 조각은 다시 쓸 때 뺀다. 분위기는 실제 결과로 확인되기 전까지 보여 주지 않는 추정이라
 * (model/assessmentStatus.ts), 요약 한 줄에서만 새어 나오면 평가 칸에서 가린 것이 소용없다.
 */
export type IssueBrief = {
  items: number;
  sources: number;
  /** 서버가 고른 중심 낱말(최대 셋). 서버가 적은 그대로다. */
  keywords: string | null;
  /** 더 찾아본 관련 자료 수와, 그중 본문 미리보기가 있는 수. */
  explored: { materials: number; previews: number | null } | null;
  /** 더 찾아본 자료는 없지만 뉴스 보도가 모이고 있는지. */
  newsForming: boolean;
};

const BRIEF = new RegExp(
  "^(\\d+) linked items across (\\d+) sources"
  // 중심 낱말에는 마침표가 들어가지 않는다. 마침표까지 삼키게 두면 뒤에 새로 붙은 모르는 조각이 낱말인 척 섞여 나온다.
  + "(?:\\. centered on ([^.]+?))?"
  + "(?:\\. with (\\d+) additional related materials from deep exploration(?:\\. (\\d+) of them already include text previews)?"
  + "|\\. (with news coverage already forming around the issue))?"
  + "(?:\\. while title sentiment currently looks [a-z_]+)?\\.$",
);

export const readIssueBrief = (summary: string): IssueBrief | null => {
  const match = BRIEF.exec(summary.trim());
  if (!match) return null;
  const [, items, sources, keywords, materials, previews, forming] = match;
  return {
    items: Number(items),
    sources: Number(sources),
    keywords: keywords ?? null,
    explored: materials ? { materials: Number(materials), previews: previews ? Number(previews) : null } : null,
    newsForming: Boolean(forming),
  };
};

import { uniqueArticles } from "@/lib/articles";
import { isNoiseKeyword } from "@/lib/keywords";
import { timeOf } from "@/lib/time";

import type { TrendMember } from "./liveTrends.types";

/** 사건 설명에 쓰는 기사 한 건. 설명의 줄마다 이 기사로 이어진다. */
export type EventArticle = { title: string; url: string; source: string; time: string };

export type EventUpdate = { article: EventArticle; newWords: string[] };

/**
 * 이슈 화면 맨 위의 사건 설명. "무슨 일인가(처음 보도) → 새로 나온 내용(뒤이은 보도) → 근거 기사" 순서다.
 * 2026-11-10 팀 요청: "통계 설명보다 사건 설명을 먼저. 근거 없는 요약은 만들지 않고 해당 기사로 연결".
 */
export type EventSummary = { first: EventArticle; updates: EventUpdate[]; evidence: number };

/** 새로 나온 내용에 적을 기사 수와, 기사마다 적을 새 낱말 수. */
export const EVENT_UPDATES = 3;
export const NEW_WORDS = 3;

/** 맨 앞의 말머리("[속보]", "【단독】"). */
const TAG = /^\s*[[(（【][^\])）】]{1,8}[\])）】]\s*/;
/** 어디에 있든 내용이 아닌 꼬리표("(종합)", "[2보]", "(사진)"). 2026-11-10 순위에서 "(종합)"이 새 낱말로 나왔다. */
const LABEL = /[[(（【]\s*(속보|단독|종합|\d+보|사진|영상|포토|르포|인터뷰|전문|현장|기획|사설|칼럼|그래픽)\s*[\])）】]/g;
/** 낱말 사이의 부호. 말줄임표는 여러 모양으로 온다("…", "⋯", "‥", "···"). */
const SPLIT = /[\s,·…⋯‥"'“”‘’|/!?~<>《》「」『』:;()[\]{}]+/;
/**
 * 낱말 끝에 붙어 같은 낱말을 다르게 보이게 하는 토씨("김포서"와 "김포"). 세 글자 이상일 때만 떼어 견주고, 화면에는
 * 제목에 쓰인 그대로 적는다. "의"는 넣지 않는다. 회의·합의·논의처럼 "의"로 끝나는 명사가 많다.
 */
const PARTICLE = /(에서|으로|에게|까지|부터|이라|라고|하며|했다|한다|에|을|를|은|는|이|가|와|과|도|만|서|로)$/;

/**
 * 제목의 낱말. 견줄 때 쓰는 모양(토씨를 뗀 것)에서 제목에 쓰인 모양으로. 말머리("[속보]")·꼬리표("(종합)")·부호를
 * 떼고, 숫자와 조각("인정한")은 뺀다. 토씨를 떼고 한 글자만 남으면("쪽으로" → "쪽") 말을 잇는 조각이라 뺀다.
 */
export const titleWords = (title: string) => {
  const words = new Map<string, string>();
  for (const raw of title.replace(TAG, "").replace(LABEL, " ").split(SPLIT)) {
    const key = raw.length > 2 ? raw.replace(PARTICLE, "") : raw;
    if (key.length < 2 || /^\d+$/.test(key) || isNoiseKeyword(key) || words.has(key)) continue;
    words.set(key, raw);
  }
  return words;
};

const readable = (item: TrendMember): EventArticle | null => (/^https?:\/\//i.test(item.url ?? "") && item.title
  ? { title: item.title, url: item.url, source: item.publisher_name || item.source_name || "", time: item.published_at }
  : null);

/**
 * 기사만으로 사건을 설명한다. 서버의 요약은 "기사 10건, 출처 8곳"처럼 수를 세는 글이라 쓰지 않고, 본문 앞부분은
 * 사진 설명·메뉴·다른 기사가 섞여 와(2026-11-10 순위에서 확인) 옮겨 적지 않는다. 기사 제목만 쓰고 줄마다 그 기사로 잇는다.
 *
 * - 처음 보도: 가장 먼저 나온 기사.
 * - 새로 나온 내용: 앞서 나온 기사들의 제목에 없던 낱말이 처음 나온 뒤이은 기사. 가장 최근 것부터 몇 건.
 * - 근거 기사: 설명에 쓴 기사를 포함한 이 이슈의 기사 수(같은 기사는 한 번).
 *
 * 웹 주소가 있는 기사가 하나도 없으면 설명하지 않는다(null). 이을 기사가 없는 요약은 만들지 않는다.
 */
export const eventSummary = (items: TrendMember[]): EventSummary | null => {
  const articles = uniqueArticles(
    items.map(readable).filter((article): article is EventArticle => article !== null),
    (article) => ({ url: article.url, source: article.source, title: article.title }),
  ).sort((a, b) => timeOf(a.time) - timeOf(b.time));
  if (articles.length === 0) return null;

  const [first, ...later] = articles;
  const seen = new Set(titleWords(first.title).keys());
  const updates: EventUpdate[] = [];
  for (const article of later) {
    const fresh = [...titleWords(article.title)].filter(([key]) => !seen.has(key));
    fresh.forEach(([key]) => seen.add(key));
    if (fresh.length > 0 && timeOf(article.time) > timeOf(first.time)) {
      updates.push({ article, newWords: fresh.slice(0, NEW_WORDS).map(([, word]) => word) });
    }
  }

  return { first, updates: updates.slice(-EVENT_UPDATES).reverse(), evidence: articles.length };
};

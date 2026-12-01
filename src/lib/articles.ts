/** 기사 한 건이 같은 기사인지 가릴 때 보는 값. */
export type ArticleIdentity = { url: string; source: string; title: string };

/**
 * 매체 이름에서 수집 경로의 흔적을 뗀다. 같은 매체가 들어온 길에 따라 다른 이름으로 온다.
 * "한겨레 RSS" → "한겨레", "Daum | 연합뉴스" → "연합뉴스", "SBS 뉴스 RSS" → "SBS", "www.imaeil.com" → "imaeil.com".
 * 띄어 쓴 "뉴스"만 뗀다. "연합뉴스", "노컷뉴스"는 그것이 이름이다.
 */
const outletOf = (source: string) => source
  .trim()
  .replace(/^www\./i, "")
  .replace(/^(daum|naver)\s*\|\s*/i, "")
  .replace(/\s+RSS$/i, "")
  .replace(/\s+(뉴스|news)$/i, "")
  .trim();

/**
 * 주소에서 같은 글을 달리 적은 부분을 뗀다. 같은 글이 수집 경로에 따라 http와 https, www가 붙은 것과 아닌 것,
 * 경로 끝에 /가 있는 것과 없는 것으로 온다("…/board/view?id=1"과 "…/board/view/?id=1").
 */
const addressOf = (url: string) => url
  .trim()
  .replace(/^https?:\/\//i, "")
  .replace(/^www\./i, "")
  .replace(/\/(?=[?#]|$)/, "");

/**
 * 어느 매체인지 알려 주지 않는 이름. 포털의 묶음("Daum Society", "Naver Ranking News")이나 주소뿐인 것
 * ("nocutnews.co.kr")이다. 이런 이름으로 온 기사는 다른 매체 이름으로 한 번 더 들어와 있곤 하다.
 */
const isUnnamed = (outlet: string) => (
  outlet === "" || /^(daum|naver)\b/i.test(outlet) || /^[\w-]+(\.[\w-]+)+$/.test(outlet)
);

/** "부고", "인사"처럼 짧은 제목은 서로 다른 기사끼리도 겹친다. 제목만으로 같은 기사라고 보려면 이만큼은 길어야 한다. */
const TITLE_ALONE_LENGTH = 10;

/**
 * 같은 기사가 여러 수집 경로로 두 번 들어오기도 한다. 다음이면 한 번만 남긴다.
 *
 * - 주소가 같다. 같은 글을 달리 적은 주소(http와 https, 끝의 /)도 같은 주소로 본다.
 * - 같은 매체의 같은 제목이다. 매체 이름은 들어온 길의 흔적을 떼고 견준다("한겨레"와 "한겨레 RSS",
 *   "연합뉴스"와 "Daum | 연합뉴스").
 * - 제목이 같고 한쪽이 매체를 알려 주지 않는 이름이다("YTN"과 "Naver Ranking News", "노컷뉴스"와
 *   "nocutnews.co.kr"). 이때는 매체 이름을 아는 쪽을 남긴다.
 *
 * 서로 다른 매체가 같은 제목으로 낸 기사(통신사 기사를 받아 실은 것)는 매체가 다르므로 둘 다 둔다.
 * 새 기사가 앞에 오게 늘어놓은 뒤 부르면 남는 쪽이 최근 것이다.
 * 검색의 뉴스 목록, 이슈 지도와 타임라인의 기사 목록, 실시간 트렌드의 이슈 화면이 같은 규칙을 쓴다.
 */
export const uniqueArticles = <T>(items: T[], identity: (item: T) => ArticleIdentity): T[] => {
  const kept: T[] = [];
  const seen = new Set<string>();
  /** 그 제목으로 처음 남긴 것의 자리와, 그것이 매체 이름을 아는 것인지. */
  const byTitle = new Map<string, { at: number; named: boolean }>();

  for (const item of items) {
    const { url, source, title } = identity(item);
    const name = title.trim();
    const outlet = outletOf(source);
    const keys = [addressOf(url), `${outlet}\n${name}`];
    if (keys.some((key) => seen.has(key))) continue;
    keys.forEach((key) => seen.add(key));

    const named = !isUnnamed(outlet);
    const first = name.length >= TITLE_ALONE_LENGTH ? byTitle.get(name) : undefined;
    if (first && !(named && first.named)) {
      // 같은 기사가 다른 길로 들어온 것이다. 지금 것이 매체 이름을 알면 앞서 남긴 자리에 이것을 둔다.
      if (named) {
        kept[first.at] = item;
        first.named = true;
      }
      continue;
    }
    if (!first && name.length >= TITLE_ALONE_LENGTH) byTitle.set(name, { at: kept.length, named });
    kept.push(item);
  }

  return kept;
};

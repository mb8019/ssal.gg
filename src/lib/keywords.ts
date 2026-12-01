/**
 * 서버가 제목을 잘라 만든 낱말에서, 무슨 이슈인지 알려 주지 않는 조각을 가린다. 실시간 트렌드와 이슈 지도가 함께 쓴다.
 *
 * 서버는 낱말을 띄어쓰기로 자르므로 "마셨는데", "봐줬다" 같은 서술어 조각과 "21일자" 같은 날짜 조각이 섞여 온다.
 * 명사가 거의 끝나지 않는 모양만 골라 뺀다. "~고", "~한"처럼 명사도 흔히 끝나는 글자(사고, 북한)는 건드리지 않는다.
 */

/** "21일자", "9월", "월요일" 같은 날짜 조각. */
const DATE_PIECE = /^(\d+(일자|일|월|년)?|[월화수목금토일]요일)$/;

/** 명사가 거의 끝나지 않는 어미. "~다고", "~라고"는 남의 말을 옮기는 끝이고 "~씩"은 수를 나누는 끝이다. */
const PREDICATE_ENDING = /(는데|네요|으며|한다|된다|하는|하며|되는|겠다|습니다|해요|되|다고|라고|씩)$/;
const INFLECTED_ENDING = /(려진|어진|쳐진|두른|나선다|나오자|취득해)$/;

/** 끝에서 두 번째 글자의 받침이 ㅆ인지. "했다", "줬다", "였다"처럼 지난 일을 말하는 끝이다. */
const hasSsangSiotFinal = (syllable: string) => {
  const code = syllable.charCodeAt(0) - 0xac00;
  return code >= 0 && code < 11172 && code % 28 === 20;
};

/**
 * 제목에서 앞뒤 말을 잇기만 하는 흔한 말. "~을 앞두고", "~를 위해"처럼 쓰여 무슨 이슈인지는 말해 주지 않는다.
 * 끝 글자로 가리면 "사고", "북한" 같은 명사까지 빠지므로, 자주 나오는 것만 통째로 적는다.
 */
const CONNECTIVES = new Set([
  "앞두고", "두고", "위해", "위한", "대해", "대한", "통해", "통한", "따라", "따른", "향해", "향한", "맞아", "넘어",
]);

/**
 * 끝 모양으로는 명사와 가를 수 없지만 제목에서 자주 잘려 나오는 서술어·부사어 조각. 2026-11-07 이슈 지도의 묶음 이름과
 * 스토리라인 이름·공통 낱말에 실제로 나왔다("연평부대 · 기울일 관련 흐름", "나타난", "인근서"). "~난"(자금난),
 * "~일"(선거일), "~서"(보고서)는 명사도 흔히 끝나는 모양이라 끝 글자로 가리지 않고 이 목록에만 적는다.
 */
const KNOWN_PIECES = new Set([
  "나타난", "드러난", "벌어진", "알려진", "밝혀진", "불거진", "쏟아진", "이어진", "잇따른", "엇갈린", "숨진", "다친",
  "떠난", "남긴", "기울일", "만에", "인근서", "부근서", "현장서",
  // 2026-11-09 홈의 "지금 뜨는 낱말"과 지도·주간 트렌드의 이름에 나온 조각("#훌륭한", "살해한", "China · 다투다", "없어 · 인명피해").
  "훌륭한", "인정한", "신비한", "살해한", "다투다", "없어", "있어", "없다", "있다", "같은", "놀라운",
]);

export const isPredicatePiece = (word: string) => (
  CONNECTIVES.has(word)
  || KNOWN_PIECES.has(word)
  || PREDICATE_ENDING.test(word)
  || (word.length >= 3 && INFLECTED_ENDING.test(word))
  // "철회하라"처럼 시키는 끝. 세 글자 이하는 "사하라" 같은 이름일 수 있어 두지 않는다.
  || (word.length >= 4 && word.endsWith("하라"))
  || (word.length >= 2 && word.endsWith("다") && hasSsangSiotFinal(word[word.length - 2]))
);

/**
 * 언론사 이름. 이슈 지도는 이슈마다 어느 매체가 다뤘는지 알려 주지 않아서, 키워드에 섞인 매체 이름을 이 목록으로 가린다.
 * 2026-09-22 서버의 순위·타임라인 응답에 출처로 나온 이름에서 뽑았다(대소문자 구분 없이 통째로 같을 때만).
 */
const KNOWN_OUTLETS = new Set([
  "연합뉴스", "연합뉴스tv", "연합인포맥스", "뉴스1", "뉴시스", "노컷뉴스", "오마이뉴스", "프레시안", "한겨레",
  "경향신문", "조선일보", "중앙일보", "동아일보", "한국일보", "국민일보", "서울신문", "세계일보", "문화일보", "매일신문",
  "매일경제", "한국경제", "한국경제tv", "서울경제", "머니투데이", "아시아경제", "헤럴드경제", "파이낸셜뉴스", "아주경제",
  "이데일리", "이투데이", "데일리안", "뉴데일리", "디지털데일리", "디지털타임스", "전자신문", "지디넷코리아", "블로터",
  "조선비즈", "주간조선", "쿠키뉴스", "더팩트", "시사저널", "에너지경제", "여성신문", "조세일보", "미디어펜", "뉴스핌",
  "텐아시아", "국제신문", "부산일보", "대전일보", "경기일보", "경북도민일보", "경북매일",
  "스포츠조선", "스포츠동아", "스포츠서울", "일간스포츠",
  "ytn", "kbs", "mbc", "sbs", "jtbc", "mbn", "채널a", "tv조선",
]);

export const isOutletName = (word: string) => KNOWN_OUTLETS.has(word.trim().toLowerCase());

export const isNoiseKeyword = (word: string) => DATE_PIECE.test(word) || isPredicatePiece(word) || isOutletName(word);

/**
 * 제목 끝에 붙은 매체 이름(" - 매일경제", " | 연합뉴스")을 뗀다. 알려진 매체 이름일 때만 뗀다.
 * 모르는 꼬리는 제목의 일부일 수 있어서(" - 1심 선고") 그대로 둔다.
 */
export const stripOutletTail = (title: string) => {
  const trimmed = title.trim();
  const tail = /\s[|｜\-–—]\s([^|｜\-–—]{1,20})$/.exec(trimmed);
  return tail && isOutletName(tail[1]) ? trimmed.slice(0, tail.index).trim() : trimmed;
};

/** 웹 문서의 부호 이름과 그것이 뜻하는 글자. */
const ENTITY_CHARS: Record<string, string> = {
  hellip: "…",
  middot: "·",
  quot: "\"",
  apos: "'",
  lsquo: "‘",
  rsquo: "’",
  ldquo: "“",
  rdquo: "”",
  amp: "&",
  nbsp: " ",
  lt: "<",
  gt: ">",
};

const NAMED_ENTITY = /&?(hellip|middot|quot|apos|lsquo|rsquo|ldquo|rdquo|amp|nbsp|lt|gt);/g;
const NUMBERED_ENTITY = /&#(?:x([0-9a-f]{1,6})|(\d{1,7}));/gi;

// 두 번 감싼 것("&amp;quot;")은 &amp;부터 풀어야 뒤의 것이 제 짝(&quot;)을 찾는다.
const decodeOnce = (text: string) => text
  .replace(/&amp;/g, "&")
  .replace(NUMBERED_ENTITY, (whole, hex: string | undefined, decimal: string | undefined) => {
    const code = hex ? Number.parseInt(hex, 16) : Number(decimal);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
  })
  // "lt;"나 "gt;"는 &가 붙어 있을 때만 바꾼다. 떨어져 나간 것인지 낱말인지 가릴 수 없다.
  .replace(NAMED_ENTITY, (whole, name: string) => (
    (name === "lt" || name === "gt") && !whole.startsWith("&") ? whole : ENTITY_CHARS[name]
  ));

/**
 * 사람이 읽을 제목. 기사 제목에 "&hellip;"가 풀리지 않거나 &까지 떨어져 "hellip;quot;"처럼 남아 오는 일이 있어
 * 그 글자로 되돌리고, 끝에 붙은 매체 이름을 뗀다. 세미콜론까지 붙은 것만 바꿔, 낱말 속의 같은 글자는 건드리지 않는다.
 * "&#39;" 같은 번호 부호도 풀고, 두 번 감싼 것("&amp;quot;")은 한 번 더 푼다.
 */
export const readableTitle = (title: string) => stripOutletTail(decodeOnce(decodeOnce(title)));

/**
 * 웹 문서에서 따옴표를 적는 부호(&rsquo; 같은 것)가 풀리지 않고 낱말에 붙어 오기도 한다("신야간경제rsquo").
 * 앞뒤에 붙은 그 찌꺼기와 따옴표·괄호를 떼어 낸다. 찌꺼기는 로마자가 아닌 글자에 붙어 있을 때만 뗀다.
 * 그래야 "champ", "ampere"처럼 그 글자로 끝나거나 시작하는 영어 낱말이 잘리지 않는다.
 */
const ENTITY = "(?:rsquo|lsquo|rdquo|ldquo|quot|apos|amp|nbsp|middot|hellip)";
const ENTITY_LEFTOVER = new RegExp(`^${ENTITY}+(?![a-z])|(?<![a-z])${ENTITY}+$`, "gi");
const EDGE_QUOTES = /^[\s"'“”‘’]+|[\s"'“”‘’]+$/g;
const BRACKETS: [open: string, close: string][] = [["(", ")"], ["[", "]"], ["<", ">"], ["「", "」"], ["『", "』"]];

/**
 * 앞뒤의 괄호를 뗀다. 짝이 낱말 안에 있으면 낱말의 일부라 둔다("대응(종합)", "(주)삼성").
 * 낱말 전체를 감싼 괄호("(종합)")와 짝 없이 떨어진 괄호("종합)")만 뗀다.
 */
const trimBrackets = (word: string) => BRACKETS.reduce((current, [open, close]) => {
  if (current.length >= 2 && current.startsWith(open) && current.endsWith(close)) return current.slice(1, -1);
  let trimmed = current;
  if (trimmed.startsWith(open) && !trimmed.includes(close)) trimmed = trimmed.slice(open.length);
  if (trimmed.endsWith(close) && !trimmed.includes(open)) trimmed = trimmed.slice(0, -close.length);
  return trimmed;
}, word);

const trimEdges = (word: string) => trimBrackets(word.replace(EDGE_QUOTES, "")).replace(EDGE_QUOTES, "");

export const cleanKeyword = (word: string) => trimEdges(trimEdges(word).replace(ENTITY_LEFTOVER, ""));

/** Exact amounts share one display identity; approximate or different amounts do not. */
export const keywordIdentity = (value: string): string => {
  const word = value.replace(/[\s,]/g, "").toLowerCase();
  if (!/^(?:\d+(?:\.\d{1,6})?[십백천]?[만억조]?)+원?$/.test(word) || !/[십백천만억조]/.test(word)) return word;
  const units: Record<string, bigint> = { 십: 10n, 백: 100n, 천: 1000n, 만: 10000n, 억: 100000000n, 조: 1000000000000n };
  let total = 0n;
  let section = 0n;
  for (const match of word.matchAll(/(\d+(?:\.\d{1,6})?)([십백천]?)([만억조]?)/g)) {
    const [integer, fraction = ""] = match[1].split(".");
    const number = BigInt(integer + fraction.padEnd(6, "0")) * (units[match[2]] ?? 1n);
    if (match[3]) {
      total += (section + number) * units[match[3]];
      section = 0n;
    } else section += number;
  }
  return `amount:${total + section}`;
};

/**
 * 서버는 로마자 낱말을 모두 소문자로 보낸다("dmz", "samsung"). 세 글자 이하는 약어로 보고 대문자로(DMZ, KBO),
 * 그보다 긴 것은 첫 글자만 대문자로(Samsung) 적는다. 숫자가 섞였거나("50m", "10k") 이미 대문자가
 * 있으면 그대로 둔다. 숫자 뒤의 로마자는 단위라서, 키우면 "50M"처럼 뜻이 바뀐다.
 * 네 글자가 넘어도 약어인 것(icbm, apec)은 목록으로 알아본다. 다른 글자에 붙은 세 글자 이하의 로마자도 약어다
 * (lg전자 → LG전자, 오픈ai → 오픈AI, k-pop → K-POP). 숫자에 붙은 것은 단위라서 그대로 둔다.
 */
const LONG_ACRONYMS = new Set(["icbm", "slbm", "apec", "asean", "nato", "opec", "oecd", "fomc", "nasa", "fifa", "uefa", "kospi", "kosdaq"]);

/**
 * 서버가 나라 이름을 영어로 보내기 시작했다("Korea", "China", "USA", 2026-11-09 홈의 "지금 뜨는 낱말"과 지도의 묶음 이름).
 * 한국 뉴스의 낱말이라 다른 낱말처럼 한국어로 적는다. UAE·EU처럼 한국 기사도 약자로 쓰는 것은 그대로 둔다.
 */
const COUNTRY_NAMES: Readonly<Record<string, string>> = {
  korea: "한국", "south korea": "한국", "republic of korea": "한국", "north korea": "북한",
  china: "중국", usa: "미국", "united states": "미국", america: "미국", japan: "일본", russia: "러시아",
  ukraine: "우크라이나", israel: "이스라엘", iran: "이란", iraq: "이라크", syria: "시리아", taiwan: "대만",
  india: "인도", germany: "독일", france: "프랑스", uk: "영국", "united kingdom": "영국", britain: "영국",
  italy: "이탈리아", spain: "스페인", canada: "캐나다", mexico: "멕시코", brazil: "브라질", australia: "호주",
  vietnam: "베트남", thailand: "태국", philippines: "필리핀", indonesia: "인도네시아", singapore: "싱가포르",
  egypt: "이집트", turkey: "튀르키예", "türkiye": "튀르키예", "saudi arabia": "사우디아라비아", qatar: "카타르",
  pakistan: "파키스탄", palestine: "팔레스타인", venezuela: "베네수엘라", poland: "폴란드", "hong kong": "홍콩",
};

export const displayKeyword = (word: string) => {
  const country = word.trim().toLowerCase();
  if (Object.hasOwn(COUNTRY_NAMES, country)) return COUNTRY_NAMES[country];
  if (/^[a-z]+$/.test(word)) {
    if (word.length <= 3 || LONG_ACRONYMS.has(word)) return word.toUpperCase();
    return word[0].toUpperCase() + word.slice(1);
  }
  return word.replace(/(?<![a-z\d])[a-z]{1,3}(?![a-z\d])/gi, (run) => run.toUpperCase());
};

/**
 * 서버가 사람 이름을 이름과 성으로 따로 잘라 보낸다("도널드 · 트럼프", 순서가 뒤집힌 "머스크 · 일론"). 둘이 다 있을 때만
 * 하나로 붙여 적는다(일론 머스크). 한쪽만 있으면 그대로 둔다. "황", "팀"처럼 홀로 쓰이는 낱말도 짝이 함께 있어야 붙는다.
 */
const FULL_NAMES: readonly (readonly [string, string])[] = [
  ["도널드", "트럼프"], ["일론", "머스크"], ["볼로디미르", "젤렌스키"], ["블라디미르", "푸틴"], ["베냐민", "네타냐후"],
  ["젠슨", "황"], ["카멀라", "해리스"], ["에마뉘엘", "마크롱"], ["나렌드라", "모디"], ["레제프", "에르도안"],
  ["키어", "스타머"], ["마르코", "루비오"], ["샘", "올트먼"], ["마크", "저커버그"], ["팀", "쿡"], ["제프", "베이조스"],
];

export const joinFullNames = (words: string[]) => FULL_NAMES.reduce((current, [given, family]) => {
  const first = current.indexOf(given);
  const last = current.indexOf(family);
  if (first === -1 || last === -1) return current;
  const rest = current.filter((_, index) => index !== first && index !== last);
  rest.splice(Math.min(first, last), 0, `${given} ${family}`);
  return rest;
}, words);

/**
 * 스토리라인과 주제의 이름. 서버는 낱말 몇 개를 " · "로 잇고 " 관련 흐름"을 붙여 만든다("대변인 · ufc 관련 흐름").
 * 그 낱말들을 다듬는다: 세 글자 이하 약어는 대문자로(UFC, LG엔솔), 나라 이름은 한국어로(China → 중국), 이름과 성은 하나로,
 * 서술어 조각은 뺀다(남는 낱말이 있을 때만). 로마자로만 된 긴 낱말은 건드리지 않는다. 기사 제목에는 쓰지 않는다
 * (제목 속의 "China"는 기사가 쓴 그대로 둔다).
 */
const topicWord = (word: string) => {
  const country = word.toLowerCase();
  if (Object.hasOwn(COUNTRY_NAMES, country)) return COUNTRY_NAMES[country];
  if (/^[a-z]{1,3}$/.test(word) || LONG_ACRONYMS.has(word)) return word.toUpperCase();
  // 한글에 붙은 짧은 약어(lg엔솔 → LG엔솔). 로마자로만 된 긴 낱말은 이름일 수도 문장일 수도 있어 그대로 둔다.
  return /[가-힣]/.test(word) ? word.replace(/(?<![a-z\d])[a-z]{1,3}(?![a-z\d])/gi, (run) => run.toUpperCase()) : word;
};

export const readableTopic = (title: string) => {
  const tail = /\s관련\s(흐름|이슈)$/.exec(title)?.[0] ?? "";
  const parts = title.slice(0, title.length - tail.length).split(/\s·\s/)
    // 낱말 하나인 조각만 다듬는다. 띄어 쓴 구절("AI law and regulation")은 약어로 볼 수 없어 그대로 둔다.
    .map((part) => (/\s/.test(part.trim()) ? part.trim() : topicWord(part.trim())))
    .filter(Boolean);
  const kept = parts.filter((part) => !isNoiseKeyword(part));
  const words = joinFullNames(kept.length > 0 ? kept : parts);
  return words.length > 0 ? `${words.join(" · ")}${tail}` : title;
};

import { describe, expect, it } from "vitest";

import {
  cleanKeyword,
  displayKeyword,
  isNoiseKeyword,
  isOutletName,
  isPredicatePiece,
  joinFullNames,
  readableTitle,
  readableTopic,
  stripOutletTail,
} from "./keywords";

describe("keyword noise", () => {
  it("catches pieces of verbs the server cut out of headlines", () => {
    for (const word of ["마셨는데", "귀엽네요", "떨어졌으며", "분해되", "봐줬다", "선고했다", "밝혔다", "처리됐다", "앞두고", "위해"]) {
      expect(isPredicatePiece(word), word).toBe(true);
    }
  });

  it("keeps nouns, including ones that end like a verb would", () => {
    for (const word of ["사고", "북한", "권한", "바다", "여인형", "비상계엄", "프로포폴", "가짜뉴스", "공소기각", "대한항공"]) {
      expect(isPredicatePiece(word), word).toBe(false);
    }
  });

  it("catches the quoted, imperative and adverb pieces the issue map showed on 2026-11-07", () => {
    // 묶음 이름 "China · USA · 관계였다고", "이용철 · 철회하라", 스토리라인 "연평부대 · 기울일 관련 흐름".
    for (const word of ["관계였다고", "했다고", "철회하라", "하나씩", "조금씩", "나타난", "기울일", "만에", "인근서", "숨진"]) {
      expect(isPredicatePiece(word), word).toBe(true);
    }
  });

  it("keeps nouns that end the way those pieces do", () => {
    // 끝 글자로 가리면 빠질 명사들: 이름(사하라), 부족(~난), 날(~일), 문서·기관(~서), 사람 이름.
    for (const word of ["사하라", "자금난", "구인난", "재난", "선거일", "기념일", "보고서", "경찰서", "이용철", "세브란스"]) {
      expect(isPredicatePiece(word), word).toBe(false);
    }
  });

  it("does not trip over a one-letter word", () => {
    expect(isPredicatePiece("다")).toBe(false);
    expect(isPredicatePiece("")).toBe(false);
  });

  it("writes lower-case Latin words the way people write them", () => {
    expect(displayKeyword("dmz")).toBe("DMZ");
    expect(displayKeyword("kbo")).toBe("KBO");
    expect(displayKeyword("samsung")).toBe("Samsung");
    // 나라 이름은 한국어로 적는다(2026-11-09, 서버가 "Korea", "China"로 보내기 시작함).
    expect(displayKeyword("canada")).toBe("캐나다");
    expect(displayKeyword("icbm")).toBe("ICBM");
    expect(displayKeyword("apec")).toBe("APEC");
    // 다른 글자에 붙은 짧은 로마자는 약어다. 숫자에 붙은 것과 긴 것은 그대로 둔다.
    expect(displayKeyword("lg전자")).toBe("LG전자");
    expect(displayKeyword("오픈ai")).toBe("오픈AI");
    expect(displayKeyword("smr시장")).toBe("SMR시장");
    expect(displayKeyword("k화장품")).toBe("K화장품");
    expect(displayKeyword("k-pop")).toBe("K-POP");
    expect(displayKeyword("5g폰")).toBe("5g폰");
    expect(displayKeyword("아이폰iphone")).toBe("아이폰iphone");
    // 한글만 있는 낱말, 숫자가 든 낱말, 이미 대문자가 있는 낱말은 건드리지 않는다. 숫자 뒤의 로마자는 단위다(50m은 50미터).
    expect(displayKeyword("여인형")).toBe("여인형");
    expect(displayKeyword("360")).toBe("360");
    expect(displayKeyword("50m")).toBe("50m");
    expect(displayKeyword("10k")).toBe("10k");
    expect(displayKeyword("iPhone")).toBe("iPhone");
  });

  it("treats outlet names as noise, but only whole names", () => {
    expect(isOutletName("매일경제")).toBe(true);
    expect(isOutletName("YTN")).toBe(true);
    expect(isNoiseKeyword("연합뉴스TV")).toBe(true);
    // 매체 이름의 일부는 흔히 쓰는 낱말이다.
    expect(isNoiseKeyword("경제")).toBe(false);
    expect(isNoiseKeyword("한국")).toBe(false);
    expect(isNoiseKeyword("연합")).toBe(false);
  });

  it("drops a known outlet's name from the end of a headline, and nothing else", () => {
    expect(stripOutletTail("李대통령, 멕시코 국빈 방문 일정 시작 - 매일경제")).toBe("李대통령, 멕시코 국빈 방문 일정 시작");
    expect(stripOutletTail("HLB, 담관암 신약 FDA 허가(종합) | 연합뉴스 ")).toBe("HLB, 담관암 신약 FDA 허가(종합)");
    // 모르는 꼬리는 제목의 일부일 수 있다.
    expect(stripOutletTail("여인형 징역 18년 - 1심 선고")).toBe("여인형 징역 18년 - 1심 선고");
    expect(stripOutletTail("남북 정상 - 판문점")).toBe("남북 정상 - 판문점");
  });

  it("turns web-page symbol names back into the marks they stand for", () => {
    expect(readableTitle("기장 민주당 '광폭 행보'hellip;quot;선거제도 개혁부터quot;")).toBe("기장 민주당 '광폭 행보'…\"선거제도 개혁부터\"");
    expect(readableTitle("여야 &middot; 정부 협의 - 연합뉴스")).toBe("여야 · 정부 협의");
    // 세미콜론 없이 낱말 속에 든 같은 글자는 그대로다.
    expect(readableTitle("quota 확대")).toBe("quota 확대");
  });

  it("also reads numbered and doubly wrapped web symbols", () => {
    expect(readableTitle("李 &#39;국빈&#39; 방문&#8230;")).toBe("李 '국빈' 방문…");
    expect(readableTitle("&amp;quot;자유의사 존중&amp;quot;")).toBe("\"자유의사 존중\"");
    expect(readableTitle("5 &lt; 7 &gt; 3")).toBe("5 < 7 > 3");
    // &가 떨어진 "lt;"는 낱말일 수 있어 그대로 둔다.
    expect(readableTitle("salt; pepper")).toBe("salt; pepper");
  });

  it("strips web-page leftovers and quotes stuck to a word", () => {
    expect(cleanKeyword("신야간경제rsquo")).toBe("신야간경제");
    expect(cleanKeyword("ldquo가짜뉴스rdquo")).toBe("가짜뉴스");
    expect(cleanKeyword("“귀엽네요”")).toBe("귀엽네요");
    expect(cleanKeyword("  여인형 ")).toBe("여인형");
    // 짝이 낱말 안에 있는 괄호는 낱말의 일부다.
    expect(cleanKeyword("대응(종합)")).toBe("대응(종합)");
    expect(cleanKeyword("(주)삼성")).toBe("(주)삼성");
    expect(cleanKeyword("(종합)")).toBe("종합");
    expect(cleanKeyword("종합)")).toBe("종합");
    expect(cleanKeyword("[속보")).toBe("속보");
    // 따옴표와 찌꺼기가 겹쳐 붙어 오기도 한다.
    expect(cleanKeyword("“ldquo서울rdquo”")).toBe("서울");
    expect(cleanKeyword("“서울”rdquo")).toBe("서울");
    // 영어 낱말이 그 글자로 끝나거나 시작해도 자르지 않는다.
    expect(cleanKeyword("champ")).toBe("champ");
    expect(cleanKeyword("ampere")).toBe("ampere");
    expect(cleanKeyword("quotation")).toBe("quotation");
  });

  it("treats dates and weekdays as noise too", () => {
    expect(isNoiseKeyword("21일자")).toBe(true);
    expect(isNoiseKeyword("월요일")).toBe(true);
    expect(isNoiseKeyword("2026")).toBe(true);
    expect(isNoiseKeyword("360회")).toBe(false);
  });
});

// 2026-11-09 화면에 나온 어색한 이름들: "#Korea", "uae 관련 흐름", "머스크 · 일론", "#훌륭한", "없어 · 인명피해".
describe("names of topics and storylines", () => {
  it("writes country names the server sends in English in Korean, and keeps UAE and EU as Korean news does", () => {
    expect(["Korea", "China", "USA", "north korea", "Japan"].map(displayKeyword)).toEqual(["한국", "중국", "미국", "북한", "일본"]);
    expect(displayKeyword("uae")).toBe("UAE");
    expect(displayKeyword("eu")).toBe("EU");
    // 객체에 딸린 이름이 나라로 읽히지 않는다.
    expect(displayKeyword("constructor")).toBe("Constructor");
  });

  it("treats the adjective and verb pieces seen on 2026-11-09 as noise, but keeps nouns", () => {
    for (const piece of ["훌륭한", "인정한", "신비한", "살해한", "다투다", "없어"]) expect(isNoiseKeyword(piece)).toBe(true);
    for (const noun of ["북한", "인명피해", "치명적", "바이러스"]) expect(isNoiseKeyword(noun)).toBe(false);
  });

  it("joins a given name and a family name into one name in the right order, only when both are there", () => {
    expect(joinFullNames(["도널드", "트럼프", "관세"])).toEqual(["도널드 트럼프", "관세"]);
    expect(joinFullNames(["머스크", "일론"])).toEqual(["일론 머스크"]);
    expect(joinFullNames(["트럼프", "네타냐후"])).toEqual(["트럼프", "네타냐후"]);
    expect(joinFullNames(["황", "줄기세포"])).toEqual(["황", "줄기세포"]);
  });

  it("tidies a storyline name made of words, keeping its tail", () => {
    expect(readableTopic("대변인 · ufc 관련 흐름")).toBe("대변인 · UFC 관련 흐름");
    expect(readableTopic("uae 관련 흐름")).toBe("UAE 관련 흐름");
    expect(readableTopic("ess · lg엔솔")).toBe("ESS · LG엔솔");
    expect(readableTopic("트럼프 · China")).toBe("트럼프 · 중국");
    expect(readableTopic("머스크 · 일론")).toBe("일론 머스크");
    expect(readableTopic("없어 · 인명피해")).toBe("인명피해");
    expect(readableTopic("연평부대 · 기울일 관련 흐름")).toBe("연평부대 관련 흐름");
  });

  it("leaves phrases, long Latin words and a name that is only a piece alone", () => {
    expect(readableTopic("AI law and regulation")).toBe("AI law and regulation");
    expect(readableTopic("Archived follow-up")).toBe("Archived follow-up");
    expect(readableTopic("soop · 스트리머")).toBe("soop · 스트리머");
    expect(readableTopic("없어")).toBe("없어");
    expect(readableTopic("")).toBe("");
  });
});

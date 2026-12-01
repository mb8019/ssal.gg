import { describe, expect, it } from "vitest";

import { uniqueArticles } from "./articles";

type Article = { url: string; source: string; title: string };

const article = (source: string, title: string, url = `https://example.com/${encodeURIComponent(source)}/${encodeURIComponent(title)}`): Article => ({ url, source, title });
const sourcesOf = (articles: Article[]) => uniqueArticles(articles, (item) => item).map((item) => item.source);

// 아래 매체 이름의 짝은 배포 서버가 준 기사에서 본 것 그대로다(2026-10-11).
const HEADLINE = "청, 대통령 휴일 일정 이례적 공개…“골프장서 사고 보고받아”";

describe("uniqueArticles", () => {
  it("keeps one copy when the address is the same", () => {
    expect(sourcesOf([
      article("한겨레", HEADLINE, "https://example.com/1"),
      article("Daum Society", "다른 제목으로 들어온 같은 주소의 글", "https://example.com/1"),
    ])).toEqual(["한겨레"]);
  });

  // 같은 커뮤니티 글이 두 길로 들어왔다. 주소는 view?id와 view/?id로, 이름은 "[이갤]"과 목록 이름으로 달랐다.
  it("keeps one copy when the two addresses are the same page written differently", () => {
    expect(sourcesOf([
      article("[이갤]", "행안장관 감찰 착수", "https://gall.dcinside.com/board/view?id=dcbest&no=469536"),
      article("DCInside Real-time Best", "행안장관 감찰 착수", "https://gall.dcinside.com/board/view/?id=dcbest&no=469536"),
    ])).toEqual(["[이갤]"]);
    expect(sourcesOf([
      article("A", "첫째", "http://www.example.com/news/1/"),
      article("B", "둘째", "https://example.com/news/1"),
    ])).toEqual(["A"]);
  });

  it("still tells two pages of one site apart", () => {
    expect(sourcesOf([
      article("A", "첫째", "https://example.com/board/view?id=1"),
      article("B", "둘째", "https://example.com/board/view?id=2"),
      article("C", "셋째", "https://example.com/board/view/extra?id=1"),
    ])).toEqual(["A", "B", "C"]);
  });

  it("keeps one copy of the same outlet's same headline at two addresses", () => {
    expect(sourcesOf([
      article("한겨레", HEADLINE, "https://n.news.naver.com/1"),
      article("한겨레", HEADLINE, "https://www.hani.co.kr/1"),
    ])).toEqual(["한겨레"]);
  });

  it("sees through the route an outlet's name came by", () => {
    expect(sourcesOf([article("한겨레", HEADLINE), article("한겨레 RSS", HEADLINE)])).toEqual(["한겨레"]);
    expect(sourcesOf([article("연합뉴스", HEADLINE), article("Daum | 연합뉴스", HEADLINE)])).toEqual(["연합뉴스"]);
    expect(sourcesOf([article("www.pressian.com", HEADLINE), article("pressian.com", HEADLINE)])).toEqual(["www.pressian.com"]);
    expect(sourcesOf([article("SBS", HEADLINE), article("SBS 뉴스", HEADLINE), article("SBS 뉴스 RSS", HEADLINE)])).toEqual(["SBS"]);
  });

  // "뉴스"가 이름의 일부인 매체는 그대로 다른 매체다.
  it("does not shorten an outlet whose name ends in 뉴스 without a space", () => {
    expect(sourcesOf([article("연합뉴스", HEADLINE), article("연합뉴스TV", HEADLINE), article("노컷뉴스", HEADLINE)])).toEqual(["연합뉴스", "연합뉴스TV", "노컷뉴스"]);
  });

  // 검색에서 같은 기사가 "동아일보"와 "Naver Ranking News"로 두 번 나왔다.
  it("drops a portal's copy of a headline an outlet already has", () => {
    expect(sourcesOf([article("YTN", HEADLINE), article("Naver Ranking News", HEADLINE)])).toEqual(["YTN"]);
    expect(sourcesOf([article("동아일보", HEADLINE), article("Daum Society", HEADLINE), article("Naver Politics", HEADLINE)])).toEqual(["동아일보"]);
  });

  it("drops a copy that names only a site address", () => {
    expect(sourcesOf([article("노컷뉴스", HEADLINE), article("nocutnews.co.kr", HEADLINE)])).toEqual(["노컷뉴스"]);
    expect(sourcesOf([article("매일신문", HEADLINE), article("imaeil.com", HEADLINE)])).toEqual(["매일신문"]);
  });

  it("keeps the copy that names the outlet even when the portal's copy came first, in that place", () => {
    const kept = uniqueArticles([
      article("Naver Ranking News", HEADLINE),
      article("연합뉴스", "그 사이에 들어온 다른 기사의 제목입니다"),
      article("YTN", HEADLINE),
    ], (item) => item);

    expect(kept.map((item) => item.source)).toEqual(["YTN", "연합뉴스"]);
  });

  it("keeps one when only portals carried it", () => {
    expect(sourcesOf([article("Naver Ranking News", HEADLINE), article("Daum Society", HEADLINE)])).toEqual(["Naver Ranking News"]);
  });

  // "Daum | 연합뉴스"는 포털을 거쳤어도 어느 매체인지 적혀 있다. 묶음 이름("Daum Society")과 다르게 다룬다.
  it("reads the outlet named after a portal's bar as that outlet", () => {
    expect(sourcesOf([article("Daum | 연합뉴스", HEADLINE), article("Daum | 매일경제", HEADLINE)])).toEqual(["Daum | 연합뉴스", "Daum | 매일경제"]);
    expect(sourcesOf([article("연합뉴스", "부고"), article("Daum | 연합뉴스", "부고")])).toEqual(["연합뉴스"]);
  });

  // 통신사 기사를 받아 실은 것이다. 매체가 다르면 다른 기사로 둔다.
  it("keeps the same headline from two outlets that both have a name", () => {
    expect(sourcesOf([article("연합뉴스", HEADLINE), article("세계일보", HEADLINE)])).toEqual(["연합뉴스", "세계일보"]);
  });

  it("keeps both outlets and still drops the portal copies around them", () => {
    expect(sourcesOf([
      article("조선비즈", HEADLINE),
      article("조선일보", HEADLINE),
      article("Daum | 조선비즈", HEADLINE),
      article("Naver Ranking News", HEADLINE),
    ])).toEqual(["조선비즈", "조선일보"]);
  });

  it("does not take a short headline alone as proof of the same article", () => {
    expect(sourcesOf([article("한겨레", "부고"), article("Daum Society", "부고")])).toEqual(["한겨레", "Daum Society"]);
  });

  // 이름이 같은 것은 제목이 짧아도 같은 매체의 같은 글이다. 주소로 적힌 이름은 www를 떼고 견준다.
  it("still merges a short headline when the outlet is the same one", () => {
    expect(sourcesOf([article("www.pressian.com", "부고"), article("pressian.com", "부고")])).toEqual(["www.pressian.com"]);
    expect(sourcesOf([article("한겨레", "부고"), article("한겨레 RSS", "부고")])).toEqual(["한겨레"]);
  });

  it("takes a copy with no outlet name at all as a copy of the named one", () => {
    expect(sourcesOf([article("", HEADLINE), article("JTBC", HEADLINE)])).toEqual(["JTBC"]);
  });

  it("does not merge different headlines from the same portal list", () => {
    expect(sourcesOf([
      article("Naver Ranking News", HEADLINE),
      article("Naver Ranking News", "같은 묶음으로 들어온 전혀 다른 기사의 제목"),
    ])).toHaveLength(2);
  });

  it("keeps the order it was given, newest first", () => {
    const kept = uniqueArticles([
      article("JTBC", "가장 최근에 들어온 기사의 제목입니다"),
      article("채널A", "그다음으로 들어온 기사의 제목입니다"),
      article("JTBC", "가장 최근에 들어온 기사의 제목입니다", "https://example.com/again"),
    ], (item) => item);

    expect(kept.map((item) => item.source)).toEqual(["JTBC", "채널A"]);
  });
});

import { describe, expect, it } from "vitest";

import { languages } from "@/i18n/dictionary";

import { issueMapCopy } from "./issueMap.copy";

const KNOWN_RELATIONS = ["SHARED_ACTOR", "SHARED_ENTITY", "SHARED_TOPIC", "SHARED_CONTEXT"];

describe("issue map copy in every language", () => {
  it.each(languages)("%s names every relation kind the map draws", (language) => {
    const named = KNOWN_RELATIONS.map(issueMapCopy[language].relation);

    // 종류가 같은 이름으로 보이면 무엇으로 이어졌는지 구분할 수 없다.
    expect(new Set(named).size).toBe(named.length);
    for (const name of named) expect(name.trim()).not.toBe("");
  });

  it.each(languages)("%s still reads a relation kind it has no name for", (language) => {
    // 서버가 새 종류를 보내도 빈 칸이 되어서는 안 된다.
    expect(issueMapCopy[language].relation("SHARED_WEATHER")).toBe("shared weather");
  });

  it.each(languages)("%s tells apart no links, one link and many", (language) => {
    const said = [0, 1, 5].map(issueMapCopy[language].feedback.linkCount);

    expect(new Set(said).size).toBe(3);
    expect(said[2]).toContain("5");
  });

  it.each(languages)("%s says how many of a storyline's issues were loaded", (language) => {
    const { members, missing } = issueMapCopy[language].storylines;

    expect(members({ shown: 2, total: 3, partial: true })).toContain("3");
    expect(members({ shown: 2, total: 2, partial: false })).not.toContain("3");
    expect(missing(1)).toContain("1");
  });

  it.each(languages)("%s passes the server's own note through untouched", (language) => {
    const { archive } = issueMapCopy[language];
    const note = "archived observations; not verified facts or current edges";

    // 보관함을 어떻게 읽어야 하는지는 서버가 적어 보낸다. 번역하지 않고 그대로 전한다.
    expect(archive.kept({ issues: "42,333", links: "207,986", semantics: note })).toContain(note);
    expect(archive.kept({ issues: "42,333", links: "207,986", semantics: note })).toContain("42,333");
    expect(archive.scoresNote(note)).toContain(note);
  });

  it.each(languages)("%s has a word for each answer and for a changed session", (language) => {
    const { verdict, sessionChanged, serverConfirmed } = issueMapCopy[language].feedback;
    const answers = [verdict.related, verdict.unrelated, verdict.withdrawn];

    expect(new Set(answers).size).toBe(3);
    for (const answer of answers) expect(answer.trim()).not.toBe("");
    expect(sessionChanged.trim()).not.toBe("");
    expect(serverConfirmed.trim()).not.toBe("");
  });

  it.each(languages)("%s keeps the issue title in the buttons a screen reader announces", (language) => {
    const { choose, change, compareWith, editAnswer, withdrawAnswer } = issueMapCopy[language].feedback;
    const title = "호르무즈 해협 봉쇄";

    for (const label of [choose, change, compareWith, editAnswer, withdrawAnswer]) {
      expect(label(title)).toContain(title);
    }
  });
});

describe("issue map copy in English", () => {
  it("words the map the way the screens read it", () => {
    const { map, relation, feedback } = issueMapCopy.en;

    expect(relation("SHARED_ACTOR")).toBe("Same person");
    expect(map.description("just now")).toBe(
      "Issues grouped by shared context. Updated just now.",
    );
    expect(feedback.linkCount(1)).toBe("1 link on the map");
    expect(feedback.linkCount(7)).toBe("7 links on the map");
  });
});

describe("listing the relation kinds of a pair", () => {
  it("joins them the way each language lists things", () => {
    const kinds = ["SHARED_ACTOR", "SHARED_TOPIC"];
    const listed = (language: "en" | "ja") => (
      issueMapCopy[language].feedback.linkedBy(kinds.map((kind) => issueMapCopy[language].relation(kind)))
    );

    // 여러 관계를 한 문장에 늘어놓을 때, 일본어는 쉼표 대신 "、"로 잇는다.
    expect(listed("en")).toBe("The map links these two through the same person and the same topic.");
    expect(listed("ja")).toBe("マップは、この2つを同じ人物、同じ話題でつないでいます。");
  });
});

describe("issue map copy in Korean", () => {
  // 이슈 제목과 관계 이름은 끼워 넣는 말이라 받침을 미리 알 수 없다. 조사를 앞말에 맞춘다.
  const words = issueMapCopy.ko.feedback;

  it("joins an issue title with 와 or 과 to suit it", () => {
    expect(words.compareWith("후속 보도")).toBe("후속 보도와 견주기");
    expect(words.compareWith("지휘부 중형")).toBe("지휘부 중형과 견주기");
  });

  it("joins the relation names with 로 or 으로 to suit the last one", () => {
    expect(words.linkedBy(["같은 인물"])).toBe("지도는 이 둘을 같은 인물로 이었어요.");
    expect(words.linkedBy(["같은 인물", "같은 맥락"])).toBe("지도는 이 둘을 같은 인물, 같은 맥락으로 이었어요.");
  });
});

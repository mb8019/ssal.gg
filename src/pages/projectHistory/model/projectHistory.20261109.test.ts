import { describe, expect, it } from "vitest";
import { languages } from "@/i18n/dictionary";
import { projectHistoryContent } from "./projectHistory";

const pending = { ko: "운영 반영 대기", en: "deployment pending", ja: "本番反映待ち" };

describe("November 9 project history", () => {
  it.each(languages)("%s preserves the existing entry and marks six changes as awaiting deployment", (language) => {
    const today = projectHistoryContent[language].entries.filter((entry) => entry.when === "2026-11-09" && entry.tags.includes(pending[language]));
    expect(today).toHaveLength(6);
    for (const entry of today) {
      expect(entry.tags).toContain(pending[language]);
      expect(entry.body).toHaveLength(2);
    }
  });

  it("records local test evidence separately from real-article accuracy", () => {
    const entry = projectHistoryContent.ko.entries.filter((item) => item.when === "2026-11-09" && item.tags.includes(pending.ko)).at(-1)!;
    const text = entry.body.join(" ");
    expect(text).toContain("1,851개 통과·2개 건너뜀");
    expect(text).toContain("1,738개 통과");
    expect(text).toContain("실제 기사 정확도 검증과는 구분");
    expect(text).toContain("자동 보정 OFF");
    expect(text).toContain("아직 하지 않았습니다");
  });
});

import { describe, expect, it } from "vitest";
import { languages } from "@/i18n/dictionary";
import { projectHistoryContent } from "./projectHistory";

describe("November 16 history backfill", () => {
  it.each(languages)("%s preserves dated evidence and aligned translations", (language) => {
    const entries = projectHistoryContent[language].entries;
    const dates = entries.map((entry) => entry.when);
    expect(dates).toEqual(projectHistoryContent.ko.entries.map((entry) => entry.when));
    const recent = dates.filter((when) => when >= "2026-11-09");
    expect(recent).toEqual([...recent].sort());
    expect(recent.filter((when) => when === "2026-11-09")).toHaveLength(7);
    for (const day of ["2026-11-12", "2026-11-14", "2026-11-15", "2026-11-16"]) {
      expect(recent).toContain(day);
    }
    const roundup = entries.find((entry) => entry.when === "2026-11-16" && entry.body.join(" ").includes("178"));
    expect(roundup).toBeDefined();
    expect(roundup!.body.join(" ")).toContain(language === "ja" ? "バージョン26" : "V26");
    expect(roundup!.body.join(" ")).toContain(language === "ja" ? "無効" : "OFF");
  });

  it("does not describe the pending frontend PR or memory redesign as released", () => {
    const entries = projectHistoryContent.ko.entries;
    const pending = entries.filter((entry) => entry.tags.includes("별도 PR #84"));
    expect(pending).toHaveLength(2);
    for (const entry of pending) {
      expect(entry.tags).toContain("운영 반영 대기");
      expect(entry.body.join(" ")).toContain("미병합");
    }
    const memory = entries.find((entry) => entry.tags.includes("메모리 재설계는 미배포"))!;
    expect(memory.body.join(" ")).toContain("운영 전환은 하지 않았습니다");
  });
});

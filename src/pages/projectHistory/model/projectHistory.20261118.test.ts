import { describe, expect, it } from "vitest";
import { languages } from "@/i18n/dictionary";
import { projectHistoryContent } from "./projectHistory";

describe("November 18 project history", () => {
  it.each(languages)("%s separates the measured backend change from three UI updates", (language) => {
    const entries = projectHistoryContent[language].entries.filter((entry) => entry.when === "2026-11-18");
    expect(entries).toHaveLength(4);
    expect(new Set(entries.map((entry) => entry.title)).size).toBe(4);
    expect(entries[0].body.join(" ")).toMatch(/1\.18.*0\.56/);
    expect(entries[1].body.join(" ")).toMatch(/320.*390/);
    expect(entries[3].body.join(" ")).toMatch(/(?:UTC|協定世界時).*500.*10/);
  });
});

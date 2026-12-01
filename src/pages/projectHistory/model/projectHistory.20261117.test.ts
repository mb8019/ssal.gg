import { describe, expect, it } from "vitest";
import { languages } from "@/i18n/dictionary";
import { projectHistoryContent } from "./projectHistory";

describe("November 17 deployment history", () => {
  it.each(languages)("%s keeps search and memory changes distinct from the snapshot release", (language) => {
    const entries = projectHistoryContent[language].entries;
    expect(entries.map((entry) => entry.when)).toEqual(projectHistoryContent.ko.entries.map((entry) => entry.when));
    const memory = entries.find((entry) => entry.when === "2026-11-17" && entry.body.join(" ").includes("5,051"));
    expect(memory).toBeDefined();
    expect(memory!.body.join(" ")).toContain("#90");
    expect(memory!.body.join(" ")).toContain(language === "ja" ? "無効" : "OFF");
    const search = entries.find((entry) => entry.when === "2026-11-16" && entry.body.join(" ").includes("#87"));
    expect(search).toBeDefined();
    const publication = entries.filter((entry) => entry.when === "2026-11-17").at(-1)!;
    expect(publication.when).toBe("2026-11-17");
    expect(publication.body.join(" ")).toContain("1,600");
    expect(publication.body.join(" ")).toContain("20");
    expect(publication.body.join(" ")).toContain(language === "ja" ? "バージョン26" : "V26");
    expect(publication.body.join(" ")).toContain(language === "ja" ? "無効" : "OFF");
  });
});

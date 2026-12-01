import { describe, expect, it } from "vitest";
import { historyEntryId, latestHistoryEntries } from "./latestHistory";
import type { HistoryEntry } from "./projectHistory.types";

const entry = (when: string, title = when): HistoryEntry => ({ when, title, body: [], tags: [] });

describe("latestHistoryEntries", () => {
  it("selects every entry on the latest date, not just the last row", () => {
    const entries = [entry("2026-11-17", "a"), entry("2026-11-16"), entry("2026-11-17", "b"), entry("", "idea")];
    expect(latestHistoryEntries(entries)).toEqual([
      { entry: entries[0], index: 0 }, { entry: entries[2], index: 2 },
    ]);
    expect(entries.map(({ title }) => title)).toEqual(["a", "2026-11-16", "b", "idea"]);
    expect(historyEntryId(2)).toBe("project-history-entry-2");
  });

  it("advances automatically when a later record is added", () => {
    const entries = [entry("2026-11-17"), entry("2026-12-01")];
    expect(latestHistoryEntries(entries)).toEqual([{ entry: entries[1], index: 1 }]);
  });

  it("does not invent a date when there are no dated records", () => {
    expect(latestHistoryEntries([])).toEqual([]);
    expect(latestHistoryEntries([entry("", "idea")])).toEqual([]);
  });
});

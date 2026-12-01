import type { HistoryEntry } from "./projectHistory.types";

export const historyEntryId = (index: number) => `project-history-entry-${index}`;

export function latestHistoryEntries(entries: readonly HistoryEntry[]) {
  const latestDate = entries.reduce((latest, entry) => entry.when > latest ? entry.when : latest, "");
  if (!latestDate) return [];
  return entries.map((entry, index) => ({ entry, index })).filter(({ entry }) => entry.when === latestDate);
}

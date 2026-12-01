export type Publication = {
  generation_id: string;
  generated_at: string;
  ranking_generated_at: string;
  map_updated_at: string;
  stale: boolean;
  refreshing: boolean;
  last_refresh_failed: boolean;
};

export const readPublication = (value: unknown): Publication | undefined => {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const row = value as Record<string, unknown>;
  if (typeof row.generation_id !== "string" || !row.generation_id || row.generation_id.length > 128) return undefined;
  const dates = [row.generated_at, row.ranking_generated_at, row.map_updated_at];
  if (dates.some((date) => typeof date !== "string" || date.length > 80 || !Number.isFinite(Date.parse(date)))) return undefined;
  if (typeof row.stale !== "boolean" || typeof row.refreshing !== "boolean") return undefined;
  return {
    generation_id: row.generation_id, generated_at: row.generated_at as string,
    ranking_generated_at: row.ranking_generated_at as string, map_updated_at: row.map_updated_at as string,
    stale: row.stale, refreshing: row.refreshing, last_refresh_failed: row.last_refresh_failed === true,
  };
};

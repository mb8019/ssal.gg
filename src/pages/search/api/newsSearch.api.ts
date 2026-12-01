import { getJson } from "@/lib/http";
import type { NewsArticle } from "../model/newsSearch";

export type NewsSearchPage = {
  hits: NewsArticle[]; total: number; indexedCount: number; since: string;
  hasMore: boolean; nextOffset: number; generation: string;
};

type RawPage = {
  scope: string; total: number; indexed_count: number; coverage_since: string; has_more: boolean;
  offset: number; generation: string;
  items: { url: string; title: string; publisher_name: string; collection_channel: string; published_at: string; article_preview: string }[];
};

export const readNewsSearchPage = (raw: RawPage): NewsSearchPage => {
  if (raw?.scope !== "active_and_archived_news" || !Array.isArray(raw.items)
      || !Number.isInteger(raw.total) || raw.total < 0 || !Number.isInteger(raw.offset) || raw.offset < 0
      || !Number.isInteger(raw.indexed_count) || raw.indexed_count < 0 || typeof raw.generation !== "string") {
    throw new Error("Invalid indexed news-search response");
  }
  const hits = raw.items.flatMap((item) => {
    if (!item || typeof item.url !== "string" || typeof item.title !== "string") return [];
    try {
      const url = new URL(item.url);
      if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) return [];
    } catch { return []; }
    return [{ url: item.url, title: item.title,
      sourceName: typeof item.publisher_name === "string" ? item.publisher_name : "",
      collectionChannel: typeof item.collection_channel === "string" ? item.collection_channel : "",
      publishedAt: typeof item.published_at === "string" ? item.published_at : "",
      preview: typeof item.article_preview === "string" ? item.article_preview.slice(0, 500) : "" }];
  });
  return { hits, total: raw.total, indexedCount: raw.indexed_count, since: raw.coverage_since || "",
    hasMore: raw.has_more === true && raw.items.length > 0, nextOffset: raw.offset + raw.items.length,
    generation: raw.generation };
};

export const searchIndexedNews = (params: URLSearchParams) => getJson<RawPage>(`/api/news-search?${params}`, { timeoutMs: 10_000 })
  .then(readNewsSearchPage);

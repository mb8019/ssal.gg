import { useLanguage } from "@/hooks/useLanguage";
import type { TrendIssue } from "../model/liveTrends.types";

const words = {
  ko: { title: "발행처와 수집 경로", publishers: "확인된 발행처", channels: "수집 경로", unknown: "발행처 미확인 기사", note: "여러 포털의 같은 발행처는 한 곳으로 셉니다. 발행처 수는 독립 취재 수가 아니며, 전재·보도자료 의존 여부는 아직 확인되지 않았어요." },
  en: { title: "Publishers and collection channels", publishers: "Identified publishers", channels: "Collection channels", unknown: "Articles without an identified publisher", note: "A publisher reached through several portals counts once. Publisher counts are not independent-reporting counts; syndication and shared press releases remain unverified." },
  ja: { title: "発行元と収集経路", publishers: "確認できた発行元", channels: "収集経路", unknown: "発行元が不明の記事", note: "同じ発行元を複数のポータルで収集しても1件と数えます。発行元数は独立取材数ではなく、転載や同じ発表資料への依存は未確認です。" },
};

export const SourceCoverage = ({ issue }: { issue: TrendIssue }) => {
  const { language } = useLanguage();
  const copy = words[language];
  const coverage = issue.source_coverage;
  if (!coverage || !Array.isArray(coverage.publisher_names) || !Array.isArray(coverage.collection_channels)) return null;
  return (
    <section className="border-t pt-4 text-sm" aria-label={copy.title}>
      <h3 className="font-semibold">{copy.title}</h3>
      <p className="mt-2">{copy.publishers}: {coverage.publisher_count} · {coverage.publisher_names.join(", ") || "-"}</p>
      <p className="mt-1 text-muted-foreground">{copy.channels}: {coverage.collection_channel_count} · {coverage.collection_channels.join(", ")}</p>
      {coverage.unidentified_article_count > 0 && <p className="mt-1 text-muted-foreground">{copy.unknown}: {coverage.unidentified_article_count}</p>}
      <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{copy.note}</p>
    </section>
  );
};

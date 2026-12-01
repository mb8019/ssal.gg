import { useLanguage } from "@/hooks/useLanguage";
import { useLocaleFormat } from "@/hooks/useLocaleFormat";
import { readPublication } from "@/lib/publication";

const text = {
  ko: { failed: "갱신 지연 · 마지막 정상 결과를 표시하고 있습니다.", refreshing: "갱신 중 · 새 결과가 준비될 때까지 현재 화면을 유지합니다.", ready: "저장된 정상 결과를 표시하고 있습니다.", time: "표시 데이터 기준" },
  en: { failed: "Refresh delayed. Showing the last successful result.", refreshing: "Refreshing. Keeping this view until the new result is ready.", ready: "Showing the saved successful result.", time: "Data as of" },
  ja: { failed: "更新が遅れています。直前の正常な結果を表示しています。", refreshing: "更新中です。新しい結果が整うまで現在の画面を維持します。", ready: "保存済みの正常な結果を表示しています。", time: "表示データの基準時刻" },
};

export const PublicationNotice = ({ publication, refreshing = false, failed = false }: {
  publication?: unknown; refreshing?: boolean; failed?: boolean;
}) => {
  const { language } = useLanguage();
  const format = useLocaleFormat();
  const value = readPublication(publication);
  if (!value && !failed && !refreshing) return null;
  const copy = text[language];
  const message = failed || value?.stale || value?.last_refresh_failed ? copy.failed
    : refreshing || value?.refreshing ? copy.refreshing : copy.ready;
  const sourceTime = value && (Date.parse(value.map_updated_at) < Date.parse(value.ranking_generated_at)
    ? value.map_updated_at : value.ranking_generated_at);
  return <p role="status" className="text-sm text-muted-foreground">
    {message}{sourceTime && <> {copy.time}: <time dateTime={sourceTime}>{format.dateTime(sourceTime)}</time></>}
  </p>;
};

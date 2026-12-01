import type { FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useLanguage } from "@/hooks/useLanguage";

const words = {
  ko: { publisher: "발행처", hint: "예: 연합뉴스 (빈칸은 전체)", scope: "검색할 내용", all: "제목·본문·발행처", title: "제목", body: "본문", apply: "필터 적용", note: "활성·보관 기사 색인에서 찾습니다. 날짜는 한국시간 발행일 기준이며, 확보하지 못한 본문은 검색할 수 없어요." },
  en: { publisher: "Publisher", hint: "Exact publisher name; blank for all", scope: "Search in", all: "Title, body and publisher", title: "Title", body: "Body", apply: "Apply filters", note: "Searches indexed active and archived news. Dates use Korean publication days; unavailable article bodies cannot be searched." },
  ja: { publisher: "発行元", hint: "発行元名・空欄はすべて", scope: "検索対象", all: "見出し・本文・発行元", title: "見出し", body: "本文", apply: "適用", note: "保存中・保管済みの記事索引を検索します。日付は韓国時間の発行日です。取得できていない本文は検索できません。" },
};

export const NewsSearchOptions = ({ publisher, scope, onApply }: {
  publisher: string; scope: string; onApply: (publisher: string, scope: string) => void;
}) => {
  const { language } = useLanguage();
  const copy = words[language];
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    onApply(String(data.get("publisher") || "").trim(), String(data.get("match") || "all"));
  };
  return (
    <form onSubmit={submit} className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3 rounded-xl border bg-card p-4 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
      <div className="col-span-2 min-w-0 space-y-2 sm:col-span-1">
        <Label htmlFor="news-publisher">{copy.publisher}</Label>
        <Input id="news-publisher" name="publisher" defaultValue={publisher} placeholder={copy.hint} maxLength={200} />
      </div>
      <div className="min-w-0 space-y-2">
        <Label htmlFor="news-match">{copy.scope}</Label>
        <Select name="match" defaultValue={scope}>
          <SelectTrigger id="news-match" className="w-full"><SelectValue>{(value: string) => value === "title" ? copy.title : value === "body" ? copy.body : copy.all}</SelectValue></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{copy.all}</SelectItem><SelectItem value="title">{copy.title}</SelectItem><SelectItem value="body">{copy.body}</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <Button type="submit" variant="outline">{copy.apply}</Button>
      <p className="col-span-2 text-xs leading-relaxed text-muted-foreground sm:col-span-3">{copy.note}</p>
    </form>
  );
};

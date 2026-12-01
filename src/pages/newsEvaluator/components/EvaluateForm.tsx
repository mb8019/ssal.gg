import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLanguage } from "@/hooks/useLanguage";
import { useScreenCopy } from "@/hooks/useScreenCopy";

import { newsEvaluatorCopy } from "../i18n/newsEvaluator.copy";

export const EvaluateForm = ({
  pending,
  onEvaluate,
  daily = null,
}: {
  pending: boolean;
  onEvaluate: (url: string) => Promise<unknown>;
  /** 유저 앱의 하루 횟수 제한. 제한이 없는 관리자 앱에서는 넘기지 않는다. */
  daily?: { left: number; limit: number } | null;
}) => {
  const { copy } = useLanguage();
  const screen = useScreenCopy(newsEvaluatorCopy);
  const [url, setUrl] = useState("");
  const usedUp = daily !== null && daily.left <= 0;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!url.trim() || usedUp) return;
    try {
      await onEvaluate(url.trim());
      setUrl("");
    } catch {
      // 오류는 페이지 단위 상태가 보여준다.
    }
  };

  return (
    <section aria-labelledby="evaluate-title">
      <h2 id="evaluate-title" className="text-xl font-bold tracking-tight sm:text-2xl">{copy.nav["news-evaluator"]}</h2>
      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{screen.form.description}</p>
      <form className="mt-4 flex max-w-3xl flex-col gap-2 sm:flex-row" onSubmit={handleSubmit}>
        <Input
          aria-label={screen.form.urlLabel}
          type="url"
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          placeholder={screen.form.urlPlaceholder}
          className="h-11 shadow-none"
          required
          disabled={usedUp}
        />
        <Button type="submit" className="h-11 px-4 sm:shrink-0" disabled={pending || usedUp || !url.trim()}>
          {pending ? screen.form.evaluating : screen.form.evaluate}
        </Button>
      </form>
      {daily && (
        <p role="status" className="mt-2 text-xs text-muted-foreground">
          {usedUp ? screen.form.limitReached(daily.limit) : screen.form.remaining(daily)}
        </p>
      )}
    </section>
  );
};

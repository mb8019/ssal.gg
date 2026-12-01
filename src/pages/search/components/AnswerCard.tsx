import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { InlineNotice } from "@/components/feedback";
import { useScreenCopy } from "@/hooks/useScreenCopy";

import { searchCopy } from "../i18n/search.copy";
import type { ConfidenceLabel, SearchResult } from "../model/search.types";

const CONFIDENCE_VARIANT: Record<ConfidenceLabel, "default" | "secondary" | "outline"> = {
  high: "default",
  medium: "secondary",
  low: "outline",
};

export const AnswerCard = ({
  result,
  feedbackPending,
  feedbackError,
  feedbackSaved,
  ratedAs,
  onFeedback,
}: {
  result: SearchResult;
  feedbackPending: boolean;
  feedbackError: string | null;
  feedbackSaved: boolean;
  /** 이 답변에 이미 남긴 평가. 있으면 버튼을 잠근다. */
  ratedAs: boolean | null;
  onFeedback: (helpful: boolean) => void;
}) => {
  const screen = useScreenCopy(searchCopy);
  // 한 답변에는 한 번만 평가한다. 방금 남겼으면 고맙다고, 예전에 남겼으면 무엇을 남겼는지 알려 준다.
  const locked = feedbackPending || ratedAs !== null;
  const notice = feedbackSaved ? screen.answer.thanks : ratedAs !== null ? screen.answer.rated(ratedAs) : null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl font-bold">{result.query}</CardTitle>
        <CardDescription className="mt-1">{result.confidence.reason}</CardDescription>
      </CardHeader>
      <CardContent className="gap-6">
        <div className="flex flex-wrap gap-2">
          {/* 확신도 등급과 이유는 서버가 주는 값이라 그대로 보여 준다. */}
          <Badge variant={CONFIDENCE_VARIANT[result.confidence.label] ?? "outline"}>
            {screen.answer.confidence({
              label: result.confidence.label,
              score: result.confidence.score.toFixed(2),
            })}
          </Badge>
          <Badge variant="outline">{result.freshness.label}</Badge>
          {result.served_from_cache && <Badge variant="outline">{screen.answer.cacheHit}</Badge>}
        </div>

        <p className="text-[15px] leading-7">{result.answer}</p>

        {result.related_terms.length > 0 && (
          <div>
            <h3 className="font-semibold">{screen.answer.relatedTerms}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{screen.answer.relatedTermsNote}</p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {result.related_terms.map((term) => (
                <div key={term.canonical} className="border-t py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{term.canonical}</span>
                    <Badge variant="outline">{term.matched_alias}</Badge>
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">{term.description}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="border-t pt-5">
          <h3 className="font-semibold">{screen.answer.useful}</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {screen.answer.ratings({
              helpful: result.feedback_summary.helpful,
              notHelpful: result.feedback_summary.not_helpful,
            })}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={locked}
              onClick={() => onFeedback(true)}
            >
              {screen.answer.helpful}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={locked}
              onClick={() => onFeedback(false)}
            >
              {screen.answer.notQuite}
            </Button>
          </div>
          <div className="mt-3">
            <InlineNotice
              error={feedbackError}
              message={feedbackError ? null : notice}
            />
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

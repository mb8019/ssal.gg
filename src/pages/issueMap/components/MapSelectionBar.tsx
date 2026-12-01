import { ArrowDown, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useScreenCopy } from "@/hooks/useScreenCopy";

import { issueMapCopy } from "../i18n/issueMap.copy";
import { ISSUE_DETAILS_ID, revealIssueDetails } from "../model/anchors";

export const MapSelectionBar = ({ title, hint, onClear }: {
  title: string | null;
  hint: string;
  onClear: () => void;
}) => {
  const words = useScreenCopy(issueMapCopy).picture.issue;

  return (
    <div className="flex min-h-11 items-center gap-2 border-y border-border px-1">
      <p className="line-clamp-2 min-w-0 flex-1 text-sm leading-snug" title={title ?? undefined}>
        {title ? <strong className="font-semibold">{title}</strong> : <span className="text-muted-foreground">{hint}</span>}
      </p>
      {title && (
        <div className="flex shrink-0 items-center gap-1">
          <Button type="button" size="sm" variant="outline" className="min-h-10" aria-controls={ISSUE_DETAILS_ID} onClick={revealIssueDetails}>
            <ArrowDown aria-hidden="true" />
            {words.showDetails}
          </Button>
          <Button type="button" size="icon-sm" variant="ghost" className="size-10" aria-label={words.clearSelection} title={words.clearSelection} onClick={() => onClear()}>
            <X aria-hidden="true" />
          </Button>
        </div>
      )}
    </div>
  );
};

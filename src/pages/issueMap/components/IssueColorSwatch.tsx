import { cn } from "@/lib/utils";

import { ISSUE_COLOR_SAMPLES } from "./issueColors";

export const IssueColorSwatch = () => (
  <span aria-hidden="true" className="flex shrink-0 items-center gap-0.5">
    {ISSUE_COLOR_SAMPLES.map((color) => (
      <span key={color} className={cn("size-2 rounded-full bg-current", color)} />
    ))}
  </span>
);

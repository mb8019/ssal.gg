import type { Storyline } from "../model/issueMap.types";

const ISSUE_COLORS = [
  "text-amber-600 dark:text-[#aa8f68]",
  "text-blue-600 dark:text-[#6f97b4]",
  "text-emerald-600 dark:text-[#759b81]",
  "text-fuchsia-600 dark:text-[#a18eae]",
  "text-orange-600 dark:text-[#b18b78]",
  "text-teal-600 dark:text-[#6b9b99]",
  "text-rose-600 dark:text-[#af8590]",
];

export const ISSUE_COLOR_SAMPLES = ISSUE_COLORS.slice(0, 3);
export const ISSUE_DOT_STYLE = "fill-current stroke-current [fill-opacity:.8]";
export const ISSUE_SELECTION_RING = "pointer-events-none fill-none stroke-foreground/55 dark:stroke-foreground/70";

export const storylineColorsOf = (storylines: readonly Storyline[]) => {
  const ids = storylines.map(({ storyline_id }) => storyline_id)
    .filter((id) => typeof id === "string" && id.trim());
  // Spread neighbouring entries around the hue circle without cycling a short palette.
  return new Map([...new Set(ids)].sort().map((id, index) => [
    id,
    `oklch(0.61 0.15 ${(245 + index * 137.508) % 360})`,
  ]));
};

export const issueRelationDash = (relationType: string) => relationType === "SHARED_ACTOR" ? undefined : "3 2";

/** Keep the same hue when an issue moves between lists, views, or periods. */
export const issueColor = (issueKey: string) => {
  let hash = 2166136261;
  for (let index = 0; index < issueKey.length; index++) {
    hash = Math.imul(hash ^ issueKey.charCodeAt(index), 16777619);
  }
  return ISSUE_COLORS[(hash >>> 0) % ISSUE_COLORS.length];
};

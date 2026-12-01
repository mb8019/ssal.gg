import type { ProjectHistoryContent } from "../model/projectHistory";

export const HistoryPhases = ({ phases }: { phases: ProjectHistoryContent["phases"] }) => (
  <section className="flex flex-col gap-4 border-t border-border pt-4">
    <header>
      <h2 className="font-heading text-lg font-semibold">{phases.title}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{phases.description}</p>
    </header>
    {/* 단계에는 순서가 있으므로 번호 목록으로 둔다. */}
    <ol aria-label={phases.stepsLabel} className="grid gap-x-5 gap-y-3 sm:grid-cols-2 xl:grid-cols-4">
      {phases.steps.map(({ number, title, text }) => (
        <li key={number} className="flex min-w-0 flex-col gap-1.5 border-t border-border pt-3">
          <span className="text-xs font-medium text-muted-foreground tabular-nums">{number}</span>
          <strong className="font-semibold">{title}</strong>
          <p className="text-sm leading-6 text-muted-foreground">{text}</p>
        </li>
      ))}
    </ol>
  </section>
);

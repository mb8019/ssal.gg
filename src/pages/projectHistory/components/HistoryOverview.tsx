import type { ProjectHistoryContent } from "../model/projectHistory";

export const HistoryOverview = ({ overview }: { overview: ProjectHistoryContent["overview"] }) => (
  <section className="grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(16rem,0.65fr)] lg:gap-8">
    <div className="min-w-0">
      <p className="text-xs font-medium text-muted-foreground">{overview.eyebrow}</p>
      {/* 페이지 제목(h1)은 헤더가 이미 쓰고 있어 여기서는 h2로 둔다. */}
      <h2 className="mt-2 font-heading text-2xl leading-tight font-semibold tracking-tight sm:text-3xl">{overview.title}</h2>
      <p className="mt-3 max-w-prose text-sm leading-6 text-muted-foreground">{overview.description}</p>
    </div>
    <dl className="divide-y border-y border-border lg:border-t-0">
      {overview.summary.map(({ label, value }) => (
        <div key={label} className="grid gap-1 py-2.5">
          <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
          <dd className="text-sm font-semibold leading-snug">{value}</dd>
        </div>
      ))}
    </dl>
  </section>
);

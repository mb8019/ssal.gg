import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";

import { ADMIN_BASE, LEGACY_TOOLS_PATH } from "@/config/audience";
import { useLanguage } from "@/hooks/useLanguage";
import { useScreenCopy } from "@/hooks/useScreenCopy";

import { verificationCopy, type AdminToolId, type PublicToolId } from "../i18n/verification.copy";

const PUBLIC_TOOLS: Record<PublicToolId, string> = {
  search: "/search",
  map: "/issue-map",
  timeline: "/issue-timeline",
  trends: "/live-trends",
};

const ADMIN_TOOLS: Record<AdminToolId, { path: string; native?: true }> = {
  evaluate: { path: "/news-evaluator", native: true },
  label: { path: "/news-labeling/labeling", native: true },
  samples: { path: "/problem-labels" },
  adjudicate: { path: "/problem-labels/adjudicate" },
  review: { path: "/independent-review" },
  sources: { path: `${ADMIN_BASE}/sources` },
};

const ROW = "group flex min-h-12 items-start gap-3 px-1 py-3 hover:bg-muted/40 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring";
const TEXT_LINK = "font-medium text-primary underline decoration-primary/40 underline-offset-4 hover:decoration-primary";

const ToolRow = ({ title, description }: { title: string; description: string }) => (
  <>
    <span className="min-w-0 flex-1">
      <span className="block font-medium group-hover:text-primary">{title}</span>
      <span className="mt-0.5 block text-sm text-muted-foreground">{description}</span>
    </span>
    <ArrowRight aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
  </>
);

const VerificationPage = () => {
  const { copy } = useLanguage();
  const words = useScreenCopy(verificationCopy);

  return (
    <>
      <title>{`${copy.app.legacyTools} | SSAL.GG`}</title>
      <div className="max-w-4xl">
        <header className="border-b pb-4">
          <h2 className="font-heading text-2xl font-semibold tracking-tight">{copy.app.legacyTools}</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{words.intro}</p>
        </header>

        <div className="grid gap-8 pt-6 xl:grid-cols-2">
          <section className="min-w-0" aria-labelledby="verification-public">
            <h3 id="verification-public" className="font-heading text-lg font-semibold">{words.publicTitle}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{words.publicDescription}</p>
            <ul className="mt-3 divide-y border-y">
              {(Object.keys(PUBLIC_TOOLS) as PublicToolId[]).map((id) => (
                <li key={id}>
                  <Link to={PUBLIC_TOOLS[id]} className={ROW}><ToolRow {...words.tools[id]} /></Link>
                </li>
              ))}
            </ul>
          </section>

          <section className="min-w-0" aria-labelledby="verification-admin">
            <h3 id="verification-admin" className="font-heading text-lg font-semibold">{words.adminTitle}</h3>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{words.adminDescription}</p>
            <ul className="mt-3 divide-y border-y">
              {(Object.keys(ADMIN_TOOLS) as AdminToolId[]).map((id) => {
                const { path, native } = ADMIN_TOOLS[id];
                const row = <ToolRow {...words.tools[id]} />;
                return (
                  <li key={id}>
                    {/* 이 앱의 화면은 라우터로, 서버의 화면(/admin/sources, /problem-labels …)은 주소를 새로 연다.
                        /admin/sources는 서버가 이 앱이 아니라 백엔드로 보낸다(2026-11-09 운영 서버에서 확인: 401 로그인). */}
                    {native
                      ? <Link to={path} className={ROW}>{row}</Link>
                      : <a href={path} className={ROW}>{row}</a>}
                  </li>
                );
              })}
            </ul>
            <a href={LEGACY_TOOLS_PATH} className={`mt-3 inline-block text-sm ${TEXT_LINK}`}>{words.legacyHub}</a>
          </section>
        </div>
      </div>
    </>
  );
};

export default VerificationPage;

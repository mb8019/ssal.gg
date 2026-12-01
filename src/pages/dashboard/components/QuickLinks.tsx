import { BrainCircuit, History, ListChecks, Monitor, ScanSearch, Search, TrendingUp, Waypoints, type LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useLanguage } from "@/hooks/useLanguage";
import { useScreenCopy } from "@/hooks/useScreenCopy";

import { dashboardCopy, type QuickLinkId } from "../i18n/dashboard.copy";

type QuickLink = { id: QuickLinkId; href: string; icon: LucideIcon };

// 이름은 공통 사전의 메뉴 이름을, 설명은 대시보드 문구를 쓴다. 여기에는 순서와 아이콘만 둔다.
const quickLinks: QuickLink[] = [
  { id: "search", href: "/search", icon: Search },
  { id: "labeling", href: "/news-labeling/labeling", icon: ListChecks },
  { id: "training", href: "/news-labeling/training", icon: BrainCircuit },
  { id: "news-evaluator", href: "/news-evaluator", icon: ScanSearch },
  { id: "live-trends", href: "/live-trends", icon: TrendingUp },
  { id: "issue-map", href: "/issue-map", icon: Waypoints },
  { id: "issue-timeline", href: "/issue-timeline", icon: History },
  { id: "trend-monitor", href: "/trend-monitor", icon: Monitor },
];

export const QuickLinks = () => {
  const { copy } = useLanguage();
  const dashboard = useScreenCopy(dashboardCopy);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl font-semibold tracking-tight">{dashboard.app.title}</CardTitle>
        <CardDescription className="mt-1">{dashboard.app.tagline}</CardDescription>
      </CardHeader>
      <CardContent>
        {/* 메뉴에도 같은 화면이 있으니 첫 화면을 다 차지하지 않게 촘촘히 둔다. 휴대폰에서도 두 칸, 넓은 화면에서는 네 칸씩. */}
        <div className="grid grid-cols-2 gap-x-4 xl:grid-cols-4">
          {quickLinks.map(({ id, href, icon: Icon }) => (
            <Link
              key={id}
              to={href}
              className="group min-w-0 border-t py-2.5 transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <span className="flex items-start gap-2 font-medium">
                <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted-foreground group-hover:text-primary" />
                <span className="min-w-0 wrap-break-word">{copy.nav[id]}</span>
              </span>
              {/* 휴대폰에서는 칸이 좁아 설명이 다섯 줄로 늘어진다. 이름만 두고, 설명은 sm부터 보인다. */}
              <span className="mt-1 hidden ps-6 text-xs text-muted-foreground sm:block">{dashboard.quickLinkDescriptions[id]}</span>
            </Link>
          ))}
        </div>
      </CardContent>
    </Card>
  );
};

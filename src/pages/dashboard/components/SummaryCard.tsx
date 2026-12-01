import type { ReactNode } from "react";
import { Link } from "react-router-dom";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useScreenCopy } from "@/hooks/useScreenCopy";

import { dashboardCopy } from "../i18n/dashboard.copy";

// 대시보드의 각 섹션은 서로 다른 API를 본다. 한 곳이 실패해도 나머지 섹션은 그대로
// 보이도록, 로딩과 오류를 카드 안에서만 처리한다.
export const SummaryCard = ({
  title,
  description,
  loading,
  error,
  actionLabel,
  actionTo,
  children,
}: {
  title: string;
  description: string;
  loading: boolean;
  error: string | null;
  actionLabel: string;
  actionTo: string;
  children: ReactNode;
}) => {
  const dashboard = useScreenCopy(dashboardCopy);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg font-semibold tracking-tight">{title}</CardTitle>
        <CardDescription className="mt-1">{description}</CardDescription>
      </CardHeader>
      <CardContent>
        {loading && <p className="text-sm text-muted-foreground">{dashboard.loading}</p>}
        {!loading && error && <p className="text-sm text-muted-foreground">{error}</p>}
        {!loading && !error && children}

        <Link
          to={actionTo}
          className="flex min-h-7 items-center text-sm text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
        >
          {actionLabel}
        </Link>
      </CardContent>
    </Card>
  );
};

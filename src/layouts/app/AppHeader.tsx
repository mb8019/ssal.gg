import { useState } from "react";
import { ChevronRight, Menu, type LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { features } from "@/config/features";
import type { NavigationId } from "@/config/navigation";
import { iconTone } from "@/config/tones";
import { useAudience } from "@/hooks/useAudience";
import { useLanguage } from "@/hooks/useLanguage";
import { cn } from "@/lib/utils";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

import { AuthMenu } from "./AuthMenu";
import { LanguageMenu } from "./LanguageMenu";
import { NavigationMenu } from "./NavigationMenu";
import { ServerStatusChip } from "./ServerStatusChip";
import { ThemeToggle } from "./ThemeToggle";

export const AppHeader = ({
  title,
  section,
  navId,
  icon: Icon,
}: {
  title: string;
  section?: string;
  navId?: NavigationId;
  icon?: LucideIcon;
}) => {
  const { copy } = useLanguage();
  const admin = useAudience() === "admin";
  const mark = Icon && navId ? <Icon aria-hidden="true" className={cn("size-4 shrink-0", iconTone(navId))} /> : null;
  const desktopMark = mark && <span className="hidden shrink-0 lg:inline-flex">{mark}</span>;

  return (
    <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b bg-background px-4 sm:gap-3 sm:px-6">
      <div className="flex shrink-0 items-center gap-1 lg:hidden">
        <MobileNavigation />
        <Link
          to="/"
          className={cn(
            "rounded-lg font-heading text-sm font-extrabold tracking-tight focus-visible:outline-2 focus-visible:outline-ring",
            mark && "grid size-8 place-items-center",
          )}
        >
          {mark}
          <span className={mark ? "sr-only" : undefined}>SSAL.GG</span>
        </Link>
      </div>
      <div className="min-w-0 flex-1">
        {section ? (
          // 묶음 안의 화면이면 어느 묶음인지 앞에 적는다. 묶음에는 따로 화면이 없어 링크로 만들지 않는다.
          <nav aria-label={copy.app.breadcrumbLabel}>
            <ol className="flex min-w-0 items-center gap-1.5 text-sm">
              <li className="hidden shrink-0 items-center gap-1.5 text-muted-foreground sm:flex">
                {section}
                <ChevronRight aria-hidden="true" className="size-3.5" />
              </li>
              <li aria-current="page" className="flex min-w-0 items-center gap-2">
                {desktopMark}
                <h1 className="truncate font-semibold">{title}</h1>
              </li>
            </ol>
          </nav>
        ) : (
          <div className="flex min-w-0 items-center gap-2">
            {desktopMark}
            <h1 className="truncate text-sm font-semibold">{title}</h1>
          </div>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-1 sm:gap-2">
        {/* 관리자 앱에서만: 어느 쪽 앱인지와 서버 상태. 서버 상태는 로그인이 필요한 요청이라, 유저 앱에서 부르면
            브라우저가 유저에게 로그인 창을 띄운다(config/audience.ts). */}
        {admin && <Badge variant="outline" className="hidden sm:inline-flex">{copy.app.adminBadge}</Badge>}
        {admin && <ServerStatusChip />}
        <LanguageMenu />
        <ThemeToggle />
        {/* 로그인·회원가입은 진짜 계정이 생길 때까지 숨긴다. 켜고 끄는 곳은 config/features.ts. */}
        {features.authMenu && <AuthMenu />}
      </div>
    </header>
  );
};

const MobileNavigation = () => {
  const { copy } = useLanguage();
  const [open, setOpen] = useState(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger render={<Button type="button" variant="ghost" size="icon-sm" />}>
        <Menu aria-hidden="true" />
        <span className="sr-only">{copy.app.openNavigation}</span>
      </SheetTrigger>
      <SheetContent side="left" className="gap-0 border-sidebar-border bg-sidebar p-0 text-sidebar-foreground">
        <SheetHeader className="h-14 shrink-0 justify-center border-b border-sidebar-border px-5 py-0">
          <SheetTitle
            render={<Link to="/" onClick={() => setOpen(false)} />}
            className="w-fit text-left text-lg font-extrabold tracking-tight"
          >
            SSAL.GG
          </SheetTitle>
          <SheetDescription className="sr-only">{copy.app.navigationDescription}</SheetDescription>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-3 py-4">
          <NavigationMenu onNavigate={() => setOpen(false)} />
        </div>
      </SheetContent>
    </Sheet>
  );
};

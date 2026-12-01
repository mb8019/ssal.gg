import { Users } from "lucide-react";
import { useLocation } from "react-router-dom";

import { isNavigationPathActive, navigationFor } from "@/config/navigation";
import { useAudience } from "@/hooks/useAudience";
import { useLanguage } from "@/hooks/useLanguage";

import { NavigationGroupItem } from "./NavigationGroupItem";
import { NavigationLinkItem } from "./NavigationLinkItem";

export const NavigationMenu = ({ onNavigate }: { onNavigate?: () => void }) => {
  const location = useLocation();
  const { copy } = useLanguage();
  const audience = useAudience();
  // 관리자 앱에만 유저 화면으로 가는 링크를 둔다. 유저 앱의 메뉴에는 관리자 화면으로 가는 링크가 없다: 유저에게
  // 그런 단추가 보이면 궁금해서 눌러 보게 될 뿐이다. 관리자는 화면 맨 아래의 "관리자 접속"으로 들어간다(AppFooter).
  const other = audience === "admin" ? { href: "/", label: copy.app.toUserSite, icon: Users } : null;

  return (
    <nav aria-label={copy.app.navigationLabel} className="space-y-1">
      {navigationFor(audience).map((entry) => entry.type === "group" ? (
        <NavigationGroupItem
          key={entry.id}
          group={entry}
          pathname={location.pathname}
          onNavigate={onNavigate}
        />
      ) : (
        <NavigationLinkItem
          key={entry.id}
          item={entry}
          active={isNavigationPathActive(location.pathname, entry.href)}
          onNavigate={onNavigate}
        />
      ))}
      {/* 유저 앱으로 넘어가는 링크. 앱 안의 화면 전환(Link)이 아니라 주소를 새로 연다. 관리자 앱의 Link는 모두
          /admin 안에 머물기 때문이다. */}
      {other && (
        <div className="mt-3 border-t border-sidebar-border pt-3">
          <a
            href={other.href}
            className="flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm text-muted-foreground transition-colors hover:bg-sidebar-accent/60 hover:text-sidebar-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sidebar-ring"
          >
            <other.icon aria-hidden="true" className="size-4 shrink-0" />
            <span className="truncate">{other.label}</span>
          </a>
        </div>
      )}
    </nav>
  );
};

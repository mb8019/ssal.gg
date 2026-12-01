import { Link } from "react-router-dom";

import type { NavigationLink } from "@/config/navigation";
import { iconTone } from "@/config/tones";
import { useLanguage } from "@/hooks/useLanguage";
import { cn } from "@/lib/utils";

export const NavigationLinkItem = ({
  item,
  active,
  onNavigate,
}: {
  item: NavigationLink;
  active: boolean;
  onNavigate?: () => void;
}) => {
  const { copy } = useLanguage();
  const Icon = item.icon;

  return (
    <Link
      to={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex h-10 items-center gap-3 rounded-md px-3 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sidebar-ring",
        active
          ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
          : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-foreground",
      )}
      onClick={onNavigate}
    >
      <Icon aria-hidden="true" className={cn("size-4 shrink-0", iconTone(item.id))} />
      {/* 사이드바를 좁히면 이름이 줄바꿈되어 칸을 넘치지 않고 뒤가 말줄임표로 줄어든다. */}
      <span className="truncate">{copy.nav[item.id]}</span>
    </Link>
  );
};

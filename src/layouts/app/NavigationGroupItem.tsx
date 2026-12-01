import { useState } from "react";
import { ChevronRight } from "lucide-react";

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  isNavigationPathActive,
  type NavigationGroup,
} from "@/config/navigation";
import { iconTone } from "@/config/tones";
import { useLanguage } from "@/hooks/useLanguage";
import { cn } from "@/lib/utils";

import { NavigationLinkItem } from "./NavigationLinkItem";

export const NavigationGroupItem = ({
  group,
  pathname,
  onNavigate,
}: {
  group: NavigationGroup;
  pathname: string;
  onNavigate?: () => void;
}) => {
  const { copy } = useLanguage();
  const groupActive = pathname.startsWith(group.basePath);
  const [open, setOpen] = useState(groupActive);
  const [wasActive, setWasActive] = useState(groupActive);
  const Icon = group.icon;

  // 그룹 바깥에서 그룹 내부 경로로 진입하면 펼친다. groupActive가 바뀌는 순간에만
  // 조정하므로, 그룹 안에 머무는 동안 사용자가 직접 접은 상태는 그대로 유지된다.
  // 렌더 중 state 조정은 effect + setState의 연쇄 렌더를 피하는 React 권장 패턴이다.
  if (groupActive !== wasActive) {
    setWasActive(groupActive);
    if (groupActive) setOpen(true);
  }

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <CollapsibleTrigger
        className={cn(
          "group flex h-10 w-full items-center gap-3 rounded-md px-3 text-sm font-medium transition-colors hover:bg-sidebar-accent/60 hover:text-sidebar-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sidebar-ring",
          groupActive && !open && "bg-sidebar-accent",
          groupActive ? "text-sidebar-foreground" : "text-muted-foreground",
        )}
      >
        <Icon aria-hidden="true" className={cn("size-4 shrink-0", iconTone(group.id))} />
        <span className="min-w-0 flex-1 truncate text-left">{copy.nav[group.id]}</span>
        <ChevronRight
          aria-hidden="true"
          className="size-4 shrink-0 transition-transform duration-200 group-data-[panel-open]:rotate-90"
        />
      </CollapsibleTrigger>

      <CollapsibleContent>
        <div className="ms-5 mt-1 space-y-1 border-s border-sidebar-border ps-2">
          {group.children.map((item) => (
            <NavigationLinkItem
              key={item.id}
              item={item}
              active={isNavigationPathActive(pathname, item.href)}
              onNavigate={onNavigate}
            />
          ))}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
};

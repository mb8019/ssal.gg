import { Link } from "react-router-dom";

import { NavigationMenu } from "./NavigationMenu";
import { SidebarResizeHandle } from "./SidebarResizeHandle";
import type { SidebarWidthControls } from "./useSidebarWidth";

// 너비는 AppLayout이 --sidebar-width로 넘긴다. 본문 왼쪽 여백도 같은 값을 써서 둘이 어긋나지 않는다.
export const AppSidebar = ({ sidebar }: { sidebar: SidebarWidthControls }) => (
  <aside className="fixed inset-y-0 left-0 z-30 hidden w-(--sidebar-width) border-r border-sidebar-border bg-sidebar text-sidebar-foreground lg:flex lg:flex-col">
    <div className="flex h-14 shrink-0 items-center border-b border-sidebar-border px-5">
      <Link to="/" className="font-heading text-lg font-extrabold tracking-tight">
        SSAL.GG
      </Link>
    </div>

    <div className="min-h-0 flex-1 overflow-y-auto px-3 py-4">
      <NavigationMenu />
    </div>

    <SidebarResizeHandle sidebar={sidebar} />
  </aside>
);

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";

import { useLanguage } from "@/hooks/useLanguage";

import { clampSidebarWidth, SIDEBAR_WIDTH, type SidebarWidthControls } from "./useSidebarWidth";

const KEY_TARGETS: Record<string, (width: number) => number> = {
  ArrowLeft: (width) => width - SIDEBAR_WIDTH.step,
  ArrowRight: (width) => width + SIDEBAR_WIDTH.step,
  Home: () => SIDEBAR_WIDTH.min,
  End: () => SIDEBAR_WIDTH.max,
};

/**
 * 사이드바 오른쪽 가장자리를 끌어 너비를 바꾼다.
 *
 * 마우스 없이도 쓸 수 있게 창 분할선(role="separator") 규칙을 따른다. 초점을 두고 좌우 방향키로 16px씩,
 * Home/End로 가장 좁게/넓게 바꾼다. 두 번 누르면 처음 너비로 돌아간다.
 */
export const SidebarResizeHandle = ({ sidebar }: { sidebar: SidebarWidthControls }) => {
  const { copy } = useLanguage();
  // 끄는 중인지는 이벤트가 올 때마다 곧바로 알아야 해서 ref에 둔다. state는 커서·선 색처럼 화면에 필요한 것만 따라간다.
  // offset은 잡은 자리와 가장자리 사이의 거리라, 가장자리에서 조금 떨어진 곳을 잡아도 너비가 튀지 않는다.
  const drag = useRef<{ offset: number; width: number } | null>(null);
  const [dragging, setDragging] = useState(false);

  // 끄는 동안 포인터가 본문 위로 나가도 커서가 바뀌지 않고 글자도 선택되지 않게 한다.
  useEffect(() => {
    if (!dragging) return;

    const { cursor, userSelect } = document.body.style;
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";

    return () => {
      document.body.style.cursor = cursor;
      document.body.style.userSelect = userSelect;
    };
  }, [dragging]);

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;

    event.preventDefault();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    drag.current = { offset: event.clientX - sidebar.width, width: sidebar.width };
    setDragging(true);
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!drag.current) return;

    const width = clampSidebarWidth(event.clientX - drag.current.offset);
    drag.current.width = width;
    sidebar.resize(width);
  };

  // 끄는 동안에는 화면만 바꾸고, 끝날 때 한 번만 저장한다. 한 번 끝내면 뒤따르는 이벤트는 무시한다.
  // 손을 뗐으면 뗀 자리에서, 창 전환처럼 포인터를 빼앗겼으면(lostpointercapture·pointercancel) 마지막으로 끈 너비에서 끝낸다.
  // 이걸 빠뜨리면 끄는 상태가 풀리지 않아 사이트 전체의 커서가 ↔로 남고 글자 선택도 막혔다.
  const finishDrag = (width?: number) => {
    const current = drag.current;
    if (!current) return;

    drag.current = null;
    setDragging(false);
    sidebar.save(width ?? current.width);
  };

  const handlePointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (drag.current) finishDrag(event.clientX - drag.current.offset);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const target = KEY_TARGETS[event.key];
    if (!target) return;

    event.preventDefault();
    sidebar.save(target(sidebar.width));
  };

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={copy.app.resizeSidebar}
      aria-valuemin={SIDEBAR_WIDTH.min}
      aria-valuemax={SIDEBAR_WIDTH.max}
      aria-valuenow={sidebar.width}
      tabIndex={0}
      title={copy.app.resizeSidebarHint}
      data-dragging={dragging || undefined}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={() => finishDrag()}
      onLostPointerCapture={() => finishDrag()}
      onKeyDown={handleKeyDown}
      onDoubleClick={sidebar.reset}
      className="group absolute inset-y-0 -right-1.5 w-3 cursor-col-resize touch-none outline-none"
    >
      {/* 평소에는 사이드바 테두리만 보이고, 가리키거나 초점이 오거나 끄는 동안에만 잡을 곳이 드러난다. */}
      <span
        aria-hidden="true"
        className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 transition-colors group-hover:bg-ring/60 group-focus-visible:bg-ring group-data-[dragging]:bg-ring"
      />
    </div>
  );
};

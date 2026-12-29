"use client";

import { useRef } from "react";

/** Press and hold (or right-click) a list row. The tap that ends a hold opens nothing. */
export function useHold(onHold: (key: string) => void) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const start = useRef({ x: 0, y: 0 });
  const held = useRef(false);
  const stop = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  return (key: string) => ({
    onPointerDown: (e: React.PointerEvent) => {
      stop();
      held.current = false;
      start.current = { x: e.clientX, y: e.clientY };
      timer.current = setTimeout(() => {
        held.current = true;
        onHold(key);
      }, 500);
    },
    // a finger that scrolls is not holding
    onPointerMove: (e: React.PointerEvent) => {
      if (Math.abs(e.clientX - start.current.x) + Math.abs(e.clientY - start.current.y) > 12) stop();
    },
    onPointerUp: stop,
    onPointerCancel: stop,
    onPointerLeave: stop,
    onContextMenu: (e: React.MouseEvent) => {
      e.preventDefault();
      stop();
      held.current = true;
      onHold(key);
    },
    onClickCapture: (e: React.MouseEvent) => {
      if (!held.current) return;
      held.current = false;
      e.preventDefault();
      e.stopPropagation();
    },
    style: { WebkitTouchCallout: "none", WebkitUserSelect: "none", userSelect: "none" } as React.CSSProperties,
  });
}

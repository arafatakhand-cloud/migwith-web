"use client";

import { useEffect, useId, useSyncExternalStore } from "react";

// 🎟 The popups that open by themselves after login take turns, so two never lie
// on top of each other. The one on screen stays until it is closed; then, after a
// short pause (a double tap must not close the next one too), the waiting one
// with the lowest number here opens. Popups the person opens (Daily Spin in the
// side menu …) do not wait.
export const POPUP_ORDER = { announcement: 1, birthday: 2, dailySpin: 3, fbGroup: 4 } as const;

const PAUSE_MS = 400;
const waiting = new Map<string, number>();
const subs = new Set<() => void>();
let current = "";
let pause: ReturnType<typeof setTimeout> | undefined;

function next() {
  if (current || pause) return;
  const first = [...waiting].sort((a, b) => a[1] - b[1])[0];
  if (!first) return;
  current = first[0];
  subs.forEach((f) => f());
}

/** True while a popup that wants to be open may show itself. */
export function usePopupTurn(wantsOpen: boolean, order: number): boolean {
  const id = useId();
  useEffect(() => {
    if (!wantsOpen) return;
    waiting.set(id, order);
    next();
    return () => {
      waiting.delete(id);
      if (current !== id) return;
      current = "";
      subs.forEach((f) => f());
      pause = setTimeout(() => {
        pause = undefined;
        next();
      }, PAUSE_MS);
    };
  }, [wantsOpen, order, id]);
  return useSyncExternalStore(
    (f) => (subs.add(f), () => subs.delete(f)),
    () => wantsOpen && current === id,
    () => false
  );
}

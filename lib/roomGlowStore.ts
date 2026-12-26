"use client";

import { useSyncExternalStore } from "react";

// 🔦 open room tabs with something new in them (TopBar knows): a dot on the Night
// tab strip and on Rooms in the bottom menu
const NONE: Set<string> = new Set();
let glow = NONE;
const subs = new Set<() => void>();
export function setRoomsGlow(v: Set<string>) {
  if (v.size === glow.size && Array.from(v).every((r) => glow.has(r))) return;
  glow = v;
  subs.forEach((f) => f());
}
export const useRoomsGlow = () =>
  useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => glow, () => NONE);

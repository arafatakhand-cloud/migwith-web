"use client";

import { useSyncExternalStore } from "react";

// 🔦 an open room tab has something new (TopBar knows) → a dot on Rooms in the bottom menu
let glow = false;
const subs = new Set<() => void>();
export function setRoomsGlow(v: boolean) {
  if (v === glow) return;
  glow = v;
  subs.forEach((f) => f());
}
export const useRoomsGlow = () =>
  useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => glow, () => false);

"use client";

import { useEffect, useState } from "react";
import { doc, onSnapshot } from "../../../lib/cloud";
import { db } from "../../../lib/firebase";

// 👑 miGlife's own looks on miglife's profile, like the app's MiglifeLook.kt
// (three turning 3D marks) and MiglifeFlat.kt (eight more). miglife picks one in
// the app's Secret → miGlife look; it is kept as "!look|obsidian" in
// app_settings/rainbow_names.names. "off" = the profile as for everyone.
// Pictures: public/miglife/ (copied from the app's res).

type Kind = "solid" | "eclipse" | "sign" | "big" | "ring";
type Button = { bg: string[]; ink: string };

export type MgLook = {
  id: string;
  kind: Kind;
  page: string[];
  ink: string;
  muted: string;
  dark: Button;
  day?: Button;
  /** solid: the turning mark's size and sway, its shadow and the photo's rim */
  scale?: number;
  mid?: number;
  amp?: number;
  shade?: string;
  edge?: string[];
  /** ring looks */
  glow?: string;
  mark?: "crown" | "seal" | "logo" | "tag" | "star";
  ring?: string[];
  face?: string[];
  faceInk?: string;
  name?: string[];
  pill?: string;
  pillBack?: string[];
  pillInk?: string;
  pillEdge?: string;
};

const NIGHT_INK = "#F5F3FF";
const NIGHT_MUTED = "#A8A2CC";
const BRAND: Button = { bg: ["#3D7BFF", "#8B5CFF"], ink: "#FFFFFF" };
const PALE: Button = { bg: ["#FFFFFF", "#F1EEFB"], ink: "#17133A" };
const DEEP: Button = { bg: ["#2A2454", "#17133A"], ink: "#FFFFFF" };
const GOLD_NAME = ["#FFE9A8", "#FFC83D", "#FFF1C4"];

const ring = (l: Omit<MgLook, "kind" | "ink" | "muted" | "dark">): MgLook => ({ ...l, kind: "ring", ink: NIGHT_INK, muted: NIGHT_MUTED, dark: BRAND });

export const MIGLIFE_LOOKS: MgLook[] = [
  {
    id: "obsidian", kind: "solid", page: ["#2A1E12", "#0A0810", "#060509"], ink: "#F8EFDC", muted: "#A3957A", scale: 1, mid: 31.5, amp: 3.4,
    shade: "rgba(0,0,0,.6)", edge: ["#FFE3A0", "#8A5E1E", "#3A2A12", "#E9B75A"], dark: { bg: ["#F6D58C", "#C98B33"], ink: "#2A1A05" },
  },
  {
    id: "crystal", kind: "solid", page: ["#3A2B9A", "#150F42", "#0B0824"], ink: "#F5F3FF", muted: "#A9A1DC", scale: 1.24, mid: 36, amp: 8,
    shade: "rgba(0,0,0,.6)", edge: ["#CFE0FF", "#7D6BFF", "#4B3FB0", "#FFC4DC"], dark: { bg: ["#5B8BFF", "#9A6BFF"], ink: "#FFFFFF" },
  },
  {
    id: "pearl", kind: "solid", page: ["#FFFFFF", "#EFEBE8", "#DED8D5"], ink: "#241C33", muted: "#8D8284", scale: 1, mid: 36, amp: 8,
    shade: "rgba(107,92,88,.28)", edge: ["#F3D79B", "#E6E0DA", "#D9D2CC", "#D8A95A"], dark: { bg: ["#2E2440", "#241C33"], ink: "#FFFFFF" },
  },
  { id: "eclipse", kind: "eclipse", page: ["#05040B", "#05040B", "#0F0C26"], ink: "#FFFFFF", muted: NIGHT_MUTED, dark: PALE, day: DEEP },
  { id: "signature", kind: "sign", page: ["#F6F0E2", "#F6F0E2", "#F6F0E2"], ink: "#1C1838", muted: "#6E6751", dark: { bg: ["#3546B5", "#2B3AA0"], ink: "#FFFFFF" } },
  { id: "bigname", kind: "big", page: ["#3D7BFF", "#6B5CFF", "#8B5CFF"], ink: "#FFFFFF", muted: "#E4DEFF", dark: PALE, day: DEEP },
  ring({
    id: "gold", page: ["#46350F", "#251C1C", "#0F0C26"], glow: "#FFC83D", mark: "crown", name: GOLD_NAME,
    ring: ["#FFF1C4", "#E0A31C", "#FFE08A", "#B87A06", "#FFF1C4"], face: ["#2A2150", "#0F0C26"], faceInk: "#FFD978",
    pill: "Founder", pillBack: ["#FFE08A", "#FFC23D"], pillInk: "#4A3000",
  }),
  ring({
    id: "seal", page: ["#33257F", "#1D1650", "#0F0C26"], glow: "#6B5CFF", mark: "seal", name: ["#8FB1FF", "#B79BFF"],
    ring: ["#3D7BFF", "#8B5CFF", "#3D7BFF"], face: ["#3D7BFF", "#8B5CFF"], faceInk: "#FFFFFF",
    pill: "Official", pillBack: ["#6B5CFF44", "#6B5CFF44"], pillInk: "#C9BEFF",
  }),
  ring({
    id: "logo", page: ["#20477C", "#162750", "#0F0C26"], glow: "#5E9FEA", mark: "logo", name: ["#8FC0F5", "#FFA047"],
    ring: ["#5E9FEA", "#5E9FEA", "#5E9FEA", "#5E9FEA", "#FF7A1A", "#FF7A1A", "#5E9FEA"], face: ["#5E9FEA", "#3B76C4"], faceInk: "#FFFFFF",
    pill: "Founder of miGlife", pillBack: ["#FF7A1A3D", "#FF7A1A3D"], pillInk: "#FFB27A",
  }),
  ring({
    id: "blackcard", page: ["#2A2415", "#15120F", "#0B0A08"], glow: "#000000", mark: "tag", name: GOLD_NAME,
    ring: ["#FFE9A8", "#7A5A12", "#FFD978", "#7A5A12", "#FFE9A8"], face: ["#33302A", "#0B0A08"], faceInk: "#FFD978",
    pill: "Founder · No. 1", pillBack: ["#0B0A08", "#0B0A08"], pillInk: "#FFD978", pillEdge: "#7A5A12",
  }),
  ring({
    id: "aurora", page: ["#274E9E", "#2A1C55", "#0F0C26"], glow: "#8B5CFF", mark: "star", name: ["#7FD4FF", "#B79BFF", "#FF9BC4"],
    ring: ["#7FD4FF", "#8B5CFF", "#FF4D7D", "#7FD4FF"], face: ["#1C2C6E", "#5B2A8C"], faceInk: "#FFFFFF",
    pill: "Founder", pillBack: ["#3D7BFF77", "#8B5CFF77", "#FF4D7D77"], pillInk: "#FFFFFF",
  }),
];

/** The chosen look: undefined while loading, null when it is off (or this is not miglife). */
export function useMiglifeLook(mine: boolean): MgLook | null | undefined {
  const [id, setId] = useState<string | null>(null);
  useEffect(() => {
    if (!mine) return;
    return onSnapshot(
      doc(db, "app_settings", "rainbow_names"),
      (s) => {
        const mark = ((s.get("names") as unknown[]) || []).map((n) => String(n).trim().toLowerCase()).find((n) => n.startsWith("!look|"));
        setId(mark ? mark.slice(6) : "obsidian");
      },
      () => setId("obsidian")
    );
  }, [mine]);
  if (!mine) return null;
  return id === null ? undefined : (MIGLIFE_LOOKS.find((l) => l.id === id) ?? null);
}

/** The 48 small pictures of one turning mark: count, then each length, then the WebP pictures. */
export async function loadFrames(id: string, from: number, to: number): Promise<ImageBitmap[]> {
  const res = await fetch(`/miglife/mg_${id}.bin`);
  if (!res.ok) throw new Error("no frames");
  const data = await res.arrayBuffer();
  const view = new DataView(data);
  const n = view.getInt32(0);
  let at = 4 + 4 * n;
  const parts: Blob[] = [];
  for (let i = 0; i < n; i++) {
    const size = view.getInt32(4 + 4 * i);
    parts.push(new Blob([data.slice(at, at + size)], { type: "image/webp" }));
    at += size;
  }
  return Promise.all(parts.slice(from, to + 1).map((p) => createImageBitmap(p)));
}

/** A one-colour picture painted in [colour]. */
export function Tinted({ src, colour, className, style }: { src: string; colour: string; className?: string; style?: React.CSSProperties }) {
  return (
    <span
      aria-hidden
      className={`inline-block shrink-0 ${className || ""}`}
      style={{ background: colour, WebkitMask: `url(${src}) center / contain no-repeat`, mask: `url(${src}) center / contain no-repeat`, ...style }}
    />
  );
}

export function Star({ size, colour }: { size: number; colour: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden className="shrink-0">
      <path d="M50 2Q56 44 98 50Q56 56 50 98Q44 56 2 50Q44 44 50 2Z" fill={colour} />
    </svg>
  );
}

/** Photo, or the letter m on the look's own colour. */

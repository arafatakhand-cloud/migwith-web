"use client";

import { useEffect, useRef, useState } from "react";

/*
 * 😂 Animated emoji in private chat (miglife 2026-12-03, size 25), same as the app
 * (AnimatedEmoji.kt). A message that is ONLY 1–3 emojis shows them without a bubble,
 * as Google's Noto animated emoji (open licence, fonts.gstatic.com): they play 3 times
 * and stop; a click plays them again. An emoji with no animation (flags …) shows as is.
 */

type LottieModule = typeof import("lottie-web/build/player/lottie_light");
let lottiePromise: Promise<LottieModule> | null = null;
const loadLottie = () => (lottiePromise ??= import("lottie-web/build/player/lottie_light"));
const cache = new Map<string, Promise<unknown | null>>();
const fetchAnim = (code: string) => {
  if (!cache.has(code)) {
    cache.set(
      code,
      fetch(`https://fonts.gstatic.com/s/e/notoemoji/latest/${code}/lottie.json`)
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
    );
  }
  return cache.get(code)!;
};

const seg = typeof Intl !== "undefined" && "Segmenter" in Intl ? new Intl.Segmenter(undefined, { granularity: "grapheme" }) : null;

/** The emojis of a message that is only 1–3 emojis (no words), else null. */
export function emojiOnly(text: string, max = 3): string[] | null {
  const t = (text || "").trim();
  if (!t || t.length > 48 || !seg) return null;
  const out: string[] = [];
  for (const { segment } of seg.segment(t)) {
    if (!segment.trim()) continue;
    if (!/^\p{Extended_Pictographic}/u.test(segment) || /[\p{L}\p{N}]/u.test(segment)) return null;
    out.push(segment);
    if (out.length > max) return null;
  }
  return out.length ? out : null;
}

const notoCode = (e: string) =>
  [...e]
    .map((c) => c.codePointAt(0)!)
    .filter((cp) => cp !== 0xfe0f)
    .map((cp) => cp.toString(16))
    .join("_");

export function AnimatedEmoji({ emoji, size = 25 }: { emoji: string; size?: number }) {
  const box = useRef<HTMLSpanElement>(null);
  const [ok, setOk] = useState(false);
  const [plays, setPlays] = useState(0);
  useEffect(() => {
    let alive = true;
    let anim: { destroy: () => void } | null = null;
    Promise.all([loadLottie(), fetchAnim(notoCode(emoji))]).then(([lottie, data]) => {
      if (!alive || !data || !box.current) return;
      box.current.innerHTML = "";
      let left = 3;
      const a = lottie.default.loadAnimation({ container: box.current, renderer: "svg", loop: false, autoplay: true, animationData: data as object });
      a.addEventListener("complete", () => {
        if (--left > 0) a.goToAndPlay(0, true);
      });
      anim = a;
      setOk(true);
    });
    return () => {
      alive = false;
      anim?.destroy();
    };
  }, [emoji, plays]);
  return (
    <span
      onClick={(e) => (e.stopPropagation(), setPlays((n) => n + 1))}
      className="relative inline-flex items-center justify-center"
      style={{ width: size, height: size }}
    >
      <span ref={box} className="absolute inset-0" />
      {!ok && <span style={{ fontSize: size * 0.78, lineHeight: 1 }}>{emoji}</span>}
    </span>
  );
}

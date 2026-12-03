"use client";

import { useEffect, useRef, useState } from "react";

/*
 * 😂 Animated emoji in private chat (miglife 2026-12-03, size 25), same as the app
 * (AnimatedEmoji.kt). A message that is ONLY 1–3 emojis shows them without a bubble,
 * as Google's Noto animated emoji (open licence, fonts.gstatic.com): they play 3 times
 * and stop; a click plays them again. An emoji with no animation (flags …) shows as is.
 *
 * 🔊 Emoji sounds: a new emoji message plays a short, quiet sound for its kind (😂 laugh ·
 * ❤️ heartbeat · 😢 sad · 😡 grr · 👏 claps · 🎉 party · 🔥 whoosh · 😮 wow · else a pop),
 * once, and again on a click. On by default; Settings › Emoji sounds turns it off.
 * The browser lets a page play sound only after the first tap / click on it.
 * Sounds: /sounds/emoji (CC0, see CREDITS.txt there).
 */

const SOUND_KEY = "miglife.emojiSounds";
export const emojiSoundsOn = () => {
  try {
    return localStorage.getItem(SOUND_KEY) !== "off";
  } catch {
    return true;
  }
};
export const setEmojiSounds = (on: boolean) => {
  try {
    localStorage.setItem(SOUND_KEY, on ? "on" : "off");
  } catch {}
};
const LAUGH = new Set([0x1f602, 0x1f923, 0x1f606, 0x1f604, 0x1f601, 0x1f639, 0x1f605, 0x1f600, 0x1f603, 0x1f92d]);
const HEART = new Set([0x2764, 0x1f496, 0x1f495, 0x1f49e, 0x1f493, 0x1f497, 0x1f498, 0x1f49d, 0x2763, 0x1f9e1, 0x1f49b, 0x1f49a, 0x1f499, 0x1f49c, 0x1f5a4, 0x1f90d, 0x1f90e, 0x1f970, 0x1f60d, 0x1f618, 0x1f617, 0x1f619, 0x1f61a, 0x1f48b]);
const SAD = new Set([0x1f622, 0x1f62d, 0x1f61e, 0x1f614, 0x1f97a, 0x1f63f, 0x1f494, 0x1f61f, 0x1f625, 0x2639, 0x1f641]);
const GRR = new Set([0x1f621, 0x1f620, 0x1f92c, 0x1f47f, 0x1f4a2, 0x1f624]);
const CLAP = new Set([0x1f44f, 0x1f64c]);
const PARTY = new Set([0x1f389, 0x1f973, 0x1f38a, 0x1f386, 0x1f387, 0x2728]);
const WHOOSH = new Set([0x1f525, 0x1f4a8, 0x1f680, 0x26a1]);
const WOW = new Set([0x1f62e, 0x1f62f, 0x1f632, 0x1f631, 0x1f92f, 0x1f633]);
const kindOf = (e: string) => {
  const cp = e.codePointAt(0) || 0;
  return LAUGH.has(cp) ? "laugh" : HEART.has(cp) ? "heart" : SAD.has(cp) ? "sad" : GRR.has(cp) ? "grr" : CLAP.has(cp) ? "clap" : PARTY.has(cp) ? "party" : WHOOSH.has(cp) ? "whoosh" : WOW.has(cp) ? "wow" : "pop";
};
const playedMsgs = new Set<string>();
/** Plays the emoji's sound. onceKey = a message id: that message plays only once. */
export function playEmojiSound(emoji: string, onceKey?: string) {
  if (!emojiSoundsOn()) return;
  if (onceKey) {
    if (playedMsgs.has(onceKey)) return;
    playedMsgs.add(onceKey);
  }
  try {
    const a = new Audio(`/sounds/emoji/${kindOf(emoji)}.mp3`);
    a.volume = 0.55;
    void a.play().catch(() => {}); // before the first tap the browser says no: stay quiet
  } catch {}
}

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

/** soundKey = the message id, when the message just came in (plays its sound once). */
export function AnimatedEmoji({ emoji, size = 25, soundKey }: { emoji: string; size?: number; soundKey?: string }) {
  const box = useRef<HTMLSpanElement>(null);
  const [ok, setOk] = useState(false);
  const [plays, setPlays] = useState(0);
  useEffect(() => {
    if (soundKey) playEmojiSound(emoji, soundKey);
  }, [soundKey, emoji]);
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
      onClick={(e) => (e.stopPropagation(), setPlays((n) => n + 1), playEmojiSound(emoji))}
      className="relative inline-flex items-center justify-center"
      style={{ width: size, height: size }}
    >
      <span ref={box} className="absolute inset-0" />
      {!ok && <span style={{ fontSize: size * 0.78, lineHeight: 1 }}>{emoji}</span>}
    </span>
  );
}

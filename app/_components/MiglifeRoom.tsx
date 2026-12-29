"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { doc, getDoc } from "../../lib/cloud";
import { db } from "../../lib/firebase";
import { MIGLIFE_DISPLAY_NAME } from "../../lib/brand";
import { MIGLIFE_LOOKS, Star, Tinted, loadFrames, useMiglifeLook, type MgLook } from "./night/miglifeLooks";

// 👑 miGlife's look in a room and in lists, like the app's MiglifeLook.kt and
// MiglifeFlat.kt: the line (card, name, badge), the "has entered" strip and the
// arrival over the whole screen. The profile is in night/MiglifeTop.tsx.

// The ring looks: the name's colours and the "has entered" strip.
type Ring = { light: string; dark: string; strip: string; stripDark: string; bar: string; ink: string; inkDark: string };
const PLAIN_INK = { ink: "#4F4977", inkDark: "#CFC9EE" };
const RING: Record<string, Ring> = {
  gold: { light: "#A86A00,#D99A12,#A86A00", dark: "#FFE9A8,#FFC83D,#FFF1C4", strip: "#FFC83D4D,#FFC83D14", stripDark: "#FFC83D30,#FFC83D08", bar: "#FFC83D", ...PLAIN_INK },
  seal: { light: "#2F66E8,#7B45F2", dark: "#8FB1FF,#B79BFF", strip: "#E6E0FB,#E6E0FB", stripDark: "#221C4E,#221C4E", bar: "#8B5CFF", ...PLAIN_INK },
  logo: { light: "#3B76C4,#E0650F", dark: "#8FC0F5,#FFA047", strip: "#3B76C440,#FF7A1A2E", stripDark: "#3B76C455,#FF7A1A2E", bar: "#FF7A1A", ...PLAIN_INK },
  blackcard: { light: "#FFE9A8,#FFC83D,#FFF1C4", dark: "#FFE9A8,#FFC83D,#FFF1C4", strip: "#0B0A08,#2A2415", stripDark: "#0B0A08,#2A2415", bar: "#7A5A12", ink: "#D9CFB0", inkDark: "#D9CFB0" },
  aurora: { light: "#1C86D6,#7B45F2,#E0457F,#1C86D6", dark: "#7FD4FF,#B79BFF,#FF9BC4,#7FD4FF", strip: "#3D7BFF3D,#8B5CFF3D,#FF4D7D33", stripDark: "#3D7BFF44,#8B5CFF44,#FF4D7D2E", bar: "#B79BFF", ...PLAIN_INK },
};

// The cards the words stand on (colours: light theme / dark theme).
const CARD: Record<string, { c: string; cd: string; e: string; glow: string; ink: string; inkDark: string }> = {
  obsidian: { c: "#16121F,#07060C", cd: "#16121F,#07060C", e: "#FFE3A0,#8A5E1E,#3A2A12,#E9B75A", glow: "#E8A33C55", ink: "#F6EFE0", inkDark: "#F6EFE0" },
  crystal: { c: "#FFFFFF,#E9E4FF", cd: "#322A74,#1A154C", e: "#CFE0FF,#7D6BFF,#4B3FB0,#FFC4DC", glow: "#7B5CFF55", ink: "#1C1650", inkDark: "#F5F3FF" },
  pearl: { c: "#FFFFFF,#ECE8E6", cd: "#FFFFFF,#ECE8E6", e: "#F3D79B,#E6E0DA,#D9D2CC,#D8A95A", glow: "#C9A86A55", ink: "#241C33", inkDark: "#241C33" },
  blackcard: { c: "#0B0A08,#2A2415", cd: "#0B0A08,#2A2415", e: "#8A6A1E,#8A6A1E", glow: "transparent", ink: "#F4EBD3", inkDark: "#F4EBD3" },
};

const vars = (v: Record<string, string>) => v as CSSProperties;

/** True = the words go on the line under the name (cards, Eclipse, Big Name). */
export const miglifeBreaks = (look: MgLook) => look.kind !== "ring" || look.id === "blackcard";
/** True = the line is a card of the look's own colour (the words take its ink). */
export const miglifeIsCard = (look: MgLook) => look.kind === "solid" || look.kind === "sign" || look.id === "blackcard";

/** The classes and colours of miGlife's line. */
export function miglifeLine(look: MgLook): { className: string; style?: CSSProperties } {
  const card = CARD[look.id];
  if (card) {
    const style = vars({ "--mg-c": card.c, "--mg-cd": card.cd, "--mg-e": card.e, "--mg-glow": card.glow, "--mg-ink": card.ink, "--mg-inkd": card.inkDark });
    return { className: `mg-card ${look.kind === "solid" ? "mg-coin" : "mg-black"}`, style };
  }
  if (look.kind === "eclipse") return { className: "mg-eclipse" };
  if (look.kind === "sign") return { className: "mg-card mg-sign" };
  return { className: "" };
}

/** The mark that stands on the left of a 3D look's card. */
export function MiglifeCoin({ look }: { look: MgLook }) {
  if (look.kind !== "solid") return null;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`/miglife/mg_${look.id}_coin.webp`} alt="" aria-hidden className="mg-coin-img" />;
}

/** Crown, seal, star or FOUNDER tag, as big as [px]. */
function Badge({ mark, px }: { mark: MgLook["mark"]; px: number }) {
  if (mark === "crown") return <Tinted src="/miglife/mg_crown.webp" colour="var(--mg-crown, #D99A12)" className="align-middle" style={{ width: px * 1.2, height: px * 1.2 }} />;
  // eslint-disable-next-line @next/next/no-img-element
  if (mark === "seal") return <img src="/miglife/mg_seal.webp" alt="" aria-hidden className="inline-block align-middle" style={{ width: px * 1.2, height: px * 1.2 }} />;
  if (mark === "star")
    return (
      <span className="inline-block align-middle leading-none">
        <Star size={Math.round(px * 0.95)} colour="var(--mg-star, #7B45F2)" />
      </span>
    );
  return (
    <span className="inline-block rounded-[5px] border border-[#B88A1C] px-1 align-middle font-bold leading-[1.5] text-[#D9A520]" style={{ fontSize: px * 0.65 }}>
      FOUNDER
    </span>
  );
}

/** The name in the ring look's colours. [night] = dark-theme colours whatever the theme. */
function Shaded({ look, night }: { look: MgLook; night?: boolean }) {
  const r = RING[look.id];
  return (
    <span data-notranslate className={`mg-name ${look.mark === "star" ? "mg-flow" : ""}`} style={vars({ "--mg-l": night ? r.dark : r.light, "--mg-d": r.dark })}>
      {MIGLIFE_DISPLAY_NAME}
    </span>
  );
}

function Logo({ height }: { height: number }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/miglife/mg_logo.webp" alt={MIGLIFE_DISPLAY_NAME} className="inline-block align-middle" style={{ height, width: (height * 499) / 198 }} />;
}

/** What stands for the name on miGlife's line ([px] = the chat's text size). */
export function MiglifeName({ look, px }: { look: MgLook; px: number }) {
  if (look.kind === "sign") return null; // the signature under the words is the name
  if (look.kind === "big")
    return (
      <span data-notranslate className="mg-big font-extrabold" style={{ fontSize: "0.62em" }}>
        {MIGLIFE_DISPLAY_NAME}
      </span>
    );
  if (look.kind !== "ring")
    return (
      <span data-notranslate className={`font-extrabold ${look.kind === "eclipse" ? "mg-eclipse-name" : ""}`}>
        {MIGLIFE_DISPLAY_NAME}
      </span>
    );
  if (look.mark === "logo") return <Logo height={px * 1.41} />;
  return (
    <span className="font-extrabold">
      <Shaded look={look} night={look.id === "blackcard"} /> <Badge mark={look.mark} px={px} />
    </span>
  );
}

/** The strip "miGlife has entered" of the ring looks. */
export function MiglifeEntered({ look, px }: { look: MgLook; px: number }) {
  const r = RING[look.id];
  const style = vars({ "--mg-s": r.strip, "--mg-sd": r.stripDark, "--mg-bar": r.bar, "--mg-ink": r.ink, "--mg-inkd": r.inkDark });
  return (
    <div className={`mg-strip w-full text-left leading-snug ${look.id === "blackcard" ? "mg-strip-box" : ""}`} style={{ ...style, fontSize: px }}>
      {look.mark === "logo" ? <Logo height={px * 1.41} /> : (
        <>
          <Shaded look={look} night={look.id === "blackcard"} /> <Badge mark={look.mark} px={px} />
        </>
      )}
      <span className="mg-strip-ink">&nbsp;&nbsp;has entered</span>
    </div>
  );
}

/** The name with its badge in lists (the Friends list). */
export function MiglifeListName({ look, px }: { look: MgLook; px: number }) {
  if (look.mark === "logo") return <Logo height={px * 1.5} />;
  return (
    <span className="whitespace-nowrap font-extrabold">
      <Shaded look={look} /> <Badge mark={look.mark} px={look.mark === "star" ? px * 0.76 : px * 0.7} />
    </span>
  );
}

// ------------------------------------------------------------------ entering a room

/** The chosen look if it comes into a room over the whole screen (not the ring looks), else null. */
export async function miglifeArrival(): Promise<string | null> {
  let id = "obsidian";
  try {
    const snap = await getDoc(doc(db, "app_settings", "rainbow_names"));
    const mark = ((snap.get("names") as unknown[]) || []).map((n) => String(n).trim().toLowerCase()).find((n) => n.startsWith("!look|"));
    if (mark) id = mark.slice(6);
  } catch {
    /* no answer: the first look, like the app */
  }
  const look = MIGLIFE_LOOKS.find((l) => l.id === id);
  if (!look || look.kind === "ring") return null;
  // the turning mark's pictures are fetched ahead, so it starts at once
  if (look.kind === "solid") await fetch(`/miglife/mg_${look.id}.bin`).then((r) => r.blob()).catch(() => {});
  return look.id;
}

const SECONDS = 3.4;
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const part = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const soft = (x: number) => 1 - (1 - x) ** 3;
const both = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

// the 3D looks: which picture the turn stops at, the veil and its light
const TURN: Record<string, { rest: number; veil: string; glow: string }> = {
  obsidian: { rest: 29.5, veil: "#040308", glow: "#E8A33C" },
  crystal: { rest: 33, veil: "#070518", glow: "#7B5CFF" },
  pearl: { rest: 33, veil: "#0A0820", glow: "#FFE9C8" },
};

type Screen = { w: number; h: number; night: boolean };

function Solid({ look, t, screen }: { look: MgLook; t: number; screen: Screen }) {
  const { rest, veil, glow } = TURN[look.id];
  const canvas = useRef<HTMLCanvasElement>(null);
  const [frames, setFrames] = useState<ImageBitmap[]>([]);
  useEffect(() => {
    let alive = true;
    let list: ImageBitmap[] = [];
    loadFrames(look.id, 0, 36)
      .then((f) => {
        list = f;
        if (alive) setFrames(f);
        else f.forEach((x) => x.close());
      })
      .catch(() => {});
    return () => {
      alive = false;
      list.forEach((x) => x.close());
    };
  }, [look.id]);
  useEffect(() => {
    const c = canvas.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx || !frames.length) return;
    const wobble = part(t, 1.35, 3.2);
    const at = Math.floor(soft(part(t, 0, 1.35)) * rest + 2 * Math.sin(wobble * 2 * Math.PI) * (1 - wobble));
    const picture = frames[Math.max(0, Math.min(frames.length - 1, at))];
    if (c.width !== picture.width) {
      c.width = picture.width;
      c.height = picture.height;
    }
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.drawImage(picture, 0, 0);
  }, [t, frames, rest]);

  const out = soft(part(t, SECONDS - 0.45, SECONDS));
  const a = soft(part(t, 0, 0.6)) * (1 - out);
  const wide = Math.min(screen.w, 400);
  const scale = look.scale ?? 1;
  const side = wide * 0.89 * scale;
  const shine = part(t, 1.05, 1.75) * 1.25 - 0.25;
  const mask = `linear-gradient(90deg, #000 ${shine * 100}%, transparent ${(shine + 0.25) * 100}%)`;
  return (
    <>
      <div className="absolute inset-0" style={{ background: veil, opacity: 0.9 * a }} />
      <div className="absolute inset-0" style={{ background: `radial-gradient(circle ${screen.w * 0.8}px at 50% 42%, ${glow}52, transparent)`, opacity: a }} />
      <div className="absolute inset-x-0 flex flex-col items-center" style={{ top: Math.max(0, screen.h * 0.42 - side / 2) }}>
        <canvas
          ref={canvas}
          className="shrink-0"
          style={{ width: side, height: side, transform: `scale(${(0.25 + 0.75 * soft(part(t, 0, 1.35))) * (1 - 0.35 * out)})`, opacity: part(t, 0, 0.25) * (1 - out) }}
        />
        {/* the name shines in from left to right */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`/miglife/mg_${look.id}_word.webp`}
          alt="miGlife is here"
          className="relative"
          style={{ width: wide * 0.68, marginTop: -side * 0.1 * scale, opacity: 1 - out, transform: `translateY(${14 * (1 - soft(part(t, 1.05, 1.75)))}px)`, maskImage: mask, WebkitMaskImage: mask }}
        />
        <p className="relative text-[18px] font-medium text-[#E4DEF2]" style={{ marginTop: side * 0.02 * scale, opacity: part(t, 1.6, 2) * (1 - out) }}>
          is here
        </p>
      </div>
    </>
  );
}

function Eclipse({ t, screen }: { t: number; screen: Screen }) {
  const a = soft(part(t, 0, 0.9));
  const out = both(part(t, SECONDS - 0.95, SECONDS));
  const full = Math.min(screen.w, 430) * 0.295;
  const r = mix(mix(2, full, a), full * 0.06, out);
  const k = soft(part(t, 0.8, 1.4));
  return (
    <>
      <div className="absolute inset-0 bg-[#05040B]" style={{ opacity: 0.92 * a * (1 - out) }} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/miglife/mg_eclipse.webp"
        alt=""
        aria-hidden
        className="absolute max-w-none"
        style={{ width: r * 5, height: r * 5, left: screen.w / 2 - r * 2.5, top: screen.h / 2 - r * 2.5, transform: `rotate(${t * 7}deg)`, opacity: Math.min(1, a * 1.3) * (1 - part(t, SECONDS - 0.2, SECONDS)) }}
      />
      <div
        className="absolute inset-0 flex flex-col items-center justify-center"
        style={{ opacity: k * (1 - part(t, SECONDS - 1.05, SECONDS - 0.75)), transform: `translateY(${14 * (1 - k)}px)` }}
      >
        <p data-notranslate className="text-[38px] font-extrabold text-white">{MIGLIFE_DISPLAY_NAME}</p>
        <p className="text-[16px] text-[#CDBFA6]">is here</p>
      </div>
    </>
  );
}

function Signature({ t, screen }: { t: number; screen: Screen }) {
  const out = both(part(t, SECONDS - 0.8, SECONDS));
  const width = Math.min(306, screen.w * 0.8);
  const x = part(t, 0.35, 1.75) * 1.35 - 0.12;
  const reveal = `linear-gradient(93deg, #000 ${x * 100}%, transparent ${(x + 0.1) * 100}%)`;
  return (
    <>
      <div className="absolute inset-0" style={{ background: screen.night ? "#0B0920" : "#FBF8F1", opacity: 0.96 * soft(part(t, 0, 0.4)) * (1 - out) }} />
      <div className="absolute inset-0 flex flex-col items-center justify-center" style={{ opacity: 1 - out, transform: `translateY(${-40 * out}px)` }}>
        <div style={{ width, maskImage: reveal, WebkitMaskImage: reveal }}>
          <Tinted src="/miglife/mg_sign.webp" colour={screen.night ? "#F6F0E2" : "#23308F"} className="block" style={{ width, height: (width * 479) / 876 }} />
        </div>
        <p className="pt-2.5 text-[16px]" style={{ color: screen.night ? "#8A84AE" : "#6E6751", opacity: part(t, 1.6, 2) }}>
          just walked in
        </p>
      </div>
    </>
  );
}

// two doors: they close with the name on them, then open to the room
function BigName({ look, t, screen }: { look: MgLook; t: number; screen: Screen }) {
  if (t >= SECONDS) return null;
  const away = mix(mix(1, 0, soft(part(t, 0, 0.7))), 1.01, both(part(t, SECONDS - 1, SECONDS)));
  const spread = soft(part(t, 0.1, 1.8));
  const mid = screen.h / 2;
  const w = Math.min(screen.w, 430);
  const left = (screen.w - w) / 2;
  const u = w / 400;
  const nameTop = mid - 196 * u;
  return (
    <>
      {[-1, 1].map((dir) => {
        const doorTop = dir < 0 ? 0 : mid;
        return (
          <div
            key={dir}
            className="absolute inset-x-0 overflow-hidden"
            style={{ top: doorTop, height: mid, transform: `translateY(${dir * away * mid}px)`, backgroundImage: `linear-gradient(165deg, ${look.page.join(", ")})`, backgroundSize: `${screen.w}px ${screen.h}px`, backgroundPosition: `0 ${-doorTop}px` }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/miglife/mg_big_top.webp" alt="" aria-hidden className="absolute max-w-none" style={{ left: left + (mix(50, -9, spread) - 51) * u, top: nameTop - 12 * u - doorTop, width: 520 * u, height: 230.4 * u }} />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/miglife/mg_big_low.webp" alt="" aria-hidden className="absolute max-w-none" style={{ left: left + (-60 - mix(50, 0, spread)) * u, top: nameTop + 162 * u - doorTop, width: 520 * u, height: 230.4 * u }} />
          </div>
        );
      })}
    </>
  );
}

function Arrival({ look }: { look: MgLook }) {
  const [t, setT] = useState(0);
  const [screen] = useState<Screen>(() => ({ w: window.innerWidth, h: window.innerHeight, night: document.documentElement.dataset.theme === "dark_night" }));
  useEffect(() => {
    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const s = (now - t0) / 1000;
      setT(Math.max(0, Math.min(s, SECONDS)));
      if (s < SECONDS) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <div className="absolute inset-0 overflow-hidden">
      {look.kind === "solid" ? <Solid look={look} t={t} screen={screen} /> : look.kind === "eclipse" ? <Eclipse t={t} screen={screen} /> : look.kind === "sign" ? <Signature t={t} screen={screen} /> : <BigName look={look} t={t} screen={screen} />}
    </div>
  );
}

/** About 3.4 seconds over the room, takes no touches: "miGlife is here" in the chosen look. */
export function MiglifeArrival({ id }: { id: string }) {
  const look = MIGLIFE_LOOKS.find((l) => l.id === id);
  return look ? <Arrival look={look} /> : null;
}

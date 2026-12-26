"use client";

import { useEffect, useRef, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "../../../lib/firebase";
import { NightAvatar, presenceColor } from "./parts";
import { nightShort } from "./ProfileParts";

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

const LOOKS: MgLook[] = [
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
  return id === null ? undefined : (LOOKS.find((l) => l.id === id) ?? null);
}

/** The main button of the profile wears the look. */
export function miglifeButton(look: MgLook | null | undefined, dark: boolean): React.CSSProperties | undefined {
  if (!look) return undefined;
  const b = dark ? look.dark : (look.day ?? look.dark);
  return { backgroundImage: `linear-gradient(to bottom, ${b.bg.join(", ")})`, color: b.ink, boxShadow: `0 8px 20px ${b.bg[b.bg.length - 1]}55` };
}

/** The 48 small pictures of one turning mark: count, then each length, then the WebP pictures. */
async function loadFrames(id: string, from: number, to: number): Promise<ImageBitmap[]> {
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

/** The mark, swaying slowly in its light. */
function Sway({ look }: { look: MgLook }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let alive = true;
    let raf = 0;
    let frames: ImageBitmap[] = [];
    const mid = look.mid!;
    const amp = look.amp!;
    const from = Math.floor(mid - amp);
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    loadFrames(look.id, from, Math.floor(mid + amp) + 1)
      .then((list) => {
        frames = list;
        const canvas = ref.current;
        const ctx = canvas?.getContext("2d");
        if (!alive || !canvas || !ctx) return;
        canvas.width = list[0].width;
        canvas.height = list[0].height;
        const t0 = performance.now();
        const draw = (now: number) => {
          const phase = still ? Math.PI / 2 : (((now - t0) % 5200) / 5200) * 2 * Math.PI;
          const i = mid - amp * Math.cos(phase) - from;
          const k = Math.max(0, Math.min(list.length - 2, Math.floor(i)));
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.globalAlpha = 1;
          ctx.drawImage(list[k], 0, 0);
          ctx.globalAlpha = Math.max(0, Math.min(1, i - k));
          ctx.drawImage(list[k + 1], 0, 0);
          canvas.style.transform = `translateY(${still ? 0 : 4 * Math.sin(phase)}px) scale(${look.scale})`;
          if (!still) raf = requestAnimationFrame(draw);
        };
        draw(t0);
      })
      .catch(() => {});
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      frames.forEach((f) => f.close());
    };
  }, [look]);
  return <canvas ref={ref} aria-hidden className="h-full w-full" />;
}

/** A one-colour picture painted in [colour]. */
function Tinted({ src, colour, className, style }: { src: string; colour: string; className?: string; style?: React.CSSProperties }) {
  return (
    <span
      aria-hidden
      className={`inline-block shrink-0 ${className || ""}`}
      style={{ background: colour, WebkitMask: `url(${src}) center / contain no-repeat`, mask: `url(${src}) center / contain no-repeat`, ...style }}
    />
  );
}

function Star({ size, colour }: { size: number; colour: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden className="shrink-0">
      <path d="M50 2Q56 44 98 50Q56 56 50 98Q44 56 2 50Q44 44 50 2Z" fill={colour} />
    </svg>
  );
}

/** Photo, or the letter m on the look's own colour. */
function Face({ photo, back, ink, letter, className }: { photo: string; back: string[]; ink: string; letter: number; className: string }) {
  return (
    <span className={`relative flex items-center justify-center overflow-hidden ${className}`} style={{ backgroundImage: `linear-gradient(135deg, ${back.join(", ")})` }}>
      <span className="nt-display font-extrabold leading-none" style={{ color: ink, fontSize: letter, marginBottom: letter * 0.12 }}>
        m
      </span>
      {photo && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={photo} alt="" className="absolute inset-0 h-full w-full object-cover" />
      )}
    </span>
  );
}

export function MiglifeTop({
  look,
  photo,
  presence,
  numbers,
  words,
  own,
  onStatus,
}: {
  look: MgLook;
  photo: string;
  presence: string;
  numbers: [number, string][];
  /** status, then bio */
  words: string[];
  own: boolean;
  onStatus: () => void;
}) {
  const [turned, setTurned] = useState(false);
  const dot = presenceColor(presence !== "Offline", presence.toUpperCase());

  const founder = (title: string, ink: string, className = "") => (
    <p className={`flex items-center text-[16px] font-medium leading-snug ${className}`} style={{ color: ink }}>
      {title && <span className="mr-2.5">{title}</span>}
      <span className="mr-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: dot }} />
      {presence}
    </p>
  );
  const counts = (ink: string, muted: string, className = "") => (
    <div className={`flex w-full ${className}`}>
      {numbers.map(([n, label]) => (
        <div key={label} className="flex-1 text-center">
          <p className="nt-display text-[25px] font-extrabold leading-tight" style={{ color: ink }}>
            {nightShort(n)}
          </p>
          <p className="text-[13.5px]" style={{ color: muted }}>
            {label}
          </p>
        </div>
      ))}
    </div>
  );
  const said = [...new Set(words.map((w) => w.trim()).filter(Boolean))];
  const bio = (ink: string, muted: string, left = false) =>
    said.length === 0 && !own ? null : (
      <button
        type="button"
        disabled={!own}
        onClick={onStatus}
        className={`flex max-w-full flex-col gap-[5px] rounded-2xl py-1 ${left ? "mt-[9px] items-start text-left" : "mt-[18px] items-center px-3.5 text-center"}`}
      >
        {said.length === 0 ? (
          <span className="text-[16px]" style={{ color: muted }}>
            What are you thinking?
          </span>
        ) : (
          said.map((w) => (
            <span key={w} data-notranslate="" className="max-w-full whitespace-pre-wrap break-words text-[16px] leading-[22px] opacity-90" style={{ color: ink }}>
              {w}
            </span>
          ))
        )}
      </button>
    );

  // the header runs up under the back and ⋮ buttons
  const top = "relative -mt-[calc(max(8px,env(safe-area-inset-top))+48px)] w-full overflow-hidden rounded-b-[36px]";

  if (look.kind === "solid")
    return (
      <div className="[container-type:inline-size]">
        <div
          className={`${top} flex flex-col items-center px-[18px] pb-[26px] pt-[34px]`}
          style={{ background: `radial-gradient(circle 95cqw at 50% 30%, ${look.page[0]} 0%, ${look.page[1]} 55%, ${look.page[2]} 100%)` }}
        >
          <button type="button" aria-label="Show the photo" disabled={!photo} onClick={() => setTurned((v) => !v)} className="relative h-[292px] w-[292px] max-w-full [perspective:900px]">
            <span aria-hidden className="absolute bottom-[1%] left-[14%] h-[7%] w-[72%] rounded-[50%]" style={{ background: `radial-gradient(closest-side, ${look.shade}, transparent)` }} />
            <span className="absolute inset-0 transition-transform duration-[620ms] [transform-style:preserve-3d]" style={{ transform: turned ? "rotateY(180deg)" : "none" }}>
              <span className="absolute inset-0 [backface-visibility:hidden]">
                <Sway look={look} />
              </span>
              <span className="absolute inset-0 flex items-center justify-center [backface-visibility:hidden] [transform:rotateY(180deg)]">
                <span className="flex h-[226px] w-[226px] rounded-full p-1" style={{ backgroundImage: `linear-gradient(135deg, ${look.edge!.join(", ")})` }}>
                  <NightAvatar name="miglife" size={218} photo={photo} />
                </span>
              </span>
            </span>
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/miglife/mg_${look.id}_word.webp`} alt="miGlife" className="mt-2 w-[246px]" />
          {founder("Founder of miGlife", look.muted, "mt-1")}
          {counts(look.ink, look.muted, "mt-6")}
          {bio(look.ink, look.muted)}
        </div>
      </div>
    );

  if (look.kind === "eclipse")
    return (
      <div className={`${top} flex flex-col items-center px-[18px] pb-6 pt-[86px]`} style={{ background: `linear-gradient(to bottom, ${look.page[0]} 0%, ${look.page[1]} 70%, ${look.page[2]} 100%)` }}>
        {/* the black sun with its crown of light, turning slowly */}
        <span aria-hidden className="pointer-events-none absolute left-1/2 top-[-70px] -ml-[260px] h-[520px] w-[520px]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/miglife/mg_eclipse.webp" alt="" className="h-full w-full animate-[spin_52s_linear_infinite] motion-reduce:animate-none" />
        </span>
        <button type="button" aria-label="Show the photo" disabled={!photo} onClick={() => setTurned((v) => !v)} className="relative flex h-[208px] w-[208px] items-center justify-center overflow-hidden rounded-full">
          {turned && photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photo} alt="" className="h-[200px] w-[200px] rounded-full object-cover" />
          ) : (
            <span className="nt-display mb-3 text-[96px] font-extrabold leading-none text-[#F7E9CF]">m</span>
          )}
        </button>
        <h1 data-notranslate="" className="nt-display relative mt-14 text-[42px] font-extrabold leading-tight" style={{ color: look.ink }}>
          miGlife
        </h1>
        {founder("Founder, since day one", look.muted, "relative mt-0.5")}
        {counts(look.ink, look.muted, "relative mt-6")}
        {bio(look.ink, look.muted)}
      </div>
    );

  if (look.kind === "sign")
    return (
      <div className={`${top} px-[22px] pb-[22px] pt-[72px] text-left`} style={{ background: look.page[0] }}>
        <div className="flex">
          <Face photo={photo} back={["#2B3AA0", "#141A55"]} ink="#F6F0E2" letter={72} className="h-[156px] w-[122px] shrink-0 rounded-md shadow-xl" />
          <div className="flex min-w-0 flex-1 flex-col items-start pl-5 pt-1">
            <h1 data-notranslate="" className="nt-display text-[29px] font-extrabold leading-tight" style={{ color: look.ink }}>
              miGlife
            </h1>
            {founder("Founder", look.muted, "mt-px")}
            {bio("#3B3555", look.muted, true)}
          </div>
        </div>
        <Tinted src="/miglife/mg_sign.webp" colour="#23308F" className="ml-auto mt-1 block w-[236px]" style={{ aspectRatio: "876 / 479" }} />
        <div className="mt-3.5 h-px bg-[#DDD4BD]" />
        {counts(look.ink, look.muted, "mt-4")}
      </div>
    );

  if (look.kind === "big")
    return (
      <div className="w-full">
        <div className="[container-type:inline-size]">
          <div className={`${top} aspect-[400/505]`} style={{ background: `linear-gradient(160deg, ${look.page.join(", ")})` }}>
            {/* "miG / life" as wide as the page */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/miglife/mg_big_top.webp" alt="miGlife" className="absolute left-[-15cqw] top-[calc(66px-3cqw)] w-[130cqw] max-w-none" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/miglife/mg_big_low.webp" alt="" className="absolute left-[-15cqw] top-[calc(66px+40.5cqw)] w-[130cqw] max-w-none" />
            <span className="absolute bottom-[84px] left-[22px] flex h-[110px] w-[110px] rounded-full bg-white p-[5px]">
              <Face photo={photo} back={["#0F0C26", "#0F0C26"]} ink="#FFFFFF" letter={56} className="h-full w-full rounded-full" />
            </span>
            <div className="absolute bottom-[26px] left-[22px]">{founder("Founder", "#FFFFFF")}</div>
          </div>
        </div>
        <div className="flex flex-col items-center px-[18px] pt-5">
          {counts("var(--nt-ink)", "var(--nt-muted)")}
          {bio("var(--nt-ink)", "var(--nt-muted)")}
        </div>
      </div>
    );

  // the ring looks: name, badge and ring
  const star = look.mark === "star";
  const background = star
    ? `radial-gradient(circle 80cqw at 15% 0%, #2C6FD6CC, #2C6FD600), radial-gradient(circle 75cqw at 90% 8%, #A8327A99, #A8327A00), ${look.page[2]}`
    : `radial-gradient(circle 105cqw at 50% 0%, ${look.page.join(", ")})`;
  const shades = look.name!;
  return (
    <div className="[container-type:inline-size]">
      <div className={`${top} flex flex-col items-center px-[18px] pb-6 pt-[62px]`} style={{ background }}>
        <span className="relative h-[154px] w-[154px] shrink-0">
          <span aria-hidden className="absolute -inset-[46px] rounded-full" style={{ background: `radial-gradient(circle closest-side, ${look.glow}73 50%, ${look.glow}00 100%)` }} />
          <span className="relative flex h-full w-full rounded-full p-[5px]" style={{ background: `conic-gradient(from 90deg, ${look.ring!.join(", ")})` }}>
            <span className="flex h-full w-full rounded-full p-[5px]" style={{ background: look.page[2] }}>
              <Face photo={photo} back={look.face!} ink={look.faceInk!} letter={66} className="h-full w-full rounded-full" />
            </span>
          </span>
        </span>
        <div className="mt-[18px] flex items-center justify-center gap-2.5">
          {look.mark === "logo" ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src="/miglife/mg_logo.webp" alt="miGlife" className="h-[60px]" />
          ) : (
            <>
              <h1
                data-notranslate=""
                className={`nt-display bg-clip-text text-[40px] font-extrabold leading-tight text-transparent ${star ? "animate-[miglife-flow_6s_linear_infinite] motion-reduce:animate-none" : ""}`}
                style={{
                  backgroundImage: `linear-gradient(90deg, ${(star ? [...shades, shades[0]] : shades).join(", ")})`,
                  backgroundSize: star ? "160% 100%" : "100% 100%",
                  WebkitBackgroundClip: "text",
                }}
              >
                miGlife
              </h1>
              {look.mark === "crown" && <Tinted src="/miglife/mg_crown.webp" colour="#FFC83D" className="h-[34px] w-[34px]" />}
              {look.mark === "seal" && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src="/miglife/mg_seal.webp" alt="" className="h-[34px] w-[34px] object-contain" />
              )}
              {star && <Star size={29} colour="#CDBBFF" />}
            </>
          )}
        </div>
        <div className="mt-2.5 flex items-center gap-3">
          <span
            className="flex h-[30px] items-center gap-[7px] whitespace-nowrap rounded-full px-3.5 text-[14.5px] font-bold"
            style={{ backgroundImage: `linear-gradient(90deg, ${look.pillBack!.join(", ")})`, color: look.pillInk, border: look.pillEdge ? `1px solid ${look.pillEdge}` : undefined }}
          >
            {look.mark === "crown" && <Tinted src="/miglife/mg_crown.webp" colour={look.pillInk!} className="h-[15px] w-[15px]" />}
            {look.mark === "seal" && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src="/miglife/mg_seal.webp" alt="" className="h-[15px] w-[15px] object-contain" />
            )}
            {star && <Star size={15} colour="#CDBBFF" />}
            {look.pill}
          </span>
          {founder("", look.muted)}
        </div>
        {counts(look.ink, look.muted, "mt-6")}
        {bio(look.ink, look.muted)}
      </div>
    </div>
  );
}

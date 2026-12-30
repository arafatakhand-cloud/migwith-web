"use client";

import type { CSSProperties } from "react";
import { FESTIVAL_STYLE, lookColors } from "../../lib/festivalRainbow";
import { useSpecialColors } from "../../lib/specialColor";

// 🌈 Rainbow names, like the app's appendMiglifeRainbow:
//   style 0 = miglife's original rainbow
//   1 Rainbow Wave — full rainbow racing the other way, faster
//   2 Neon Flash   — the whole name changes colour together and pulses
//   3 Candy Pastel — soft pastel rainbow drifting slowly
//   4 Fire & Ice   — warm reds/golds sweeping into cool cyans/blues
//   5 Gold Sparkle — rainbow letters with a white sparkle running across
//   6 🎂 Birthday   — pink ↔ gold wave, for the whole birthday (everyone)
//   7 🇧🇩 Bangladesh — the flag's green ↔ red wave (the "bangladesh" ID)
//   8 🎄 Contest winner — red · gold · green, or the colours miglife picked
// Every letter runs the same CSS cycle (globals.css .rb-*) from its own
// starting point, so the page needs no timers.

const frac = (x: number) => ((x % 1) + 1) % 1;

function letterStyle(style: number, i: number, n: number): [string, CSSProperties] {
  switch (style) {
    case 1: // hue i·40° + 720° per 2.4 s
      return ["rb-ch rb-up", { animationDuration: "1.2s", animationDelay: `${-frac((i * 40) / 360) * 1.2}s`, ["--rs" as string]: "100%" }];
    case 2: // one hue for the whole name, pulsing
      return ["rb-ch rb-neon", { ["--rs" as string]: "100%", ["--rl" as string]: "52%" }];
    case 3: // pastel, hue i·55° − 180° per 2.4 s
      return [
        "rb-ch rb-down",
        { animationDuration: "4.8s", animationDelay: `${-frac(1 - (i * 55) / 360) * 4.8}s`, ["--rs" as string]: "100%", ["--rl" as string]: "79%" },
      ];
    case 4: // warm ↔ cool wave along the name
      return ["rb-fire", { animationDelay: `${-((i / n) * 0.6) * 2.4}s` }];
    case 5: {
      // a sparkle runs across the name once per cycle
      const start = (i + 2) / (n + 4) - 0.055;
      return ["rb-spark", { animationDelay: `${-frac(1 - start) * 2.4}s`, ["--rc" as string]: `hsl(${(i * 50 + 40) % 360} 88% 57%)` }];
    }
    case 7: // 🇧🇩 Bangladesh: green ↔ red wave travelling along the name
      return ["rb-bd", { animationDelay: `${-frac(1 - (i / n) * 0.8) * 2.4}s` }];
    case 6: // 🎂 birthday: pink ↔ gold wave along the name
      return ["rb-bday", { animationDelay: `${-((i / n) * 0.8) * 2.4}s` }];
    default: // miglife: hue i·48° − 360° per 2.4 s
      return ["rb-ch rb-down", { animationDuration: "2.4s", animationDelay: `${-frac(1 - (i * 48) / 360) * 2.4}s` }];
  }
}

const WINNER_DEFAULT = ["#E22636", "#E09608", "#129E52"];

// 🎄 style 8, like the app's winnerLetter: moving (each letter stays cleanly in one colour and
// changes over quickly; one colour = a soft light running along), or standing still.
function WinnerName({ name, className }: { name: string; className: string }) {
  const special = useSpecialColors();
  return <WinnerNamePreview name={name} className={className} own={special.winnerColors()} still={special.winnerStill()} />;
}

/** A name in the winners' style with the given colours (none = red · gold · green). */
export function WinnerNamePreview({ name, className = "", own, still: wantStill }: { name: string; className?: string; own: string[]; still: boolean }) {
  const colors = own.length ? own : WINNER_DEFAULT;
  const still = wantStill && own.length > 0;
  const chars = Array.from(name);
  const n = Math.max(1, chars.length);
  const vars = Object.fromEntries(colors.map((c, i) => [`--w${i + 1}`, c]));
  return (
    <span className={`font-bold ${className}`} data-notranslate style={vars as CSSProperties}>
      {chars.map((ch, i) => {
        if (still) {
          const p = (i / Math.max(1, n - 1)) * (colors.length - 1);
          const k = Math.min(Math.floor(p), colors.length - 1);
          const next = colors[Math.min(k + 1, colors.length - 1)];
          return (
            <span key={i} style={{ color: `color-mix(in hsl, ${next} ${Math.round((p - k) * 100)}%, ${colors[k]})` }}>
              {ch}
            </span>
          );
        }
        return (
          <span key={i} className={`rb-win rb-win${colors.length}`} style={{ animationDelay: `${-frac(1 - (i / n) * 0.8) * 2.4}s` }}>
            {ch}
          </span>
        );
      })}
    </span>
  );
}

// 💎 style 100+, a Luxury Festival winner's own colours
function FestivalName({ name, style, className }: { name: string; style: number; className: string }) {
  const look = useSpecialColors().festivalLooks()[style - FESTIVAL_STYLE] || "";
  return <WinnerNamePreview name={name} className={className} own={lookColors(look)} still={look.endsWith("~")} />;
}

export function RainbowName({ name, style = 0, className = "" }: { name: string; style?: number; className?: string }) {
  if (style === 8) return <WinnerName name={name} className={className} />;
  if (style >= FESTIVAL_STYLE) return <FestivalName name={name} style={style} className={className} />;
  const chars = Array.from(name);
  return (
    <span className={`font-bold ${className}`} data-notranslate>
      {chars.map((ch, i) => {
        const [cls, css] = letterStyle(style, i, Math.max(1, chars.length));
        return (
          <span key={i} className={cls} style={css}>
            {ch}
          </span>
        );
      })}
    </span>
  );
}

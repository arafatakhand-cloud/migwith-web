"use client";

// 🌙 The pieces of the profile page (the app's NightProfile.kt).
import Link from "next/link";
import { NightIcon, NightRound, NIGHT_PRIMARY } from "./parts";
import type { NightIconName } from "../../../lib/nightIcons";

/** 12400 -> "12.4k" */
export const nightShort = (n: number) =>
  n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}m` : n >= 1_000 ? `${(n / 1_000).toFixed(1).replace(/\.0$/, "")}k` : String(n);

/** A coloured word on a soft ground of the same colour. */
export function NightPill({ tint, dot, children }: { tint: string; dot?: boolean; children: React.ReactNode }) {
  return (
    <span
      className="inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[13px] font-bold"
      style={{ background: `color-mix(in srgb, ${tint} 19%, transparent)`, color: `color-mix(in srgb, ${tint} 70%, var(--nt-ink))` }}
    >
      {dot && <span className="h-[9px] w-[9px] rounded-full" style={{ background: tint }} />}
      {children}
    </span>
  );
}

/** The photo's own colours, soft, fading into the page. A cover photo is shown as it is. */
export function PhotoGlow({ photo, cover, tint }: { photo: string; cover: string; tint: string }) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 overflow-hidden" style={{ height: cover ? 210 : 330 }}>
      {cover || photo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={cover || photo} alt="" className={`h-full w-full object-cover ${cover ? "" : "scale-150 opacity-60 blur-[36px]"}`} />
      ) : (
        <div className="h-full w-full" style={{ background: `radial-gradient(90% 75% at 50% 30%, color-mix(in srgb, ${tint} 45%, transparent), transparent)` }} />
      )}
      <div
        className="absolute inset-0"
        style={{
          background: cover
            ? "linear-gradient(to bottom, color-mix(in srgb, var(--nt-night) 15%, transparent), color-mix(in srgb, var(--nt-night) 25%, transparent) 45%, var(--nt-night))"
            : "linear-gradient(to bottom, color-mix(in srgb, var(--nt-night) 35%, transparent), color-mix(in srgb, var(--nt-night) 10%, transparent) 12%, color-mix(in srgb, var(--nt-night) 45%, transparent) 50%, var(--nt-night))",
        }}
      />
    </div>
  );
}

/** The big round photo in its ring: gold with a crown tag for VIP, blue-violet for everyone else. */
export function RingPhoto({ name, photo, vip }: { name: string; photo: string; vip: boolean }) {
  const gold = "linear-gradient(135deg,#FFE08A,#FFC23D)";
  return (
    <div className={`relative flex justify-center ${vip ? "mb-[13px]" : "mb-1.5"}`}>
      <span
        className="flex h-[130px] w-[130px] rounded-full p-[3px]"
        style={{ background: vip ? gold : "linear-gradient(135deg,#3D7BFF,#8B5CFF)", boxShadow: `0 10px 28px ${vip ? "#FFC83D66" : "#8B5CFF66"}` }}
      >
        <span className="flex h-full w-full rounded-full bg-[var(--nt-night)] p-[3px]">
          <span className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-[#3D7BFF] to-[#8B5CFF] text-[48px] font-bold text-white">
            {name.slice(0, 1).toUpperCase()}
            {photo && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={photo} alt={name} className="absolute inset-0 h-full w-full object-cover" />
            )}
          </span>
        </span>
      </span>
      {vip && (
        <span className="absolute -bottom-3 rounded-full bg-[var(--nt-night)] p-[3px]">
          <span className="flex h-[26px] items-center gap-[5px] rounded-full px-[11px] text-[13px] font-bold text-[#5A3A00]" style={{ background: gold }}>
            <NightIcon name="crown" size={15} />
            VIP
          </span>
        </span>
      )}
    </div>
  );
}

export function ThreeNumbers({ items }: { items: [number, string][] }) {
  return (
    <div className="mt-[18px] flex items-center border-y border-[var(--nt-line)] py-3.5">
      {items.map(([n, label], i) => (
        <div key={label} className={`min-w-0 flex-1 text-center ${i ? "border-l border-[var(--nt-line)]" : ""}`}>
          <p className="nt-display truncate text-[23px] font-extrabold leading-tight">{nightShort(n)}</p>
          <p className="truncate text-[13.5px] text-[var(--nt-muted)]">{label}</p>
        </div>
      ))}
    </div>
  );
}

export type NightFactRow = { icon: NightIconName; tint: string; label: string; value: string; href?: string; onClick?: () => void };

/** A card of rows: icon · label · value. */
export function NightFacts({ rows, className = "" }: { rows: NightFactRow[]; className?: string }) {
  return (
    <div className={`rounded-3xl border border-[var(--nt-line)] bg-[var(--nt-surface)] py-1 ${className}`}>
      {rows.map((r, i) => {
        const inside = (
          <>
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
              style={{ background: `color-mix(in srgb, ${r.tint} 17%, transparent)`, color: `color-mix(in srgb, ${r.tint} 82%, var(--nt-ink))` }}
            >
              <NightIcon name={r.icon} size={19} />
            </span>
            <span className="ml-3.5 whitespace-nowrap text-[15.5px] font-medium">{r.label}</span>
            <span data-notranslate className="ml-3 min-w-0 flex-1 truncate text-right text-[14.5px] font-medium text-[var(--nt-soft)]">{r.value}</span>
            {(r.href || r.onClick) && <NightIcon name="chevron" size={18} className="ml-1.5 text-[var(--nt-muted)]" />}
          </>
        );
        const cls = "flex h-[54px] w-full items-center pl-[15px] pr-4 text-left";
        return (
          <div key={r.label}>
            {i > 0 && <div className="ml-[66px] mr-4 h-px bg-[var(--nt-line)]" />}
            {r.href ? (
              <Link href={r.href} className={cls}>{inside}</Link>
            ) : r.onClick ? (
              <button type="button" onClick={r.onClick} className={cls}>{inside}</button>
            ) : (
              <div className={cls}>{inside}</div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** Blocked, locked or gone: only what may be seen. */
export function ProfileClosed({ icon, title, text, onBack, name = "", level = 0, button = "", busy = false, onButton, children }: {
  icon: NightIconName; title: string; text: string; onBack: () => void; name?: string; level?: number;
  button?: string; busy?: boolean; onButton?: () => void; children?: React.ReactNode;
}) {
  return (
    <div data-night="" data-nodark="" className="nt mx-auto flex min-h-dvh max-w-[520px] flex-col items-center px-[18px] pb-10 text-center">
      <div className="w-full py-2">
        <NightRound icon="back" label="Back" onClick={onBack} />
      </div>
      <div className="h-10" />
      {name ? (
        <span className="flex h-[104px] w-[104px] items-center justify-center rounded-full bg-gradient-to-br from-[#3D7BFF] to-[#8B5CFF] text-[40px] font-bold text-white">
          {name.slice(0, 1).toUpperCase()}
        </span>
      ) : (
        <span className="flex h-[88px] w-[88px] items-center justify-center rounded-full bg-[var(--nt-raise)] text-[var(--nt-soft)]">
          <NightIcon name={icon} size={38} />
        </span>
      )}
      <p data-notranslate className="nt-display mt-[18px] text-[24px] font-bold">{title}</p>
      {level > 0 && <span className="mt-1.5 rounded-full bg-[#3D7BFF]/15 px-2.5 text-[12px] font-bold leading-[20px] text-[var(--nt-link)]">Lv {level}</span>}
      {name && <NightIcon name={icon} size={22} className="mt-[18px] text-[var(--nt-muted)]" />}
      {text && <p className="mt-2.5 px-6 text-[15px] text-[var(--nt-soft)]">{text}</p>}
      {button && (
        <button type="button" disabled={busy} onClick={onButton} className={`${NIGHT_PRIMARY} mt-6 h-12 px-8 text-[15px]`}>
          {busy ? "…" : button}
        </button>
      )}
      {children}
    </div>
  );
}

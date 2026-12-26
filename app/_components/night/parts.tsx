"use client";

// 🌙 Night design (the app's NightTheme.kt): the small pieces every new page uses.
// Colours are CSS variables (globals.css --nt-*), so Light / Dark change at once.
import Link from "next/link";
import { NIGHT_ICONS, type NightIconName } from "../../../lib/nightIcons";
import { cachedPhotoOf } from "../../../lib/senderColors";

export function NightIcon({ name, size = 22, stroke = 2, fill = false, className = "" }: { name: NightIconName; size?: number; stroke?: number; fill?: boolean; className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      width={size}
      height={size}
      className={`shrink-0 ${className}`}
      fill={fill ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={NIGHT_ICONS[name]} />
    </svg>
  );
}

/** The one logo: the blue "mig" pill and the orange "life" dot. `w` = the pill's width. */
export function NightLogo({ w = 74 }: { w?: number }) {
  const dot = w * 0.34;
  return (
    <span data-notranslate data-nodark="" aria-label="miGlife" className="relative block shrink-0" style={{ width: w + dot * 0.6, height: w * 0.48 + dot * 0.32 }}>
      <span
        className="nt-display absolute bottom-0 left-0 flex items-center justify-center rounded-full font-extrabold text-white shadow-[0_4px_12px_#3D7BFF66]"
        style={{ width: w, height: w * 0.48, fontSize: w * 0.36, lineHeight: 1, paddingBottom: w * 0.04, background: "linear-gradient(#5E9FEA,#3B76C4)" }}
      >
        mig
      </span>
      <span
        className="nt-display absolute right-0 top-0 flex items-center justify-center rounded-full border border-[#9A4512] font-bold text-white"
        style={{ width: dot, height: dot, fontSize: dot * 0.37, lineHeight: 1, background: "linear-gradient(135deg,#FFA047,#F06A12)" }}
      >
        life
      </span>
    </span>
  );
}

/** The orange "life" dot with a number: unread messages and alerts. */
export function NightCount({ n, className = "" }: { n: number; className?: string }) {
  if (n <= 0) return null;
  return (
    <span data-nodark="" className={`flex h-[19px] min-w-[19px] items-center justify-center rounded-full bg-[#FF7A1A] px-[5px] text-[11px] font-bold leading-none text-white ${className}`}>
      {n > 99 ? "99+" : n}
    </span>
  );
}

/** A round icon button (search, bell, settings). */
export function NightRound({ icon, label, badge = 0, href, onClick }: { icon: NightIconName; label: string; badge?: number; href?: string; onClick?: () => void }) {
  const cls = "relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--nt-line)] bg-[var(--nt-surface)] text-[var(--nt-ink)] transition active:scale-95";
  const inside = (
    <>
      <NightIcon name={icon} size={20} />
      <NightCount n={badge} className="absolute -right-1 -top-1" />
    </>
  );
  return href ? (
    <Link href={href} aria-label={label} title={label} className={cls}>{inside}</Link>
  ) : (
    <button type="button" onClick={onClick} aria-label={label} title={label} className={cls}>{inside}</button>
  );
}

const AVATARS = [
  ["#3D7BFF", "#8B5CFF"], ["#FF9A3D", "#FF4D7D"], ["#22C98A", "#1C8FA8"],
  ["#8B5CFF", "#FF4D7D"], ["#1CA7EC", "#3D5BFF"], ["#FFB13D", "#FF7A1A"],
];

/** A person's photo (after useSenderColors looked it up), else the first letter on a colour. */
export function NightAvatar({ name, size, photo, className = "" }: { name: string; size: number; photo?: string; className?: string }) {
  const url = photo || cachedPhotoOf(name);
  const [a, b] = AVATARS[Array.from(name.trim().toLowerCase()).reduce((s, c) => s + c.charCodeAt(0), 0) % AVATARS.length];
  return (
    <span
      data-nodark=""
      className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-full font-bold text-white ${className}`}
      style={{ width: size, height: size, fontSize: size * 0.4, background: `linear-gradient(135deg, ${a}, ${b})` }}
    >
      {name.trim().slice(0, 1).toUpperCase() || "?"}
      {url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
      )}
    </span>
  );
}

/** A chip: the chosen one is near-white in Dark, dark ink in Light. */
export function NightChip({ text, on, onClick, chipRef }: { text: string; on: boolean; onClick: () => void; chipRef?: (el: HTMLButtonElement | null) => void }) {
  return (
    <button
      ref={chipRef}
      type="button"
      data-nodark=""
      onClick={onClick}
      className={`h-10 shrink-0 whitespace-nowrap rounded-full border px-[17px] text-[14.5px] transition active:scale-95 ${
        on ? "border-[var(--nt-chip-on)] bg-[var(--nt-chip-on)] font-semibold text-[var(--nt-chip-text)]" : "border-[var(--nt-line)] bg-[var(--nt-surface)] font-medium text-[var(--nt-soft)]"
      }`}
    >
      {text}
    </button>
  );
}

/** Chats and Friends are one tab (like the app): the two sides. */
export function ChatsFriendsSwitch({ on }: { on: "chats" | "friends" }) {
  return (
    <div className="flex gap-2 px-4 pt-3">
      {(
        [["chats", "Chats", "/messages"], ["friends", "Friends", "/"]] as const
      ).map(([k, label, href]) => (
        <Link
          key={k}
          href={href}
          data-nodark=""
          className={`flex h-10 flex-1 items-center justify-center rounded-full border text-[14.5px] ${
            on === k ? "border-[var(--nt-chip-on)] bg-[var(--nt-chip-on)] font-semibold text-[var(--nt-chip-text)]" : "border-[var(--nt-line)] bg-[var(--nt-surface)] font-medium text-[var(--nt-soft)]"
          }`}
        >
          {label}
        </Link>
      ))}
    </div>
  );
}

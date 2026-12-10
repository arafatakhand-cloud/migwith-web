"use client";

// 📱 miGlife side menu — design Q (Peach light) + R (dark), like the app's
// WebStyleSideMenu.kt (Dec 8): a peach header (photo, name, presence, level, XP bar),
// then grouped white cards; each row has a solid coloured square with a white line icon.
// Inline colours (not Tailwind hex classes), so the theme generator leaves them alone.

import { useEffect, useState } from "react";
import Link from "next/link";
import { totalXpForLevel } from "../../lib/level";

export type QItem = {
  href: string;
  label: string;
  color: string;
  active?: boolean;
  badge?: number;
  trailing?: string;
  live?: boolean;
  onClick?: (e: React.MouseEvent) => void;
};

/** true while the Dark theme is on (html[data-theme="dark_night"]) */
export function useDarkTheme(): boolean {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const read = () => setDark(document.documentElement.dataset.theme === "dark_night");
    read();
    const mo = new MutationObserver(read);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => mo.disconnect();
  }, []);
  return dark;
}

export function qColors(dark: boolean) {
  return {
    page: dark ? "#121212" : "#FFFAF5",
    card: dark ? "#1E1F23" : "#FFFFFF",
    cardBorder: dark ? "#2A2B30" : "#F6DCC6",
    ink: dark ? "#F1F1F3" : "#2B1406",
    muted: dark ? "#9CA3AF" : "#6E4122",
    divider: dark ? "#2A2B30" : "#FBEADC",
    label: dark ? "#9CA3AF" : "#8A5A38",
    chevron: dark ? "#6B7280" : "#B98A66",
    selectedBg: dark ? "#2A2420" : "#FFF1E4",
    // 🍑 C "Light Peach" (2026-12-10, like the app): a light peach header with brown words
    headerTop: dark ? "#D9620F" : "#FFD9BC",
    headerBottom: dark ? "#8E3C08" : "#FFC59A",
    headerInk: dark ? "#FFFFFF" : "#5A2A0C",
    headerSub: dark ? "#FFF1E4" : "#8A4A1E",
  };
}

export function QHeader({
  name, photo, level, xp, presence, onPresence, coinsText = "",
}: { name: string; photo: string; level: number; xp: number; presence: string; onPresence: () => void; coinsText?: string }) {
  const dark = useDarkTheme();
  const c = qColors(dark);
  const lvl = Math.max(1, level);
  const start = totalXpForLevel(lvl);
  const need = totalXpForLevel(lvl + 1) - start;
  const frac = need > 0 ? Math.min(1, Math.max(0, (xp - start) / need)) : 0;
  const pct = Math.floor(frac * 100);
  const p = presence.toUpperCase();
  const [dot, text] = p.includes("AWAY")
    ? ["#FFD166", "away"]
    : p.includes("BUSY") || p.includes("DND")
      ? ["#FF8A80", "busy"]
      : p.includes("INVISIBLE") || p.includes("OFFLINE")
        ? ["#E5E7EB", "invisible"]
        : ["#22C55E", "online"];
  const short = (n: number) => (n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}M` : n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, "")}K` : String(n));
  const box = dark ? "rgba(255,255,255,.16)" : "rgba(255,255,255,.65)";
  // 🍑 A "Centered" (miglife 2026-12-10, like the app): the photo in the middle with the online
  // dot, the name, three small boxes (Level · XP · Coins) and a thin XP bar
  return (
    <div className="flex flex-col items-center px-4 pb-4 pt-[22px]" style={{ background: `linear-gradient(180deg,${c.headerTop},${c.headerBottom})`, borderRadius: "0 0 26px 26px" }}>
      <span className="relative h-[76px] w-[76px]">
        <Link href="/profile/me" className="flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-white text-[30px] font-black" style={{ border: "3px solid #FFD27A", color: "#B94F0B" }}>
          {photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photo} alt="" className="h-full w-full object-cover" />
          ) : (
            (name.slice(0, 1) || "U").toUpperCase()
          )}
        </Link>
        <button type="button" onClick={onPresence} aria-label={`Status: ${text}`} className="absolute bottom-0.5 right-0.5 h-[17px] w-[17px] rounded-full" style={{ background: dot, border: `3px solid ${c.headerTop}` }} />
      </span>
      <Link href="/profile/me" data-notranslate className="mt-2 block max-w-full truncate text-[20px] font-black" style={{ color: c.headerInk }}>{name || "User"}</Link>
      <p className="text-[12.5px] font-semibold" style={{ color: c.headerSub }}>
        <button type="button" onClick={onPresence} className="font-semibold">{text}</button>
        {" · "}
        <Link href="/profile/me">View profile ›</Link>
      </p>
      <div className="mt-3 grid w-full grid-cols-3 gap-2">
        {([["⭐", `Lv ${lvl}`, "Level", "/level"], ["⚡", short(xp), "XP", "/level"], ["🪙", coinsText || "—", "Coins", "/wallet"]] as const).map(([icon, value, label, href]) => (
          <Link key={label} href={href} className="rounded-xl py-[7px] text-center" style={{ background: box }}>
            <span className="block truncate px-1 text-[13.5px] font-black" style={{ color: c.headerInk }}>{icon} {value}</span>
            <span className="block text-[10.5px] font-semibold" style={{ color: c.headerSub }}>{label}</span>
          </Link>
        ))}
      </div>
      <Link href="/level" className="mt-2.5 block w-full">
        <span className="block h-1.5 overflow-hidden rounded-full" style={{ background: dark ? "rgba(255,255,255,.25)" : "rgba(255,255,255,.6)" }}>
          <span className="block h-full rounded-full" style={{ width: `${Math.max(2, frac * 100)}%`, background: dark ? "#FFC94D" : "#F2711C" }} />
        </span>
        <span className="mt-1 block text-center text-[11px] font-semibold" style={{ color: c.headerSub }}>{pct}% to Level {lvl + 1}</span>
      </Link>
    </div>
  );
}

export function QSectionLabel({ text }: { text: string }) {
  const c = qColors(useDarkTheme());
  return (
    <p className="pb-0.5 pl-2 pt-2.5 text-[11.5px] font-extrabold tracking-[1.6px]" style={{ color: c.label }}>
      {text}
    </p>
  );
}

export function QGroup({ children }: { children: React.ReactNode }) {
  const dark = useDarkTheme();
  const c = qColors(dark);
  return (
    <div className="overflow-hidden rounded-[18px] py-1" style={{ background: c.card, border: `1px solid ${c.cardBorder}`, boxShadow: dark ? "none" : "0 3px 8px -4px rgba(200,112,48,.3)" }}>
      {children}
    </div>
  );
}

export function QDivider() {
  const c = qColors(useDarkTheme());
  return <div className="ml-16 mr-3 h-px" style={{ background: c.divider }} />;
}

export function QRow({ item, labelColor, chevron = true }: { item: QItem; labelColor?: string; chevron?: boolean }) {
  const c = qColors(useDarkTheme());
  const body = (
    <>
      <span className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-[11px]" style={{ background: item.color }}>
        <QIcon name={qIconKey(item.label)} />
      </span>
      <span className={`min-w-0 flex-1 truncate text-[15.5px] ${item.active ? "font-extrabold" : "font-bold"}`} style={{ color: labelColor || c.ink }}>
        {item.label}
      </span>
      {!!item.badge && item.badge > 0 && (
        <span className="min-w-5 rounded-full px-1.5 py-0.5 text-center text-[11px] font-bold text-white" style={{ background: "#F43F5E" }}>
          {item.badge > 99 ? "99+" : item.badge}
        </span>
      )}
      {item.live && (
        <span className="rounded-full px-2 py-[3px] text-[10.5px] font-extrabold" style={{ color: "#10B981", background: "rgba(16,185,129,.15)" }}>● LIVE</span>
      )}
      {item.trailing && <span className="whitespace-nowrap text-[13px] font-semibold" style={{ color: c.muted }}>{item.trailing}</span>}
      {chevron && <span className="text-[20px] font-bold leading-none" style={{ color: c.chevron }}>›</span>}
    </>
  );
  const cls = "mx-1.5 my-0.5 flex items-center gap-3 rounded-[14px] px-2 py-2 transition active:scale-[.99]";
  const style = { background: item.active ? c.selectedBg : "transparent" };
  if (item.href.startsWith("http")) {
    return <a href={item.href} target="_blank" rel="noopener noreferrer" className={cls} style={style}>{body}</a>;
  }
  if (item.href.startsWith("#")) {
    return <button type="button" onClick={item.onClick} className={`${cls} w-[calc(100%-12px)] text-left`} style={style}>{body}</button>;
  }
  return <Link href={item.href} onClick={item.onClick} className={cls} style={style}>{body}</Link>;
}

function qIconKey(label: string): string {
  return (
    {
      lobby: "home", profile: "user", wallet: "wallet", "daily spin": "spin", friends: "users", discover: "compass",
      "merchant panel": "store", "miglife partner": "store", "miglife secret": "lock", "play zone": "game",
      announcements: "megaphone", "leader board": "trophy", settings: "gear", "switch account": "switch",
      "return to founder": "back", "facebook group": "fb", "log out": "logout", "install app": "download",
    } as Record<string, string>
  )[label.toLowerCase()] || "dot";
}

/** the app's white 24×24 line icons (WebStyleSideMenu.kt smDrawIcon) */
function QIcon({ name }: { name: string }) {
  const s = { fill: "none", stroke: "#fff", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  const arc = (cx: number, cy: number, r: number, startDeg: number, sweepDeg: number) => {
    const a0 = (startDeg * Math.PI) / 180, a1 = ((startDeg + sweepDeg) * Math.PI) / 180;
    const x0 = cx + r * Math.cos(a0), y0 = cy + r * Math.sin(a0), x1 = cx + r * Math.cos(a1), y1 = cy + r * Math.sin(a1);
    return `M${x0} ${y0} A${r} ${r} 0 ${Math.abs(sweepDeg) > 180 ? 1 : 0} ${sweepDeg > 0 ? 1 : 0} ${x1} ${y1}`;
  };
  const gear = Array.from({ length: 8 }, (_, k) => {
    const a = (k * 45 * Math.PI) / 180;
    return `M${12 + 7 * Math.cos(a)} ${12 + 7 * Math.sin(a)} L${12 + 9.5 * Math.cos(a)} ${12 + 9.5 * Math.sin(a)}`;
  }).join(" ");
  const shapes: Record<string, React.ReactNode> = {
    home: <path d="M3 11 L12 3.5 L21 11 M5.5 9.5 V20 H18.5 V9.5 M10 20 V14 H14 V20" />,
    user: <><circle cx="12" cy="8" r="4" /><path d={arc(12, 21, 7.5, 180, 180)} /></>,
    wallet: <><rect x="3" y="6" width="18" height="14" rx="3" /><path d="M3 10 H21 M6 6 L15 3.5 L17 6" /><circle cx="16.5" cy="14.5" r="1.3" fill="#fff" stroke="none" /></>,
    spin: <><circle cx="12" cy="12" r="8.5" /><path d="M12 3.5 V20.5 M3.5 12 H20.5 M6 6 L18 18 M18 6 L6 18" /><circle cx="12" cy="12" r="2" fill="#fff" stroke="none" /></>,
    users: <><circle cx="9" cy="8.5" r="3.5" /><path d={arc(9, 20.5, 6.5, 180, 180)} /><path d={arc(16, 8.5, 3, -90, 180)} /><path d="M18 14.5 L21.5 20.5" /></>,
    compass: <><circle cx="12" cy="12" r="9" /><path d="M15.5 8.5 L13.5 13.5 L8.5 15.5 L10.5 10.5 Z" /></>,
    store: <path d="M3.5 9 L5 4 H19 L20.5 9 Z M5 9 V20 H19 V9 M10 20 V14 H14 V20" />,
    lock: <><rect x="5" y="10.5" width="14" height="10" rx="2.5" /><path d={arc(12, 10.5, 4, 180, 180)} /><circle cx="12" cy="15.5" r="1.3" fill="#fff" stroke="none" /></>,
    game: <><rect x="2.5" y="7" width="19" height="11" rx="5.5" /><path d="M7.5 10.5 V14.5 M5.5 12.5 H9.5" /><circle cx="15.5" cy="11.5" r="1.1" fill="#fff" stroke="none" /><circle cx="17.8" cy="13.8" r="1.1" fill="#fff" stroke="none" /></>,
    gear: <><circle cx="12" cy="12" r="3" /><circle cx="12" cy="12" r="7" /><path d={gear} /></>,
    switch: <path d="M4 8 H19 M15.5 4.5 L19 8 L15.5 11.5 M20 16 H5 M8.5 12.5 L5 16 L8.5 19.5" />,
    back: <><path d="M9 5 L4 10 L9 15 M4 10 H14 M14 19 H9" /><path d={arc(14, 14.5, 4.5, -90, 180)} /></>,
    fb: <><path d="M15.5 4 H13 M9.5 7.5 V21 M6.5 11.5 H14.5" /><path d={arc(13, 7.5, 3.5, 180, 90)} /></>,
    megaphone: <><path d="M4 10 V14 H8 L15 18.5 V5.5 L8 10 Z M8 14 L9.5 20" /><path d={arc(15, 12, 3.5, -60, 120)} /></>,
    trophy: <><path d="M7 4 H17 V10 M7 10 V4 M12 15 V18 M8 20.5 H16 M9 18 H15" /><path d={arc(12, 10, 5, 0, 180)} /><path d={arc(7, 7.5, 2.5, 90, 180)} /><path d={arc(17, 7.5, 2.5, -90, 180)} /></>,
    logout: <path d="M10 4 H5 V20 H10 M9.5 12 H20 M16.5 8.5 L20 12 L16.5 15.5" />,
    download: <path d="M12 4 V15 M7.5 10.5 L12 15 L16.5 10.5 M5 20 H19" />,
    dot: <circle cx="12" cy="12" r="3" fill="#fff" stroke="none" />,
  };
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden {...s}>
      {shapes[name] || shapes.dot}
    </svg>
  );
}

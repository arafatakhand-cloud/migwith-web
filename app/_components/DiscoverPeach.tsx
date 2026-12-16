"use client";

// 🍑 Discover in the Peach look (like the app's DiscoverPeach.kt, 2026-12-08):
// a peach header with a round back button, your numbers (Coins · Season · Missions),
// PLAY and CONTESTS as 2-column cards (a red dot = live now), then PROGRESS / SHOP /
// COMMUNITY / MORE as icon grids in white boxes. Every icon is a white line icon on a
// coloured rounded square. Inline colours, so the theme generator leaves them alone.

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { doc, getDoc } from "firebase/firestore";
import { auth, db, functions } from "../../lib/firebase";
import { httpsCallable } from "firebase/functions";
import { openDailySpin } from "./DailySpinPopup";
import { useDarkTheme } from "./SideMenuQ";

export type DItem = { title: string; subtitle: string; href: string; icon: string };

const PLAY = ["Daily Spin", "Play Zone"];
const CONTESTS = ["Luxury Festival", "Gift Contest", "Combo King", "Ludo Contest", "Game Contest", "Lucky User"];
// 2026-12-09: Season Pass and Daily Missions removed (miglife)
// 2026-12-16: Leader Board left out of Discover (miglife) — it is in the menu
const PROGRESS = ["Verification & VIP"];
const SHOP = ["Gift Gallery", "VIP Subscription", "Style Studio", "Entry Effects", "Music Library", "Sticker Store", "FeelMig", "SoundMig", "Supporters Badge"];
const COMMUNITY = ["Announcements", "Feed", "Community", "miGlife Partner"];
const LIVE = new Set(["Luxury Festival", "Gift Contest", "Combo King", "Ludo Contest", "Game Contest", "Lucky User"]);
const TILE: Record<string, string> = {
  "Daily Spin": "#A855F7", "Play Zone": "#E53935", "Luxury Festival": "#E3A21A", "Gift Contest": "#D62F2F",
  "Ludo Contest": "#2F6FD6", "Game Contest": "#2F6FD6", "Lucky User": "#2E9E4F", "Combo King": "#E0452B", "Season Pass": "#EA6A2A",
  "Daily Missions": "#2F6FD6", "Leader Board": "#B8860B", "Gift Gallery": "#D62F2F", "VIP Subscription": "#8B3FC8",
  "Style Studio": "#1E88A8", "Entry Effects": "#EA6A2A", "Music Library": "#7B4FD6", "Sticker Store": "#2E9E4F",
  FeelMig: "#2F6FD6", SoundMig: "#128A6A", "Supporters Badge": "#3A3A3A", Announcements: "#2F6FD6", Feed: "#2F6FD6",
  Community: "#6B2FA0", "miGlife Partner": "#3F4FB8", "Verification & VIP": "#1D9BF0",
};

function colors(dark: boolean) {
  return {
    bg: dark ? "#121212" : "#FFFAF5",
    top: dark ? "#2A1A10" : "#FFE7D3",
    card: dark ? "#1E1F23" : "#FFFFFF",
    ink: dark ? "#F1F1F3" : "#2B1406",
    text: dark ? "#E4E6EB" : "#1E1208",
    muted: dark ? "#9CA3AF" : "#6E4122",
    shadow: dark ? "none" : "0 2px 6px -2px rgba(200,112,48,.35)",
  };
}

export function DiscoverPeach({ items }: { items: DItem[] }) {
  const router = useRouter();
  const dark = useDarkTheme();
  const c = colors(dark);
  const [coins, setCoins] = useState<string | null>(null);
  // 🏆 this month's points and rank (the Top 3 race) instead of Season / Missions
  const [points, setPoints] = useState<string | null>(null);
  const [rank, setRank] = useState<string | null>(null);
  useEffect(() => {
    const uid = auth.currentUser?.uid;
    if (uid) getDoc(doc(db, "users", uid)).then((s) => setCoins(fmtCoins(Number(s.get("balance") || 0)))).catch(() => {});
    httpsCallable<Record<string, unknown>, { points?: { points?: number; ptsRank?: number; staff?: boolean } }>(functions, "verifyVipRequest")({ action: "mine" })
      .then((r) => {
        const p = r.data?.points;
        if (!p) return;
        setPoints(fmtCoins(Number(p.points || 0)));
        setRank(p.staff ? "—" : p.ptsRank ? `#${p.ptsRank}` : "—");
      })
      .catch(() => {});
  }, []);
  const pick = (names: string[]) => names.map((n) => items.find((i) => i.title === n)).filter(Boolean) as DItem[];
  const used = new Set([...PLAY, ...CONTESTS, ...PROGRESS, ...SHOP, ...COMMUNITY, "Leader Board"]);
  return (
    <div className="min-h-dvh pb-8" style={{ background: c.bg }}>
      <div className="flex items-center gap-3 px-4 pb-[18px] pt-4" style={{ background: c.top, borderRadius: "0 0 28px 28px" }}>
        <button type="button" onClick={() => router.back()} aria-label="Back" className="flex h-[42px] w-[42px] items-center justify-center rounded-full pb-1 text-[28px] font-bold shadow-[0_1px_3px_rgba(0,0,0,.15)]" style={{ background: c.card, color: c.ink }}>
          ‹
        </button>
        <p className="text-[24px] font-black" style={{ color: c.ink }}>Discover</p>
      </div>
      <div className="mx-auto max-w-2xl">
        {/* 🧭 B, one column (miglife 2026-12-16): the three numbers in one slim strip, then every
            section as one white card with rows (icon · name · LIVE · ›), like the side menu */}
        <div className="mx-4 mt-3 flex overflow-hidden rounded-[14px] py-2" style={{ background: c.card, boxShadow: c.shadow }}>
          <Stat c={c} label="Coins" value={coins ? `🪙 ${coins}` : null} href="/wallet" />
          <Stat c={c} label="Points" value={points ? `⭐ ${points}` : null} href="/verify-vip" />
          <Stat c={c} label="Rank" value={rank ? `🏅 ${rank}` : null} href="/verify-vip" />
        </div>
        <ListCard c={c} title="PLAY" items={pick(PLAY)} />
        <ListCard c={c} title="CONTESTS" items={pick(CONTESTS)} />
        <ListCard c={c} title="PROGRESS" items={pick(PROGRESS)} />
        <ListCard c={c} title="SHOP" items={pick(SHOP)} />
        <ListCard c={c} title="COMMUNITY" items={pick(COMMUNITY)} />
        <ListCard c={c} title="MORE" items={items.filter((i) => !used.has(i.title))} />
      </div>
    </div>
  );
}

type C = ReturnType<typeof colors>;

function fmtCoins(n: number) {
  return n >= 1_000_000 ? `${(Math.floor(n / 10_000) / 100).toFixed(2)}M` : n >= 1000 ? `${(n / 1000).toFixed(1)}K` : String(n);
}

function Stat({ c, label, value, href }: { c: C; label: string; value: string | null; href: string }) {
  return (
    <Link href={href} className="min-w-0 flex-1 border-l px-3 first:border-l-0" style={{ borderColor: "rgba(200,112,48,.18)" }}>
      <p className="truncate text-[11px]" style={{ color: c.muted }}>{label}</p>
      <p className="truncate text-[16px] font-bold" style={{ color: c.ink }}>{value ?? "—"}</p>
    </Link>
  );
}

/** 🧭 one section: a white card, one row per item (icon · name · LIVE · ›) */
function ListCard({ c, title, items }: { c: C; title: string; items: DItem[] }) {
  if (!items.length) return null;
  return (
    <>
      <p className="pb-1.5 pl-5 pt-3 text-[11.5px] font-bold tracking-[1.4px]" style={{ color: c.muted }}>{title}</p>
      <div className="mx-4 overflow-hidden rounded-[16px]" style={{ background: c.card, boxShadow: c.shadow }}>
        {items.map((f, i) => (
          <div key={f.title}>
            {i > 0 && <div className="ml-14 mr-3 h-px" style={{ background: "rgba(200,112,48,.14)" }} />}
            <ItemLink item={f} className="flex h-12 w-full items-center gap-3 px-3">
              <Square title={f.title} size={32} />
              <span className="min-w-0 flex-1 truncate text-[15px] font-bold" style={{ color: c.ink }}>{f.title}</span>
              {LIVE.has(f.title) && <span className="rounded-lg bg-[#D32F2F1F] px-1.5 py-0.5 text-[10px] font-black text-[#D32F2F]">LIVE</span>}
              <span className="text-[19px] font-bold" style={{ color: c.muted }}>›</span>
            </ItemLink>
          </div>
        ))}
      </div>
    </>
  );
}


/** an item: a link, or the Daily Spin popup */
function ItemLink({ item, className, style, children }: { item: DItem; className: string; style?: React.CSSProperties; children: React.ReactNode }) {
  if (item.href === "#spin") {
    return <button type="button" onClick={() => openDailySpin()} className={`${className} text-left`} style={style}>{children}</button>;
  }
  return <Link href={item.href} className={className} style={style}>{children}</Link>;
}



function Square({ title, size }: { title: string; size: number }) {
  return (
    <span className="flex shrink-0 items-center justify-center" style={{ width: size, height: size, borderRadius: size * 0.28, background: TILE[title] || "#F2711C" }}>
      <DIcon name={ICON[title] || "dot"} size={size / 2} />
    </span>
  );
}

const ICON: Record<string, string> = {
  "Daily Spin": "dice", "Play Zone": "game", "Ludo Contest": "game", "Game Contest": "game", "Luxury Festival": "diamond",
  "Gift Contest": "gift", "Gift Gallery": "gift", "Lucky User": "clover", "Combo King": "trophy", "Season Pass": "ticket", "Daily Missions": "target",
  "Leader Board": "trophy", "VIP Subscription": "crown", "Style Studio": "brush", "Entry Effects": "sparkle",
  "Music Library": "music", "Sticker Store": "image", FeelMig: "chat", SoundMig: "wave", "Supporters Badge": "shield",
  Announcements: "megaphone", Feed: "doc", Community: "users", "miGlife Partner": "handshake", "Verification & VIP": "verified",
};

const arc = (cx: number, cy: number, r: number, startDeg: number, sweepDeg: number) => {
  const a0 = (startDeg * Math.PI) / 180, a1 = ((startDeg + sweepDeg) * Math.PI) / 180;
  return `M${cx + r * Math.cos(a0)} ${cy + r * Math.sin(a0)} A${r} ${r} 0 ${Math.abs(sweepDeg) > 180 ? 1 : 0} ${sweepDeg > 0 ? 1 : 0} ${cx + r * Math.cos(a1)} ${cy + r * Math.sin(a1)}`;
};
const seal = Array.from({ length: 16 }, (_, k) => {
  const a = (Math.PI * 2 * k) / 16 - Math.PI / 2;
  const r = k % 2 === 0 ? 9.5 : 7.8;
  return `${k === 0 ? "M" : "L"}${12 + r * Math.cos(a)} ${12 + r * Math.sin(a)}`;
}).join(" ") + " Z";
const dot = (x: number, y: number, r = 1.3) => <circle cx={x} cy={y} r={r} fill="#fff" stroke="none" />;

/** the app's white 24×24 line icons (DiscoverPeach.kt dpDrawIcon) */
export function DIcon({ name, size = 20 }: { name: string; size?: number }) {
  const shapes: Record<string, React.ReactNode> = {
    dice: <><rect x="4" y="4" width="16" height="16" rx="4" />{dot(8.7, 8.7)}{dot(15.3, 8.7)}{dot(12, 12)}{dot(8.7, 15.3)}{dot(15.3, 15.3)}</>,
    game: <><rect x="2.5" y="7" width="19" height="11" rx="5.5" /><path d="M7.5 10.5 V14.5 M5.5 12.5 H9.5" />{dot(15.5, 11.5, 1.1)}{dot(17.8, 13.8, 1.1)}</>,
    diamond: <path d="M6.5 4.5 H17.5 L21 9.5 L12 20 L3 9.5 Z M3 9.5 H21 M9.5 4.5 L8.5 9.5 L12 20 L15.5 9.5 L14.5 4.5" />,
    gift: <><rect x="3.5" y="8" width="17" height="4.5" rx="1" /><path d="M5 12.5 V20.5 H19 V12.5 M12 8 V20.5 M12 8 L9 4.5 L6.8 5.6 L8.5 8 M12 8 L15 4.5 L17.2 5.6 L15.5 8" /></>,
    clover: <><circle cx="12" cy="7.6" r="3.2" /><circle cx="16.4" cy="12" r="3.2" /><circle cx="12" cy="16.4" r="3.2" /><circle cx="7.6" cy="12" r="3.2" /><path d="M12 12 L14.5 21" /></>,
    ticket: <><path d="M3 7 H21 V10 M21 14 V17 H3 V14 M3 10 V7" /><path d={arc(21, 12, 2, -90, -180)} /><path d={arc(3, 12, 2, 90, -180)} /><rect x="8" y="10" width="8" height="4" rx="1" /></>,
    target: <><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="4.5" />{dot(12, 12, 1.2)}</>,
    trophy: <><path d="M7 4 H17 V10 M7 10 V4 M12 15 V18 M8 20.5 H16 M9 18 H15" /><path d={arc(12, 10, 5, 0, 180)} /><path d={arc(7, 7.5, 2.5, 90, 180)} /><path d={arc(17, 7.5, 2.5, -90, 180)} /></>,
    crown: <path d="M3 8 L7.5 12.5 L12 5 L16.5 12.5 L21 8 L19 18.5 H5 Z" />,
    brush: <path d="M19 4 L20.5 5.5 L12 14 L10.5 12.5 Z M10 14.5 L7 15 L5.5 19.5 L9.5 18 L10.5 15.5" />,
    sparkle: <path d="M12 3 L13.9 10.1 L21 12 L13.9 13.9 L12 21 L10.1 13.9 L3 12 L10.1 10.1 Z" />,
    music: <><circle cx="7" cy="17.5" r="2.5" /><circle cx="17" cy="15.5" r="2.5" /><path d="M9.5 17.5 V5.5 L19.5 3.5 V15.5" /></>,
    image: <><rect x="3" y="4" width="18" height="16" rx="2.5" /><circle cx="9" cy="9.5" r="1.8" /><path d="M3.5 18 L9.5 12.5 L13 16 L16 13 L20.5 17.5" /></>,
    chat: <path d="M4 5 H20 V16 H10 L6 20 V16 H4 Z" />,
    wave: <path d="M4.5 10.5 V13.5 M8.25 7.5 V16.5 M12 4 V20 M15.75 8 V16 M19.5 10.5 V13.5" />,
    shield: <path d="M12 3 L19.5 6 L19 13 L12 21 L5 13 L4.5 6 Z M8.5 12 L11 14.5 L15.5 9.5" />,
    megaphone: <><path d="M4 10 V14 H8 L15 18.5 V5.5 L8 10 Z M8 14 L9.5 20" /><path d={arc(15, 12, 3.5, -60, 120)} /></>,
    doc: <><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M8.5 8 H15.5 M8.5 12 H15.5 M8.5 16 H13" /></>,
    users: <><circle cx="9" cy="8.5" r="3.5" /><path d={arc(9, 20.5, 6.5, 180, 180)} /><path d={arc(16, 8.5, 3, -90, 180)} /><path d="M18 14.5 L21.5 20.5" /></>,
    verified: <path d={`${seal} M8.5 12.2 L11 14.7 L15.8 9.8`} />,
    handshake: <path d="M2.5 9 L6 6.5 L9.5 8 M21.5 9 L18 6.5 H13.5 L9 11 L11 12.5 L14 10 M14 10 L19 14.5 L15 18.5 M4.5 13 L9 17.5 L11.5 19 L13.5 18.5 H15" />,
    dot: dot(12, 12, 3),
  };
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="#fff" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {shapes[name] || shapes.dot}
    </svg>
  );
}

/** 🍑 the Peach page header: a round back button, the title and a small line (like DiscoverPeachHeader) */
export function PeachHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  const router = useRouter();
  const c = colors(useDarkTheme());
  return (
    <div className="flex items-center gap-3 px-4 pb-[18px] pt-4" style={{ background: c.top, borderRadius: "0 0 28px 28px" }}>
      <button type="button" onClick={() => router.back()} aria-label="Back" className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-full pb-1 text-[28px] font-bold shadow-[0_1px_3px_rgba(0,0,0,.15)]" style={{ background: c.card, color: c.ink }}>
        ‹
      </button>
      <div className="min-w-0">
        <p className="truncate text-[24px] font-black" style={{ color: c.ink }}>{title}</p>
        {subtitle && <p className="truncate text-[12.5px] font-medium" style={{ color: c.muted }}>{subtitle}</p>}
      </div>
    </div>
  );
}
export const peachColors = colors;

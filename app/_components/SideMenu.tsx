"use client";

import { openPresencePopup } from "./PresencePopup";
import { InstallMenuButton } from "./InstallHint";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "firebase/auth";
import { doc, onSnapshot } from "firebase/firestore";
import { auth, db } from "../../lib/firebase";
import { badgeText } from "../../lib/useBadges";
import { detachPushForLogout } from "../../lib/push";
import { leaveAllOpenRooms } from "../../lib/openRooms";
import { useSession } from "./AppSession";
import { useFounderPerms } from "../../lib/founder";
import { useSwitchedSession } from "../../lib/switchAccount";
import { markOfflineForLogout } from "../../lib/heartbeat";
import { useIsClassic } from "../../lib/uiStyle";
import { brandMiglife } from "../../lib/brand";
import { QDivider, QGroup, QHeader, QRow, QSectionLabel, qColors, useDarkTheme, type QItem } from "./SideMenuQ";
import { returnToMiglife } from "../../lib/switchAccount";

// 🎨 Each menu row's own colour (like the Community page's cards).
const MENU_COLORS: Record<string, string> = {
  Lobby: "#3F55C7",
  Profile: "#12AFC7",
  Wallet: "#E0A800",
  "Daily Spin": "#8B5CF6",
  Friends: "#22A447",
  Discover: "#7B3FC7",
  "miglife secret": "#E12A2A",
  "Switch Account": "#FF6F00",
  "Play Zone": "#E0457B",
  Settings: "#5B6B8C",
};
import { clearRememberedAmounts } from "../../lib/amountMemory";
import { openDailySpin } from "./DailySpinPopup";

// The app's menu: profile card (level, XP, coins), the page links and Logout.
// Phones open it from ☰; laptops show it as a sidebar (DesktopSidebar).

type Me = { level: number; xp: number; coins: number; photo: string; online: boolean; presence: string };

/** 🚪 Log out: stop pushes, leave the rooms, go offline, then sign out. */
export async function logoutNow(uid: string | undefined) {
  await detachPushForLogout();
  if (uid) await leaveAllOpenRooms(uid);
  await markOfflineForLogout(uid);
  clearRememberedAmounts(); // logout resets the chosen game amounts
  await signOut(auth);
}

export function MenuPanel() {
  const pathname = usePathname() || "/";
  const { user, username, badges } = useSession();
  const uid = user?.uid;
  const [me, setMe] = useState<Me | null>(null);
  const founder = useFounderPerms();
  const switched = useSwitchedSession();
  const classic = useIsClassic();
  const dark = useDarkTheme();

  useEffect(() => {
    if (!uid) return;
    return onSnapshot(doc(db, "users", uid), (snap) => {
      const d = snap.data() || {};
      setMe({
        level: Number(d.level || 1),
        xp: Number(d.xp || 0),
        coins: Number(d.balance || 0),
        photo: String(d.photoUrl || d.profilePic || d.avatarUrl || d.imageUrl || "").trim(),
        online: String(d.presenceStatus || "ONLINE").toUpperCase() === "ONLINE",
        presence: String(d.presenceStatus || "ONLINE").toUpperCase(),
      });
    });
  }, [uid]);

  const links: [string, string, string, number][] = [
    ["/", "🏠", "Lobby", 0],
    ["/profile/me", "👤", "Profile", 0],
    ["/wallet", "👛", "Wallet", 0],
    // 🎲 opens the Daily Lucky Spin wheel (not a page)
    ["#spin", "🎲", "Daily Spin", 0],
    ["/friends", "👥", "Friends", badges.requests],
    ["/explore", "🧭", "Discover", 0],
    // The founder tools, like the app's "miglife secret" (founders only).
    ...(founder.isAnyFounder ? ([["/secret", "🔐", "miglife secret", 0]] as [string, string, string, number][]) : []),
    // 🔀 miglife's Switch Account (also shown inside an account miglife opened, to switch on / return)
    ...(founder.isMigwith || switched ? ([["/switch-account", "🔀", "Switch Account", 0]] as [string, string, string, number][]) : []),
    ["/games", "🎮", "Play Zone", 0],
    ["/settings", "⚙️", "Settings", 0],
  ];

  const logout = () => logoutNow(uid);
  // Millions with 2 decimals (19.58M): with one, a 25K gift didn't change the number.
  const coinsText = me
    ? me.coins >= 1_000_000
      ? `${(Math.floor(me.coins / 10_000) / 100).toFixed(2)}M`
      : me.coins >= 1000
        ? `${(me.coins / 1000).toFixed(1)}K`
        : String(me.coins)
    : "…";

  // 📟 CLASSIC menu: orange header with a square photo, name, presence + level,
  // a blue XP | Coins strip, then plain white rows with an orange icon tile,
  // thin dividers and a blue bar on the open page.
  if (classic) {
    const presence = me?.presence || "ONLINE";
    const presenceLabel = { ONLINE: "Online", BUSY: "Busy", AWAY: "Away" }[presence] || "Offline";
    const presenceColor = { ONLINE: "#3CC24A", BUSY: "#E53935", AWAY: "#FFB300" }[presence] || "#9AA3AE";
    return (
      <div className="-m-3 min-h-full bg-white pb-2 text-[#16315F]">
        <Link href="/profile/me" className="flex items-center gap-3 bg-gradient-to-b from-[#FF9D2E] to-[#F07A00] p-3">
          <span className="flex h-[58px] w-[58px] shrink-0 items-center justify-center overflow-hidden rounded border-2 border-white bg-[#FFE0B8] text-[26px] font-bold text-[#F07A00]">
            {me?.photo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={me.photo} alt="" className="h-full w-full rounded-sm object-cover p-0.5" />
            ) : (
              username.slice(0, 1).toUpperCase() || "U"
            )}
          </span>
          <span className="min-w-0 flex-1">
            <span data-notranslate className="block truncate text-[19px] font-bold text-white">
              {username || "User"}
            </span>
            <span className="mt-1 flex items-center gap-[5px] text-[13px] font-semibold text-white/95">
              {/* tap the status = the Presence Status popup (the rest opens the profile) */}
              <span
                role="button"
                tabIndex={0}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  openPresencePopup();
                }}
                className="flex items-center gap-[5px] rounded-full px-1 -mx-1 hover:bg-white/15"
              >
                <span className="h-2.5 w-2.5 rounded-full border border-white" style={{ background: presenceColor }} />
                {presenceLabel}
              </span>
              · Level {me?.level ?? "…"}
            </span>
          </span>
          <span className="text-[26px] text-white">›</span>
        </Link>
        <div className="flex bg-gradient-to-b from-[#5A8FD6] to-[#2F6ABD] py-[7px] text-white">
          <Link href="/level" className="flex-1 text-center">
            <span className="block text-sm font-extrabold">{me ? me.xp.toLocaleString() : "…"}</span>
            <span className="block text-[11px] text-white/85">⭐ XP</span>
          </Link>
          <span className="w-px bg-white/35" />
          <Link href="/wallet" className="flex-1 text-center">
            <span className="block text-sm font-extrabold">{coinsText}</span>
            <span className="block text-[11px] text-white/85">🪙 Coins</span>
          </Link>
        </div>
        <div className="h-[2px] bg-[#F07A00]" />
        {links.map(([href, icon, label]) => {
          const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
          const n = href === "/friends" ? badges.messages : 0;
          return (
            <Link
              key={href}
              href={href}
              onClick={href === "#spin" ? (e) => (e.preventDefault(), openDailySpin()) : undefined}
              className={`relative flex items-center after:absolute after:bottom-0 after:left-[50px] after:right-0 after:h-px after:bg-[#DDE3EA] ${
                active ? "bg-[#E3EEFB]" : "hover:bg-[#F6F8FB]"
              }`}
            >
              <span className={`w-1 self-stretch ${active ? "bg-[#2F6ABD]" : ""}`} />
              <span className="flex flex-1 items-center py-[11px] pl-2.5 pr-3">
                <span
                  className={`flex h-[26px] w-[26px] items-center justify-center rounded bg-gradient-to-b text-sm text-white ${
                    active ? "from-[#5A8FD6] to-[#2F6ABD]" : "from-[#FF9D2E] to-[#F07A00]"
                  }`}
                >
                  {icon}
                </span>
                <span className={`ml-3 flex-1 text-[15px] ${active ? "font-bold text-[#2F6ABD]" : "font-medium"}`}>
                  {brandMiglife(label)}
                </span>
                {n > 0 && <span className="mr-1.5 text-[13px] font-bold text-[#F07A00]">✉ {n > 99 ? "99+" : n}</span>}
                <span className="text-xl text-[#A9B4C2]">›</span>
              </span>
            </Link>
          );
        })}
        <InstallMenuButton />
        <FacebookGroupButton />
        {/* 🚪 Logout: deliberately quiet — small grey text at the very bottom, no
            colour, no card (a bright red button invites taps), like the app */}
        <button
          type="button"
          onClick={logout}
          className="mx-auto mt-[18px] flex items-center gap-1.5 rounded-[4px] border border-[#C9D2DE] bg-white px-5 py-2 text-[13px] font-semibold text-[#5A6B82] hover:bg-[#F4F6F9]"
        >
          ↪ Log out
        </button>
        <p className="mt-1 text-center text-[10px] text-[#8A97A8]">miGlife Web</p>
      </div>
    );
  }

  // 📱 2026-12-08 design Q (Peach) / R (Dark), like the app's WebStyleSideMenu.kt:
  // Daily Spin and Play Zone now live inside Discover.
  const is = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));
  const main: QItem[] = [
    { href: "/", label: "Lobby", color: "#2563EB", active: is("/") },
    { href: "/profile/me", label: "Profile", color: "#F2711C", active: is("/profile/me") },
    { href: "/wallet", label: "Wallet", color: "#F5B300", active: is("/wallet"), trailing: coinsText },
    { href: "/friends", label: "Friends", color: "#10B981", active: is("/friends"), badge: badges.messages + badges.requests },
    { href: "/explore", label: "Discover", color: "#EC4899", active: is("/explore") },
    { href: "/merchant", label: "miGlife Partner", color: "#10B981", active: is("/merchant") },
  ];
  const news: QItem[] = [
    { href: "/announcements", label: "Announcements", color: "#3B82F6", active: is("/announcements") },
    { href: "/leaderboard", label: "Leader Board", color: "#F5B300", active: is("/leaderboard") },
    // 🫂 2026-12-19 (miglife): Community moved here from Discover, like the app
    { href: "/members", label: "Community", color: "#7B1FB8", active: is("/members") },
    ...(founder.isAnyFounder && !switched ? [{ href: "/secret", label: "miGlife secret", color: "#6366F1", active: is("/secret") }] : []),
  ];
  const account: QItem[] = [
    { href: "/settings", label: "Settings", color: "#64748B", active: is("/settings") },
    ...(founder.isMigwith || switched ? [{ href: "/switch-account", label: "Switch Account", color: "#0EA5E9", active: is("/switch-account") }] : []),
    ...(switched ? [{ href: "#return", label: "Return to founder", color: "#0EA5E9", onClick: () => { returnToMiglife(); } }] : []),
  ];
  return (
    // 📏 2026-12-16 (miglife: "fits, but too small"): each row's height comes from the screen's
    // own height — big rows on a tall phone, a bit smaller on a short one (never under 40px)
    <div
      className="-m-3 min-h-full"
      style={{
        background: qColors(dark).page,
        ["--qrow" as string]: `clamp(40px, calc((100dvh - 200px) / ${main.length + news.length + account.length + 2}), 54px)`,
      }}
    >
      <QHeader name={username} photo={me?.photo || ""} level={me?.level ?? 1} xp={me?.xp ?? 0} presence={me?.presence || "ONLINE"} onPresence={openPresencePopup} coinsText={me ? coinsText : ""} />
      <div className="flex flex-col gap-1 px-2.5 py-1.5">
        <QGroup>
          {main.map((it, i) => (
            <div key={it.href}>{i > 0 && <QDivider />}<QRow item={it} /></div>
          ))}
        </QGroup>
        <QSectionLabel text="NEWS & RANKING" />
        <QGroup>
          {news.map((it, i) => (
            <div key={it.href}>{i > 0 && <QDivider />}<QRow item={it} /></div>
          ))}
        </QGroup>
        <QSectionLabel text="ACCOUNT & SETTINGS" />
        <QGroup>
          {account.map((it) => (
            <div key={it.href}><QRow item={it} /><QDivider /></div>
          ))}
          <QRow item={{ href: FACEBOOK_GROUP_URL, label: "Facebook group", color: "#1877F2", trailing: "Join" }} />
        </QGroup>
        <InstallMenuButton />
        <div className="mt-1">
          <QGroup>
            <button type="button" onClick={logout} className="w-full text-left">
              <QRowStatic label="Log out" color="#EF4444" />
            </button>
          </QGroup>
        </div>

      </div>
    </div>
  );
}

/** the Log out row: red label, no arrow (it is a button, not a link) */
function QRowStatic({ label, color }: { label: string; color: string }) {
  return (
    <span className="pointer-events-none block">
      <QRow item={{ href: "#x", label, color }} labelColor="#EF4444" chevron={false} />
    </span>
  );
}

/* Laptop / desktop: the menu stays open on the left. */
export function DesktopSidebar() {
  const { user } = useSession();
  if (!user) return null;
  return (
    <aside className="sticky top-[53px] hidden h-[calc(100vh-53px)] w-72 shrink-0 overflow-y-auto border-r border-[#F6DCC6] p-3 text-[#0B2A5B] lg:flex lg:flex-col" style={{ background: "#FFFAF5" }}>
      <MenuPanel />
    </aside>
  );
}

// 👥 miGlife's Facebook group: a round button with the Facebook "f", just
// above Log out (same link as Settings › Join our Facebook Group). Same in the app.
export const FACEBOOK_GROUP_URL = "https://www.facebook.com/share/g/1BRd2amXTK/";
function FacebookGroupButton() {
  return (
    <div className="mt-5 flex justify-center">
      <a
        href={FACEBOOK_GROUP_URL}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Join our Facebook Group"
        className="flex flex-col items-center gap-1 transition active:scale-95"
      >
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#FBE9E3] shadow-[0_2px_8px_-3px_rgba(0,0,0,.2)]">
          <svg viewBox="0 0 24 24" className="h-9 w-9" aria-hidden>
            <circle cx="12" cy="12" r="12" fill="#1877F2" />
            <path
              fill="#fff"
              d="M15.1 12.6h-2.2V20h-3v-7.4H8.4V10h1.5V8.4c0-2 .9-3.4 3.4-3.4h2v2.6h-1.3c-.9 0-1.1.4-1.1 1V10h2.4l-.2 2.6Z"
            />
          </svg>
        </span>
        <span className="text-[11px] font-semibold text-[#5A6B82]">Facebook Group</span>
      </a>
    </div>
  );
}

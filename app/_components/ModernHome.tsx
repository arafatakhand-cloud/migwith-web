"use client";

import { SupporterJersey } from "./SupporterBadge";
import type { SupporterTeam } from "../../lib/supporterTeams";

import { openPresencePopup } from "./PresencePopup";
import Link from "next/link";
import { totalXpForLevel } from "../../lib/level";
import { chatHref, useUnreadChats } from "../../lib/privateChat";
import { useState } from "react";
import { withEmotes } from "./Emote";

// ✨ MODERN Home (the app's ModernHomeTop): gradient hero card (photo with a
// rainbow ring, name + role, status, level bar with XP; a stats card: Email / Alerts /
// Friends / Online), a live sports card, friend search, an "online now" strip
// and friend cards. Classic keeps its own strip and folder list.

export type HomeFriend = {
  name: string;
  photo: string;
  online: boolean;
  level: number;
  country: string;
  status: string;
};

function Avatar({ name, photo, size, ring }: { name: string; photo: string; size: number; ring?: string }) {
  return (
    <span
      className="flex shrink-0 items-center justify-center overflow-hidden rounded-full font-bold text-[#174EA6]"
      style={{ width: size, height: size, background: photo ? undefined : "#E0E8F4", border: ring ? `2px solid ${ring}` : undefined }}
    >
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={photo} alt="" className="h-full w-full object-cover" />
      ) : (
        name.slice(0, 1).toUpperCase()
      )}
    </span>
  );
}

// the line icons of the stats card
// Style E: a plain line glyph (no coloured disc) with a coloured bar on the top edge.
const STAT_GLYPHS: Record<string, React.ReactNode> = {
  mail: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="3" />
      <path d="M4 7l8 6 8-6" />
    </>
  ),
  bell: (
    <>
      <path d="M6 16V11a6 6 0 0112 0v5l1.5 2h-15z" />
      <path d="M10 20a2 2 0 004 0" />
    </>
  ),
  chat: (
    <>
      <path d="M5 6h14a2 2 0 012 2v7a2 2 0 01-2 2h-7l-4 3v-3H5a2 2 0 01-2-2V8a2 2 0 012-2z" />
    </>
  ),
  users: (
    <>
      <circle cx="9" cy="9" r="3.2" />
      <path d="M3.5 19c.6-3 2.9-4.8 5.5-4.8s4.9 1.8 5.5 4.8" />
      <circle cx="16.5" cy="8.5" r="2.6" />
      <path d="M16 13.6c2.4.1 4.1 1.8 4.6 4.4" />
    </>
  ),
  online: (
    <>
      <circle cx="12" cy="12" r="5" fill="currentColor" />
      <circle cx="12" cy="12" r="9" opacity=".4" />
    </>
  ),
};

// 🎨 one slim cell of the 6D stats card: a colour 6D icon tile (gloss on top,
// a darker lip underneath) + the number and the name. Something new: a pulsing
// red dot on the tile and the number in the tile's colour.
function StatCell6D({
  href,
  glyph,
  value,
  label,
  top,
  bottom,
  lip,
  highlight = false,
  onClick,
}: {
  href: string;
  glyph: keyof typeof STAT_GLYPHS;
  value: number;
  label: string;
  top: string;
  bottom: string;
  lip: string;
  highlight?: boolean;
  onClick?: (e: React.MouseEvent) => void;
}) {
  // 🏷 2026-12-01 (miglife picked B, same as the app): one slim chip — the number and the
  // name side by side ("0 Email"), a thin border in the cell's colour, so the room list
  // sits higher. Something new → a stronger border and the NEW tag on top.
  void bottom;
  return (
    <Link
      href={href}
      onClick={onClick}
      aria-label={`${label}: ${value}`}
      data-cell6d=""
      className="relative flex h-[34px] min-w-0 flex-1 items-center justify-center rounded-[20px] bg-white px-1 transition-transform active:scale-[0.97]"
      style={{ border: highlight ? `1.5px solid ${top}` : `1px solid ${lip}59` }}
    >
      {highlight && (
        <span className="pointer-events-none absolute -top-[8px] left-1/2 z-10 -translate-x-1/2 rounded-md bg-gradient-to-r from-[#EF4444] to-[#F97316] px-[5px] py-px text-[7.5px] font-black leading-[9px] tracking-wide text-white">
          NEW
        </span>
      )}
      <span className="relative flex min-w-0 items-center gap-1 whitespace-nowrap leading-none">
        <span className="text-[14px] font-black" style={{ color: lip }}>
          {value > 999 ? "999+" : value}
        </span>
        <span className="truncate text-[11.5px] font-bold text-[#5B6B86]">{label}</span>
      </span>
    </Link>
  );
}


// 🎨 The role chip's writing in the role's own colour (the app's role colours;
// the light ones a shade darker so they read on the white chip).
function roleInk(label: string): string {
  const r = label.trim().toLowerCase();
  if (r === "merchant") return "#9C27B0";
  if (r === "mentor") return "#E0102F";
  // (Founder stays the plain blue, like a normal user)
  if (r === "admin" || r === "administrator") return "#F39C12";
  if (r === "staff") return "#1FA80E";
  if (r === "elite" || r === "elite user") return "#0097A7";
  if (r === "country rep") return "#9A6E52";
  return "#3984D9";
}

export function ModernHomeTop({
  username,
  photo,
  roleLabel,
  presence,
  status,
  xp,
  level,
  levelIcon,
  levelBadgeUrl = "",
  supporter = null,
  friends,
  unreadEmails,
  unreadAlerts,
  unreadChats = 0,
  unreadRequests = 0,
  search,
  onSearch,
  onStatus,
}: {
  username: string;
  photo: string;
  roleLabel: string;
  presence: string;
  status: string;
  xp: number;
  level: number;
  levelIcon: string;
  /** The uploaded tier picture, if miglife set one. */
  levelBadgeUrl?: string;
  /** ⚽ my Supporter Colours team: its jersey shows faint behind the card (like the profile). */
  supporter?: SupporterTeam | null;
  friends: HomeFriend[];
  unreadEmails: number;
  unreadAlerts: number;
  /** Unread private messages (the 4th tile: Chat). */
  unreadChats?: number;
  /** 🤝 friend requests waiting for me (red badge on Friends) */
  unreadRequests?: number;
  search: string;
  onSearch: (v: string) => void;
  onStatus: () => void;
}) {
  const online = friends.filter((f) => f.online);
  const unreadList = useUnreadChats(username);
  const [sendersOpen, setSendersOpen] = useState(false);
  const start = totalXpForLevel(level);
  const next = totalXpForLevel(level + 1);
  const frac = next > start ? Math.min(1, Math.max(0, (xp - start) / (next - start))) : 0;
  const dot = { ONLINE: "#3CC24A", BUSY: "#E53935", AWAY: "#FFB300" }[presence] || "#9AA3AE";
  const presenceLabel = { ONLINE: "Online", BUSY: "Busy", AWAY: "Away", INVISIBLE: "Invisible" }[presence] || "Offline";
  return (
    // see-through: the Lobby's background shows behind (Dashboard)
    <div className="pb-1.5">
      {/* ✨ AURORA hero card (the app's AuroraProfileCard): soft coloured lights
          drift behind the card, the photo's rainbow ring turns, the status sits
          in a bubble (2 lines) and the XP bar says how much is left, with a shine. */}
      <div
        className="aurora-card relative mx-2 mt-2 mb-1 overflow-hidden rounded-[18px] px-2.5 py-2 text-white shadow-[0_10px_24px_rgba(21,101,216,.4)]"
        style={{ background: "linear-gradient(170deg, #0B2A3C, #0F3B52)" }}
      >
        <span aria-hidden className="aurora-light aurora-a" />
        <span aria-hidden className="aurora-light aurora-b" />
        <span aria-hidden className="aurora-light aurora-c" />
        {supporter && (
          // 🛡 B2: still behind, but clearer and 6D (half see-through)
          <span className="pointer-events-none absolute right-16 -top-5 opacity-50" aria-hidden>
            <SupporterJersey team={supporter} size={150} depth />
          </span>
        )}
        <div className="relative flex items-center">
          <Link href="/profile/me" className="relative h-16 w-16 shrink-0">
            <span
              aria-hidden
              className="aurora-ring absolute inset-0 rounded-full"
              style={{ background: "conic-gradient(#FFD36B, #FF6FA5, #8B5CFF, #3FC1E8, #FFD36B)" }}
            />
            <span className="absolute inset-[3px]">
              <Avatar name={username || "U"} photo={photo} size={60} ring="#FFFFFF" />
            </span>
          </Link>
          <div className="ml-3 min-w-0 flex-1">
            <div className="flex min-w-0 items-center gap-2">
              <button type="button" onClick={openPresencePopup} aria-label="Change my status" title="Change my status" className="h-[14px] w-[14px] shrink-0 rounded-full border-2 border-[#0b2a3c] transition active:scale-90" style={{ background: dot }} />
              <Link href="/profile/me" data-notranslate className="block truncate text-[17px] font-extrabold">
                {username || "User"}
              </Link>
            </div>
            {/* status bubble */}
            <button
              type="button"
              onClick={onStatus}
              data-notranslate
              className="mh-status relative mt-1.5 flex h-[34px] w-full items-center overflow-hidden rounded-[14px] border-0 bg-[#0F2E42] px-[11px] py-1.5 text-left text-[14px] leading-[18px] text-[#38BDF8] before:absolute before:-top-[7px] before:left-5 before:border-x-[7px] before:border-b-[7px] before:border-x-transparent before:border-b-white/30 before:content-['']"
            >
              <span className="min-w-0 flex-1 truncate text-[14px] leading-[19px]">💬 {status || "What are you thinking?"}</span>
              <span className="pl-1.5 text-xs text-white/70">✎</span>
            </button>
          </div>

          <div className="ml-2 flex w-[80px] shrink-0 flex-col items-center gap-1.5 self-center">
            <Link href="/level" className="flex flex-col items-center">
              {levelBadgeUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={levelBadgeUrl} alt="" className="h-11 w-11 object-contain" />
              ) : (
                <span className="text-[34px] leading-none">{levelIcon}</span>
              )}
            </Link>
            <Link href="/level" className="block w-full">
              {/* 🎚 C (miglife 2026-12-04): a taller bar with the level and how far it is inside */}
              <span data-nodark="" className="relative block h-4 overflow-hidden rounded-full bg-[#e5e7eb]">
                <span
                  className="xp-fill relative block h-full overflow-hidden rounded-full bg-gradient-to-r from-[#38BDF8] to-[#60A5FA]"
                  style={{ width: `${frac * 100}%` }}
                >
                  <span aria-hidden className="xp-shine absolute inset-y-0 w-[35%]" />
                </span>
                <span className="absolute inset-0 flex items-center justify-center whitespace-nowrap text-[9.5px] font-black text-[#0F1D3A]">
                  Lv {level} · {Math.floor(frac * 100)}%
                </span>
              </span>
            </Link>
          </div>
        </div>
      </div>

      {/* 📊 stats card — smart tiles: each its own colour; something NEW lights
          its tile up with a glowing border and a pulsing dot; Online pulses
          while friends are online (see StatCell6D below). */}
      {/* 🎨 6D C2 (miglife): all four in ONE raised white card, slim cells — a
          colour 6D icon tile on the left, the number + name on the right, thin
          lines between them. Same as the app (HomeStatCell6D). */}
      {/* ⭕ 2026-12-09 (miglife picked C): three round icon buttons, the name under them,
          a red number on Email / Alerts only when something is new (same as the app) */}
      <div
        className="mh-stats6d relative mx-2.5 mb-2 flex items-start justify-around px-0.5 pt-2"
      >
        <RoundStat href="/mail" glyph="mail" unread={unreadEmails} label="Email" ring="#60A5FA" ink="#2563EB" />
        <RoundStat href="/alerts" glyph="bell" unread={unreadAlerts} label="Alerts" ring="#FDBA74" ink="#EA580C" />
        {/* 🤝 2026-12-10 (miglife): the red badge on Friends = NEW friend requests (no friend count) */}
        <RoundStat href="/friends" glyph="users" unread={unreadRequests} label="Friends" ring="#C4B5FD" ink="#7C3AED" />
        {/* (💬 Chat tile removed 2026-12-05 by miglife — the "💬 New:" row below shows who wrote) */}
        {sendersOpen && unreadList.length > 1 && (
          <>
            <span className="fixed inset-0 z-30" onClick={() => setSendersOpen(false)} />
            <div className="absolute right-2.5 top-full z-40 mt-2 w-[min(290px,calc(100%-20px))] rounded-[18px] bg-[#FFFFFF] p-1.5 text-left shadow-[0_14px_30px_rgba(11,31,58,.25)]">
              <span aria-hidden className="absolute -top-[7px] right-[12%] h-0 w-0 border-x-[8px] border-b-[8px] border-x-transparent border-b-[#FFFFFF]" />
              <p className="px-2.5 pb-1.5 pt-1 text-[14px] font-black text-[#0B1F3A]">💬 New messages</p>
              <div className="max-h-[300px] overflow-y-auto" data-notranslate>
                {unreadList.map((u) => {
                  const f = friends.find((x) => x.name.toLowerCase() === u.from.toLowerCase());
                  return (
                    <Link
                      key={u.from}
                      href={chatHref(u.from)}
                      onClick={() => setSendersOpen(false)}
                      className="flex items-center gap-2.5 rounded-2xl px-2 py-2 active:bg-[#F1F6FD]"
                    >
                      <Avatar name={u.from} photo={f?.photo || ""} size={40} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[14px] font-extrabold text-[#0B1F3A]">{u.from}</span>
                        <span className="block truncate text-[12px] text-[#5B6B8C]">{u.last ? withEmotes(u.last, 12) : "New message"}</span>
                      </span>
                      <span className="shrink-0 rounded-full bg-[#EF4444] px-2 py-0.5 text-[11.5px] font-extrabold text-white">{u.count > 99 ? "99+" : u.count}</span>
                    </Link>
                  );
                })}
              </div>
              <Link href="/messages" onClick={() => setSendersOpen(false)} className="block py-2.5 text-center text-[13px] font-extrabold text-[#2563EB]">
                See all chats ›
              </Link>
            </div>
          </>
        )}
      </div>

      {/* 💬 2026-12-01 (miglife picked A, same as the app): who sent me new private
          messages, right under the chips — photo · ID · how many; tap = that chat. */}
      {unreadList.length > 0 && (
        <div className="mx-2.5 mb-2 flex items-center gap-2 overflow-x-auto whitespace-nowrap pb-0.5 [scrollbar-width:none]" data-notranslate>
          <span className="shrink-0 text-[12px] font-extrabold text-[#0B6E5C]">💬 New:</span>
          {unreadList.map((u) => {
            const f = friends.find((x) => x.name.toLowerCase() === u.from.toLowerCase());
            return (
              <Link
                key={u.from}
                href={chatHref(u.from)}
                data-cell6d=""
                className="flex shrink-0 items-center gap-1.5 rounded-[20px] border border-[#0B6E5C59] bg-white py-[3px] pl-[3px] pr-2.5 active:scale-[0.97]"
              >
                <Avatar name={u.from} photo={f?.photo || ""} size={24} />
                <span className="text-[12.5px] font-extrabold text-[#0B1F3A]">{u.from}</span>
                <span className="rounded-full bg-[#EF4444] px-1.5 py-px text-[10px] font-extrabold text-white">{u.count > 99 ? "99+" : u.count}</span>
              </Link>
            );
          })}
        </div>
      )}

      {/* (Email / Alerts now sit in their own stats card above; the Rooms / Games
          buttons were removed — the tabs above already open them.) */}

    </div>
  );
}


// ⭕ Lobby round stat button (miglife picked C, 2026-12-09)
function RoundStat({ href, glyph, unread, label, ring, ink }: { href: string; glyph: "mail" | "bell" | "users"; unread: number; label: string; ring: string; ink: string }) {
  const sw = { fill: "none", stroke: ink, strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <Link href={href} className="flex flex-col items-center px-1.5">
      <span className="lobby-round-stat relative flex h-[52px] w-[52px] items-center justify-center rounded-full shadow-[0_2px_8px_-3px_rgba(200,112,48,.35)]" style={{ border: `2px solid ${ring}` }}>
        <svg viewBox="0 0 24 24" width={24} height={24} aria-hidden>
          {glyph === "mail" && (<><rect x="3" y="5" width="18" height="14" rx="3" {...sw} /><path d="M4 7l8 6 8-6" {...sw} /></>)}
          {glyph === "bell" && (<><path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z" {...sw} /><path d="M10 20a2 2 0 0 0 4 0" {...sw} /></>)}
          {glyph === "users" && (<><circle cx="9" cy="8" r="3.2" {...sw} /><path d="M3 19c.8-3.4 3.2-5 6-5s5.2 1.6 6 5" {...sw} /><circle cx="17" cy="9" r="2.5" {...sw} /><path d="M16 14c2.6 0 4.4 1.4 5 4" {...sw} /></>)}
        </svg>
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 rounded-full border-2 border-white bg-[#E53935] px-[5px] text-[10px] font-black leading-[15px] text-white">{unread > 99 ? "99+" : unread}</span>
        )}
      </span>
      <span className="lobby-round-label mt-1 whitespace-nowrap text-[12px] font-extrabold">{label}</span>
    </Link>
  );
}

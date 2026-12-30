"use client";

// 🎨 "My name colours" — on your own profile only: every colour your name has
// now, and when each one ends. Same as the app (MyNameColours.kt).

import { useEffect, useState } from "react";
import { doc, onSnapshot, type DocumentData } from "../../lib/cloud";
import { db } from "../../lib/firebase";
import { FEST_ALWAYS } from "../../lib/festivalRainbow";
import { isMainFounderName } from "../../lib/founder";
import { useSpecialColors } from "../../lib/specialColor";
import { builtInRoleColor, colorOverrides, shopHex, useColorOverrides } from "../../lib/senderColors";
import { activeSupporterTeam } from "../../lib/supporterTeams";

const DAY = 86_400_000;
const NOT_IN_USE = 99;
const RAINBOW = ["#FF4D7D", "#FF9A3D", "#E0B000", "#22C98A", "#3D7BFF"];
const SHOP_NAMES: Record<string, string> = {
  king: "Emperor", queen: "Angel", mafia: "Don", vip: "Star",
  diamond: "Platinum", premium: "Royal", supporter: "Patron", streamer: "Icon",
};
const ROLE_TITLES: Record<string, string> = {
  admin: "Admin colour", administrator: "Admin colour", superadmin: "Admin colour", staff: "Staff colour",
  mentor: "Mentor colour", merchant: "Merchant colour", country_representative: "Country Representative colour",
  countryrep: "Country Representative colour", country_rep: "Country Representative colour",
  elite: "Honor Member colour", elite_user: "Honor Member colour", nex: "NEX colour",
};

type Row = { icon: string; title: string; colors: string[]; until: number; rank: number; note?: string };

const millis = (v: unknown): number => {
  const t = v as { toMillis?: () => number } | null | undefined;
  return typeof t?.toMillis === "function" ? t.toMillis() : Number(v || 0) || 0;
};

export function MyNameColours({ uid, username }: { uid: string; username: string }) {
  const [me, setMe] = useState<DocumentData | null>(null);
  const special = useSpecialColors();
  useColorOverrides();
  useEffect(() => onSnapshot(doc(db, "users", uid), (s) => setMe(s.data() || null), () => {}), [uid]);
  if (!me) return null;

  const now = Date.now();
  const key = username.trim().toLowerCase();
  const founder = isMainFounderName(key);
  const rows: Row[] = [];

  const winner = special.winners().get(key) || 0;
  const picked = special.winnerColors();
  if (winner > now && !founder) rows.push({ icon: "🎄", title: "Contest Winner", colors: picked.length ? picked : ["#E22636", "#E09608", "#129E52"], until: winner, rank: 1 });
  const festival = special.festivalUntil(key);
  if (festival > now && !founder) rows.push({ icon: "💎", title: "Luxury Festival rainbow", colors: RAINBOW, until: festival >= FEST_ALWAYS ? 0 : festival, rank: 0 });
  if (special.inRainbowList(key)) rows.push({ icon: "✨", title: "miGlife rainbow", colors: RAINBOW, until: 0, rank: 2 });
  const vip = special.vipUntil(key);
  if (vip > now && !founder) rows.push({ icon: "🌈", title: "VIP rainbow name", colors: RAINBOW, until: vip, rank: 3 });
  if (special.birthday(key)) rows.push({ icon: "🎂", title: "Birthday colour", colors: RAINBOW, until: 0, rank: 4, note: "Today only" });

  const lucky = millis(me.luckyUntil);
  if (lucky > now) {
    const female = ["female", "f", "woman", "girl", "মহিলা", "নারী"].includes(String(me.gender || "").trim().toLowerCase());
    // longer than the usual 3 hours = the kind that lasts until the next Lucky User
    rows.push({ icon: "🍀", title: `Lucky User ${female ? "pink" : "orange"}`, colors: [female ? "#FF4FA3" : "#FB8C00"], until: lucky, rank: 5, note: lucky - now > 3 * 3_600_000 ? "Until the next Lucky User" : undefined });
  }

  const owned = (me.ownedColors || {}) as Record<string, { active?: boolean; expiresAt?: number }>;
  for (const [id, entry] of Object.entries(owned)) {
    const until = millis(entry?.expiresAt);
    const color = shopHex(id);
    if (!SHOP_NAMES[id] || !color || until <= now) continue;
    rows.push({ icon: "👑", title: `Style Studio · ${SHOP_NAMES[id]}`, colors: [color], until, rank: id === me.activeColorId && entry.active === true ? 6 : NOT_IN_USE });
  }

  let role = String(me.membershipRole || me.memberType || me.role || "user").trim().toLowerCase().replace(/[- ]/g, "_");
  if (me.nex === true && ["", "user", "normal", "normal_user", "regular", "regular_user", "elite", "elite_user"].includes(role)) role = "nex";
  if (!founder && ROLE_TITLES[role]) {
    const own = colorOverrides.role[role.startsWith("elite") ? "elite_user" : role.includes("admin") ? "admin" : role];
    const until = role === "mentor" ? millis(me.mentorUntil) : role.startsWith("elite") ? millis(me.eliteUntil) : 0;
    rows.push({ icon: "🎖", title: ROLE_TITLES[role], colors: [own || builtInRoleColor(role)], until, rank: 7 });
  }

  // ⚽ the supporter team is a badge beside the name, not a name colour
  const team = activeSupporterTeam(me.supporterTeam, me.supporterUntil);
  if (team) rows.push({ icon: "⚽", title: `Supporter badge · ${team.short}`, colors: [team.text], until: millis(me.supporterUntil), rank: NOT_IN_USE });

  if (!rows.length) return null;
  rows.sort((a, b) => a.rank - b.rank);

  return (
    <div className="mt-3.5 rounded-[20px] border border-[var(--nt-line)] bg-[var(--nt-surface)] px-3 pb-1 pt-3.5 text-left">
      <div className="flex items-center justify-between gap-2 pb-2">
        <span className="text-[16px] font-extrabold">🎨 My name colours</span>
        <span className="text-[12px] font-semibold text-[var(--nt-muted)]">🔒 Only you</span>
      </div>
      {rows.map((r, i) => {
        const left = r.until - now;
        const dated = r.until > 0 && !r.note;
        const hours = left < DAY;
        const days = Math.ceil(left / DAY);
        const tone = days <= 7 ? "#FF5470" : days <= 14 ? "#F5A524" : "#22C98A";
        const date = new Date(r.until);
        const ends =
          r.note ||
          (r.until <= 0
            ? "No end date"
            : hours
              ? `Ends ${date.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true })}`
              : `Ends ${date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`);
        return (
          <div key={r.title} className="flex items-center gap-2.5 border-t border-[var(--nt-line)] py-[11px]">
            <span className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-xl bg-[var(--nt-line)] text-[19px]">{r.icon}</span>
            <div className="min-w-0 flex-1">
              <div className="text-[13.5px] font-bold">{r.title}</div>
              {i === 0 && r.rank !== NOT_IN_USE && (
                <span className="mt-[3px] inline-block rounded-[10px] bg-[#3D7BFF] px-[7px] py-px text-[10px] font-extrabold text-white">Showing now</span>
              )}
              <div className="mt-0.5 text-[12px] font-medium text-[var(--nt-muted)]">
                <b data-notranslate data-nodark="" className="text-[13px] font-extrabold">
                  {Array.from(username).map((c, k) => (
                    <span key={k} style={{ color: r.colors[k % r.colors.length] }}>{c}</span>
                  ))}
                </b>{" "}
                · {ends}
              </div>
              {dated && (
                <div className="mt-1.5 h-[5px] overflow-hidden rounded bg-[var(--nt-line)]">
                  <div className="h-full" style={{ width: `${Math.min(100, Math.max(3, (left / (30 * DAY)) * 100))}%`, background: tone }} />
                </div>
              )}
            </div>
            {dated && (
              <div className="w-14 shrink-0 text-right" style={{ color: tone }}>
                <b className="block text-[19px] font-extrabold leading-none">{hours ? Math.max(1, Math.floor(left / 3_600_000)) : days}</b>
                <span className="text-[10px] font-semibold">{hours ? "hours left" : days === 1 ? "day left" : "days left"}</span>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

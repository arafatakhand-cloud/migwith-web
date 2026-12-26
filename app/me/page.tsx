"use client";

// 🌙 Me (the app's NightMePage): my card, my coins, and everything from the side menu.
import { useEffect, useState } from "react";
import Link from "next/link";
import { doc, onSnapshot, serverTimestamp, updateDoc } from "firebase/firestore";
import { db } from "../../lib/firebase";
import { useFounderPerms } from "../../lib/founder";
import { returnToMiglife, useSwitchedSession } from "../../lib/switchAccount";
import { levelProgress, totalXpForLevel } from "../../lib/level";
import { brandMiglife } from "../../lib/brand";
import { useSession } from "../_components/AppSession";
import { PageShell } from "../_components/PageShell";
import { openPresencePopup } from "../_components/PresencePopup";
import { openDailySpin } from "../_components/DailySpinPopup";
import { StatusEditor } from "../_components/StatusEditor";
import { InstallMenuButton } from "../_components/InstallHint";
import { FACEBOOK_GROUP_URL, logoutNow } from "../_components/SideMenu";
import { NightAvatar, NightCount, NightIcon, NightRound } from "../_components/night/parts";
import type { NightIconName } from "../../lib/nightIcons";

type Me = { level: number; xp: number; coins: number; photo: string; presence: string; status: string };
type Row = { label: string; icon: NightIconName; tint: string; href?: string; onClick?: () => void; badge?: number; danger?: boolean };

const short = (n: number) => (n >= 1_000_000 ? `${(Math.floor(n / 10_000) / 100).toFixed(2)}M` : n >= 1000 ? `${(n / 1000).toFixed(1)}K` : String(n));
const PRESENCE: Record<string, [string, string]> = {
  ONLINE: ["Online", "#22C98A"],
  BUSY: ["Busy", "#FF5470"],
  AWAY: ["Away", "#FFC83D"],
};

export default function MePage() {
  const { user, username, badges } = useSession();
  const uid = user?.uid;
  const founder = useFounderPerms();
  const switched = useSwitchedSession();
  const [me, setMe] = useState<Me | null>(null);
  const [askLogout, setAskLogout] = useState(false);
  const [draft, setDraft] = useState<string | null>(null); // the status editor, while open
  const saveStatus = async () => {
    if (!uid || draft === null) return;
    await updateDoc(doc(db, "users", uid), { statusMessage: draft.trim().slice(0, 300), statusUpdatedAt: serverTimestamp() }).catch(() => {});
    setDraft(null);
  };

  useEffect(() => {
    if (!uid) return;
    return onSnapshot(doc(db, "users", uid), (snap) => {
      const d = snap.data() || {};
      setMe({
        level: Math.max(1, Number(d.level || 1)),
        xp: Number(d.xp || 0),
        coins: Number(d.balance || 0),
        photo: String(d.photoUrl || d.profilePic || d.avatarUrl || d.imageUrl || "").trim(),
        presence: String(d.presenceStatus || "ONLINE").toUpperCase(),
        status: String(d.statusMessage || "").trim(),
      });
    });
  }, [uid]);

  const [presenceLabel, presenceColor] = PRESENCE[me?.presence || "ONLINE"] || ["You look offline", "#8A84AE"];
  const level = me?.level ?? 1;
  const from = totalXpForLevel(level);
  const need = totalXpForLevel(level + 1) - from;
  const into = Math.max(0, (me?.xp ?? 0) - from);
  const frac = me ? levelProgress(me.xp, level) : 0;

  const groups: Row[][] = [
    [
      { label: "Emails", icon: "mail", tint: "#3D7BFF", href: "/mail", badge: badges.emails },
      { label: "Level", icon: "zap", tint: "#8B5CFF", href: "/level" },
      { label: "Leader Board", icon: "trophy", tint: "#F5B300", href: "/leaderboard" },
      { label: "Announcements", icon: "announce", tint: "#3B82F6", href: "/announcements" },
      { label: "Daily Spin", icon: "refresh", tint: "#FF7A1A", onClick: () => openDailySpin() },
    ],
    [
      { label: "Discover", icon: "compass", tint: "#EC4899", href: "/explore" },
      { label: "Community", icon: "community", tint: "#8B5CFF", href: "/members" },
      { label: "miGlife Partner", icon: "store", tint: "#10B981", href: "/merchant" },
      { label: "Play Zone", icon: "games", tint: "#22C98A", href: "/games" },
    ],
    [
      ...(founder.isAnyFounder && !switched ? [{ label: "miGlife secret", icon: "key" as const, tint: "#6366F1", href: "/secret" }] : []),
      { label: "Settings", icon: "settings", tint: "#8A84AE", href: "/settings" },
      ...(founder.isMigwith || switched ? [{ label: "Switch Account", icon: "swap" as const, tint: "#0EA5E9", href: "/switch-account" }] : []),
      ...(switched ? [{ label: "Return to founder", icon: "ret" as const, tint: "#0EA5E9", onClick: () => void returnToMiglife() }] : []),
      { label: "Facebook group", icon: "users", tint: "#1877F2", href: FACEBOOK_GROUP_URL },
    ],
    [{ label: "Log out", icon: "logout", tint: "#FF5470", onClick: () => setAskLogout(true), danger: true }],
  ];

  return (
    <PageShell light hideTopBar>
      <div data-night="" className="nt mx-auto max-w-[520px] px-[18px] pb-6">
        <div className="flex items-center gap-2.5 pb-3.5 pt-3">
          <h1 className="nt-display flex-1 text-[30px] font-extrabold leading-tight">Me</h1>
          <NightRound icon="bell" label="Alerts" href="/alerts" badge={badges.alerts} />
          <NightRound icon="settings" label="Settings" href="/settings" />
        </div>

        {/* my card */}
        <div className="rounded-[28px] border border-[var(--nt-line)] bg-[var(--nt-surface)] p-[18px]">
          <div className="flex items-center gap-[15px]">
            <Link href="/profile/me" className="relative shrink-0">
              <NightAvatar name={username || "?"} size={66} photo={me?.photo} />
              <span className="absolute bottom-0 right-0 h-[18px] w-[18px] rounded-full border-[3px] border-[var(--nt-surface)]" style={{ background: presenceColor }} />
            </Link>
            <div className="min-w-0 flex-1">
              <Link href="/profile/me" data-notranslate className="nt-display block truncate text-[22px] font-bold leading-tight">{username}</Link>
              <button type="button" onClick={openPresencePopup} className="mt-[5px] inline-flex items-center gap-[7px] rounded-full bg-[var(--nt-raise)] px-[11px] py-1 text-[13px] font-medium text-[var(--nt-soft)]">
                <span className="h-2 w-2 rounded-full" style={{ background: presenceColor }} />
                {presenceLabel}
              </button>
            </div>
            <Link href="/profile/me" aria-label="My profile" className="text-[var(--nt-muted)]">
              <NightIcon name="chevron" size={20} />
            </Link>
          </div>
          {/* 💬 my status line (friends see it in their list) */}
          <button type="button" onClick={() => setDraft(me?.status || "")} className="mt-3 flex w-full items-center gap-2 rounded-2xl bg-[var(--nt-raise)] px-3.5 py-2.5 text-left">
            <NightIcon name="smilePlus" size={17} className="text-[var(--nt-muted)]" />
            <span data-notranslate className={`min-w-0 flex-1 truncate text-[14.5px] ${me?.status ? "font-medium" : "text-[var(--nt-muted)]"}`}>{me?.status || "What are you thinking?"}</span>
          </button>
          <Link href="/level" className="mt-4 block">
            <span className="flex justify-between text-[13px] font-medium">
              <b className="text-[14px] font-semibold">Level {level}</b>
              <span className="text-[var(--nt-muted)]">{me ? `${short(into)} / ${short(need)} XP` : "…"}</span>
            </span>
            <span className="mt-[7px] block h-[7px] overflow-hidden rounded-full bg-[var(--nt-raise)]">
              <span data-nodark="" className="block h-full rounded-full bg-gradient-to-r from-[#3D7BFF] to-[#8B5CFF]" style={{ width: `${Math.max(2, frac * 100)}%` }} />
            </span>
          </Link>
        </div>

        {/* my coins */}
        <Link href="/wallet" data-nodark="" className="mt-3 flex items-center gap-[13px] rounded-3xl bg-gradient-to-br from-[#3D7BFF] to-[#8B5CFF] px-[18px] py-[15px] text-white">
          <span className="nt-display flex h-9 w-9 items-center justify-center rounded-full border-2 border-[#B87A0C] bg-gradient-to-br from-[#FFE08A] to-[#FFB92E] text-[18px] font-bold text-[#8A5600]">m</span>
          <span className="min-w-0 flex-1">
            <span className="block text-[13px] font-medium text-white/85">Wallet</span>
            <span className="nt-display block truncate text-[22px] font-extrabold leading-tight">{me ? `${me.coins.toLocaleString("en-US")} coins` : "…"}</span>
          </span>
          <NightIcon name="chevron" size={20} />
        </Link>

        {groups.map((rows, g) => (
          <div key={g} className="mt-3 rounded-3xl border border-[var(--nt-line)] bg-[var(--nt-surface)] py-1">
            {rows.map((r, i) => {
              const inside = (
                <>
                  <span className="flex h-[38px] w-[38px] items-center justify-center rounded-xl" style={{ background: `${r.tint}30`, color: r.tint }}>
                    <NightIcon name={r.icon} size={20} />
                  </span>
                  <span className={`min-w-0 flex-1 truncate text-left text-[16px] font-medium ${r.danger ? "text-[var(--nt-error)]" : ""}`}>{brandMiglife(r.label)}</span>
                  <NightCount n={r.badge || 0} />
                  {!r.danger && <NightIcon name="chevron" size={18} className="text-[var(--nt-muted)]" />}
                </>
              );
              const cls = "flex h-14 w-full items-center gap-[13px] pl-[15px] pr-4";
              return (
                <div key={r.label}>
                  {i > 0 && <div className="ml-[66px] mr-4 h-px bg-[var(--nt-line)]" />}
                  {!r.href ? (
                    <button type="button" onClick={r.onClick} className={cls}>{inside}</button>
                  ) : r.href.startsWith("http") ? (
                    <a href={r.href} target="_blank" rel="noreferrer" className={cls}>{inside}</a>
                  ) : (
                    <Link href={r.href} className={cls}>{inside}</Link>
                  )}
                </div>
              );
            })}
          </div>
        ))}
        <div className="mt-3">
          <InstallMenuButton />
        </div>
        <p className="mt-4 text-center text-[12.5px] text-[var(--nt-muted)]">miGlife Web</p>
      </div>

      {draft !== null && <StatusEditor value={draft} onChange={setDraft} onCancel={() => setDraft(null)} onSave={saveStatus} />}

      {askLogout && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 p-6" onClick={() => setAskLogout(false)}>
          <div className="nt w-full max-w-xs rounded-3xl border border-[var(--nt-line)] bg-[var(--nt-surface)] p-5" onClick={(e) => e.stopPropagation()}>
            <p className="nt-display text-[21px] font-bold">Log out?</p>
            <p className="mt-2 text-[15px] text-[var(--nt-soft)]">You leave every open room. You can log in again any time.</p>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => (setAskLogout(false), void logoutNow(uid))} className="h-[42px] rounded-full border border-[var(--nt-line)] bg-[var(--nt-raise)] px-5 text-[15px] font-semibold">Log out</button>
              <button type="button" data-nodark="" onClick={() => setAskLogout(false)} className="h-[42px] rounded-full bg-gradient-to-r from-[#3D7BFF] to-[#8B5CFF] px-6 text-[15px] font-semibold text-white">Stay</button>
            </div>
          </div>
        </div>
      )}
    </PageShell>
  );
}

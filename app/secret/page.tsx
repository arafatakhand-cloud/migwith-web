"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { collection, doc, getDocs, onSnapshot, serverTimestamp, setDoc } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { db, functions } from "../../lib/firebase";
import { useFounderPerms } from "../../lib/founder";
import { countryWithFlag } from "../../lib/countries";
import { CountryPickerDialog } from "../_components/CountryPicker";
import { OFFICIAL_COUNTRY_ROOMS } from "../../lib/rooms";
import { winFxKey, type WinFxField } from "../../lib/cricketWinFx";
import { useCurrentUser } from "../../lib/useCurrentUser";
import { FounderShell, input } from "./_Shell";
import {
  AppDownloadLinkCard,
  FounderSpecialColorCard,
  LevelControlCard,
  LevelCurveCard,
  SecurityQuestionResetCard,
  PrivateEmailsCard,
  TransferLimitsCard,
} from "./_MainFounderCards";
import { LuxuryBetTabs } from "./_LuxuryBetTools";
import { AccountDeleteCard } from "./_AccountDeleteCard";
import { WatchdogSpeedCard } from "./_WatchdogSpeedCard";
import { DailyGameRewardsCard } from "./_DailyGameRewardsCard";
import { FounderAchievementsCard } from "../_components/Achievements";
import { passwordProblem } from "../../lib/password";

// "miglife secret", the app's BlogPage: the founder tools, the "other users
// ID creation" switch and FOUNDER CREATE ID.

const setIdCreationStatusFn = httpsCallable<{ enabled: boolean }, unknown>(functions, "setIdCreationStatus");
const manageFounder = httpsCallable<{ action: string; enabled: boolean }, unknown>(functions, "manageFounder");
// The switch is written straight to app_settings/id_creation, which the
// Firestore rules allow for the founder only (the app does the same when the
// function isn't there). If that write is refused, setIdCreationStatus and
// then manageFounder are tried; the first error is the one shown.
async function setIdCreationStatus(args: { enabled: boolean }) {
  try {
    await setDoc(
      doc(db, "app_settings", "id_creation"),
      { otherUserCreationEnabled: args.enabled, updatedAt: serverTimestamp() },
      { merge: true }
    );
    return;
  } catch (first: any) {
    try {
      return await setIdCreationStatusFn(args);
    } catch {
      try {
        return await manageFounder({ action: "setIdCreation", enabled: args.enabled });
      } catch {
        throw first;
      }
    }
  }
}
const setDailyIdLimitFn = httpsCallable<{ dailyIdLimit: number }, unknown>(functions, "setIdCreationStatus");

// 📵 How many new IDs a day one phone / network may create (default 3).
function DailyIdLimitCard() {
  const [limit, setLimit] = useState<number | null>(null);
  const [draft, setDraft] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(
    () =>
      onSnapshot(
        doc(db, "app_settings", "id_creation"),
        (s) => {
          const n = Number(s.get("dailyIdLimit"));
          const v = Number.isInteger(n) && n > 0 ? n : 3;
          setLimit(v);
          setDraft((d) => (d === "" ? String(v) : d));
        },
        () => setLimit(3)
      ),
    []
  );
  const n = Number(draft);
  const valid = Number.isInteger(n) && n >= 1 && n <= 50;
  const save = async (v: number) => {
    if (busy) return;
    setBusy(true);
    setMsg("");
    try {
      try {
        await setDailyIdLimitFn({ dailyIdLimit: v });
      } catch (first) {
        // an older server without dailyIdLimit: the founder may write the setting directly
        await setDoc(doc(db, "app_settings", "id_creation"), { dailyIdLimit: v, updatedAt: serverTimestamp() }, { merge: true }).catch(() => {
          throw first;
        });
      }
      setDraft(String(v));
      setMsg(`✅ Saved — now ${v} new ID${v > 1 ? "s" : ""} a day from the same phone or network.`);
    } catch (e: any) {
      setMsg(e?.message || "Could not save.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="mt-4 border-t border-[#F1E3BF] pt-3">
      <p className="text-[15px] font-bold">📵 New IDs a day (same phone / network)</p>
      <p className="mt-1 text-xs text-gray-500">
        Now: <b>{limit ?? "…"}</b> a day from the same IP, phone or browser (Bangladesh day, resets at 12 midnight). Your own Create ID is not counted.
      </p>
      <div className="mt-2 flex items-center gap-2">
        <button type="button" disabled={busy || !valid || n <= 1} onClick={() => setDraft(String(Math.max(1, n - 1)))} className="h-10 w-10 rounded-full bg-[#F4EBD3] text-xl font-black text-[#7A5A00] disabled:opacity-40">−</button>
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value.replace(/\D/g, "").slice(0, 2))}
          inputMode="numeric"
          className="h-10 w-16 rounded-xl border border-[#E0C27A] text-center text-lg font-extrabold outline-none"
        />
        <button type="button" disabled={busy || !valid || n >= 50} onClick={() => setDraft(String(Math.min(50, n + 1)))} className="h-10 w-10 rounded-full bg-[#F4EBD3] text-xl font-black text-[#7A5A00] disabled:opacity-40">+</button>
        <button
          type="button"
          disabled={busy || !valid || n === limit}
          onClick={() => save(n)}
          className="ml-auto rounded-full bg-[#E0A82E] px-5 py-2.5 font-extrabold text-black disabled:opacity-40"
        >
          {busy ? "Saving…" : "Save"}
        </button>
      </div>
      {!valid && draft !== "" && <p className="mt-1 text-xs font-bold text-[#B3261E]">Choose 1 to 50.</p>}
      {msg && <p className="mt-2 text-xs font-bold text-[#7A5A00]">{msg}</p>}
    </div>
  );
}

const setWelcomeBonusFn = httpsCallable<{ welcomeBonus: number }, unknown>(functions, "setIdCreationStatus");
const BONUS_MAX = 1_000_000;
const BONUS_CHOICES = [0, 100, 200, 500, 1000, 5000];

// 🎉 How many coins every NEW ID gets (app_settings/id_creation.welcomeBonus, default 200) — same as the app.
function WelcomeBonusCard() {
  const [bonus, setBonus] = useState<number | null>(null);
  const [draft, setDraft] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(
    () =>
      onSnapshot(
        doc(db, "app_settings", "id_creation"),
        (s) => {
          const n = Number(s.get("welcomeBonus"));
          const v = Number.isInteger(n) && n >= 0 && n <= BONUS_MAX ? n : 200;
          setBonus(v);
          setDraft((d) => (d === "" ? String(v) : d));
        },
        () => setMsg("Could not load the current amount.")
      ),
    []
  );
  const n = Number(draft);
  const valid = draft !== "" && Number.isInteger(n) && n >= 0 && n <= BONUS_MAX;
  const fmt = (v: number) => v.toLocaleString("en-US");
  const save = async (v: number) => {
    if (busy) return;
    setBusy(true);
    setMsg("");
    try {
      await setWelcomeBonusFn({ welcomeBonus: v });
      setDraft(String(v));
      setMsg(v === 0 ? "✅ Saved — new IDs get no welcome coins." : `✅ Saved — every new ID now gets ${fmt(v)} coins.`);
    } catch (e: any) {
      setMsg(e?.message || "Could not save.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="mt-4 border-t border-[#F1E3BF] pt-3">
      <p className="text-[15px] font-bold">🎉 Welcome bonus for new IDs</p>
      <p className="mt-1 text-xs text-gray-500">
        Now: <b>{bonus === null ? "…" : `${fmt(bonus)} coins`}</b> for every new registration. 0 = no welcome coins. IDs already made keep what they got.
      </p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {BONUS_CHOICES.map((q) => (
          <button
            key={q}
            type="button"
            disabled={busy}
            onClick={() => setDraft(String(q))}
            className={`rounded-[10px] px-2.5 py-1.5 text-[12.5px] font-extrabold text-[#7A5A00] ${draft !== "" && n === q ? "bg-[#E0A82E]" : "bg-[#F4EBD3]"}`}
          >
            {q >= 1000 ? `${q / 1000}K` : q}
          </button>
        ))}
      </div>
      <div className="mt-2 flex items-center gap-2">
        <div className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-xl border border-[#E0C27A] px-3">
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value.replace(/\D/g, "").slice(0, 7))}
            inputMode="numeric"
            aria-label="Welcome bonus coins"
            className="w-full min-w-0 bg-transparent text-lg font-extrabold outline-none"
          />
          <span className="text-xs text-gray-500">coins</span>
        </div>
        <button
          type="button"
          disabled={busy || !valid || n === bonus}
          onClick={() => save(n)}
          className="rounded-full bg-[#E0A82E] px-5 py-2.5 font-extrabold text-black disabled:opacity-40"
        >
          {busy ? "Saving…" : "Save"}
        </button>
      </div>
      {!valid && draft !== "" && <p className="mt-1 text-xs font-bold text-[#B3261E]">Choose 0 to 1,000,000.</p>}
      {msg && <p className="mt-2 text-xs font-bold text-[#7A5A00]">{msg}</p>}
    </div>
  );
}

const setAutoOpenFn = httpsCallable<{ openAt: number }, unknown>(functions, "setIdCreationStatus");
const BD_OFFSET = 6 * 3_600_000; // Bangladesh = UTC+6
// "2026-11-13T20:00" (Bangladesh time) ⇄ ms
const bdInputToMs = (v: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(v);
  return m ? Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) - BD_OFFSET : NaN;
};
const msToBdInput = (ms: number) => new Date(ms + BD_OFFSET).toISOString().slice(0, 16);
const bdLabel = (ms: number) =>
  new Date(ms).toLocaleString("en-GB", { timeZone: "Asia/Dhaka", weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true });

// ⏰ "Other Users ID Creation" turns ON by itself at the time picked here
// (Bangladesh time; the server's idCreationAutoOpen checks every minute).
function AutoOpenCard({ on }: { on: boolean }) {
  const [at, setAt] = useState(0);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  useEffect(
    () =>
      onSnapshot(
        doc(db, "app_settings", "id_creation"),
        (s) => setAt(Number(s.get("autoOpenAt") || 0)),
        () => {}
      ),
    []
  );
  // the next 8 PM (Bangladesh)
  const next8pm = () => {
    const nowBd = new Date(Date.now() + BD_OFFSET);
    let t = Date.UTC(nowBd.getUTCFullYear(), nowBd.getUTCMonth(), nowBd.getUTCDate(), 20, 0) - BD_OFFSET;
    if (t <= Date.now()) t += 86_400_000;
    return t;
  };
  const save = async (ms: number) => {
    if (busy) return;
    setBusy(true);
    setMsg("");
    try {
      await setAutoOpenFn({ openAt: ms });
      setMsg(ms ? `⏰ ID creation will open by itself on ${bdLabel(ms)} (Bangladesh time).` : "Auto ON cancelled.");
      setDraft("");
    } catch (e: any) {
      setMsg(e?.message || "Could not save.");
    } finally {
      setBusy(false);
    }
  };
  const draftMs = bdInputToMs(draft);
  return (
    <div className="mt-4 border-t border-[#F1E3BF] pt-3">
      <p className="text-[15px] font-bold">⏰ Turn ON automatically</p>
      {at > 0 ? (
        <div className="mt-2 rounded-xl bg-[#FFF6DD] px-3 py-2.5 text-sm">
          <b>Opens by itself:</b> {bdLabel(at)} <span className="text-xs text-gray-500">(Bangladesh time)</span>
          <button type="button" disabled={busy} onClick={() => save(0)} className="ml-2 text-xs font-bold text-[#B3261E] underline">
            Cancel
          </button>
        </div>
      ) : (
        <p className="mt-1 text-xs text-gray-500">
          {on ? "It is ON now." : "Pick a time (Bangladesh time) and normal users can create IDs from then on — no need to switch it by hand."}
        </p>
      )}
      {!on && (
        <div className="mt-2 space-y-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => save(next8pm())}
            className="w-full rounded-full border border-[#E0A82E] bg-[#FFF6DD] py-2 text-sm font-extrabold text-[#7A5A00] disabled:opacity-40"
          >
            🕗 Next 8:00 PM ({bdLabel(next8pm())})
          </button>
          <div className="flex items-center gap-2">
            <input
              type="datetime-local"
              value={draft}
              min={msToBdInput(Date.now())}
              onChange={(e) => setDraft(e.target.value)}
              className="h-10 min-w-0 flex-1 rounded-xl border border-[#E0C27A] px-2 text-sm outline-none"
            />
            <button
              type="button"
              disabled={busy || !Number.isFinite(draftMs) || draftMs < Date.now()}
              onClick={() => save(draftMs)}
              className="rounded-full bg-[#E0A82E] px-4 py-2.5 text-sm font-extrabold text-black disabled:opacity-40"
            >
              Set
            </button>
          </div>
        </div>
      )}
      {msg && <p className="mt-2 text-xs font-bold text-[#7A5A00]">{msg}</p>}
    </div>
  );
}

const ceoCreateUserId = httpsCallable<Record<string, string>, { username?: string }>(functions, "ceoCreateUserId");
const ceoQuickCreateId = httpsCallable<{ migId: string }, { username?: string }>(functions, "ceoQuickCreateId");

function Switch({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className={`relative h-7 w-12 shrink-0 rounded-full transition ${on ? "bg-[#2F80ED]" : "bg-[#C9D3E3]"}`}
    >
      <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition ${on ? "left-6" : "left-1"}`} />
    </button>
  );
}

// 🎆 Cricket Win Effect (the app's FounderCricketWinFxCard): the Cricket win
// fireworks play ONLY in the rooms switched ON here. The list lives in
// app_settings/win_fx.cricketRooms; the server writes "CONGRATULATIONS"
// (fireworks) in those rooms and "Congratulations" (no fireworks) elsewhere.
// 🃏 LowCard Win Effect: the same card for LowCard (app_settings/win_fx.lowcardRooms).
function CricketWinFxCard({ field = "cricketRooms", game = "Cricket", icon = "🎆" }: { field?: WinFxField; game?: string; icon?: string }) {
  const { username } = useCurrentUser();
  const [rooms, setRooms] = useState<string[] | null>(null);
  const [allRooms, setAllRooms] = useState<string[]>([]);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ text: string; bad: boolean } | null>(null);
  useEffect(
    () =>
      onSnapshot(
        doc(db, "app_settings", "win_fx"),
        (s) => {
          const list = s.get(field);
          setRooms(Array.isArray(list) ? list.filter((x): x is string => typeof x === "string" && !!x.trim()) : []);
        },
        () => setRooms([])
      ),
    [field]
  );
  useEffect(() => {
    getDocs(collection(db, "rooms"))
      .then((snap) => setAllRooms(snap.docs.map((d) => String(d.get("name") || d.id).trim()).filter(Boolean)))
      .catch(() => {});
  }, []);
  const on = new Set((rooms || []).map(winFxKey));
  const isOn = (r: string) => on.has(winFxKey(r));
  const change = async (room: string, turnOn: boolean) => {
    const name = room.trim();
    if (!name) return;
    setBusy(true);
    setNote(null);
    // Stored like the app: lowercase names, sorted.
    const next = new Set((rooms || []).map(winFxKey));
    if (turnOn) next.add(winFxKey(name));
    else next.delete(winFxKey(name));
    try {
      // merge: the Cricket and LowCard lists live in the same doc
      await setDoc(
        doc(db, "app_settings", "win_fx"),
        {
          [field]: [...next].sort(),
          updatedAt: serverTimestamp(),
          updatedBy: username || "miglife",
        },
        { merge: true }
      );
      setNote({ text: turnOn ? `✅ ON in "${name}"` : `⛔ OFF in "${name}"`, bad: false });
      if (turnOn) setQ("");
    } catch (e: any) {
      setNote({ text: `Failed: ${e?.message || e}`, bad: true });
    } finally {
      setBusy(false);
    }
  };
  const query = q.trim().toLowerCase();
  const seen = new Set<string>();
  const pool = [...OFFICIAL_COUNTRY_ROOMS, ...allRooms, ...(rooms || [])].filter((r) => {
    const k = winFxKey(r);
    if (!k || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  const known = (
    query
      ? pool.filter((r) => r.toLowerCase().includes(query)).sort((a, b) => Number(!a.toLowerCase().startsWith(query)) - Number(!b.toLowerCase().startsWith(query)) || a.localeCompare(b))
      : pool.sort((a, b) => Number(!isOn(a)) - Number(!isOn(b)) || a.toLowerCase().localeCompare(b.toLowerCase()))
  ).slice(0, 60);
  return (
    <div className="space-y-2.5 rounded-[18px] border-[1.5px] border-[#FF6F00] bg-white p-4">
      <p className="text-[17px] font-extrabold">
        {icon} {game} Win Effect
      </p>
      <p className="text-xs text-gray-500">
        When someone wins {game}, the whole room gets fireworks — but ONLY in the rooms switched ON here. Every other room shows no effect.
      </p>
      <div className="flex items-center gap-2">
        <input value={q} onChange={(e) => setQ(e.target.value.slice(0, 60))} placeholder="🔎 Search room" className={`${input} flex-1`} />
        <button
          type="button"
          disabled={busy || !q.trim()}
          onClick={() => change(q, true)}
          className="rounded-full bg-[#FF6F00] px-4 py-2 text-sm font-bold text-white disabled:opacity-40"
        >
          ON
        </button>
      </div>
      {note && <p className={`text-xs font-bold ${note.bad ? "text-[#E5484D]" : "text-[#2E7D32]"}`}>{note.text}</p>}
      <p className="text-xs text-gray-500">{rooms === null ? "Loading…" : `ON in ${on.size} room${on.size === 1 ? "" : "s"}`}</p>
      {query && known.length === 0 && (
        <p className="text-xs text-gray-500">No room found with &quot;{q.trim()}&quot; — tap ON to switch it on by this exact name.</p>
      )}
      <div className="space-y-1">
        {known.map((room) => {
          const lit = isOn(room);
          return (
            <div key={room} className={`flex items-center gap-2 rounded-xl px-2.5 py-1 ${lit ? "bg-[#FF6F00]/15" : ""}`}>
              <span className="text-base">{lit ? "🎆" : "▫"}</span>
              <span className={`min-w-0 flex-1 truncate text-sm ${lit ? "font-bold" : ""}`}>{room}</span>
              <Switch on={lit} onChange={(v) => !busy && change(room, v)} />
            </div>
          );
        })}
      </div>
    </div>
  );
}

// 🎨 each category's colour (A · Grid)
function catColor(title: string): string {
  if (/ids/i.test(title)) return "#3B82F6";
  if (/safety/i.test(title)) return "#EF4444";
  if (/coin/i.test(title)) return "#10B981";
  if (/game/i.test(title)) return "#8B5CF6";
  if (/room/i.test(title)) return "#F59E0B";
  if (/feed/i.test(title)) return "#EC4899";
  return "#64748B";
}

// ⭐ Most used: the tools this founder opens most (kept on this device only).
const USE_KEY = "mig_secret_use";
function readUse(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(USE_KEY) || "{}") || {};
  } catch {
    return {};
  }
}
function countUse(label: string) {
  try {
    const u = readUse();
    u[label] = (u[label] || 0) + 1;
    localStorage.setItem(USE_KEY, JSON.stringify(u));
  } catch {}
}
const DEFAULT_MOST_USED = ["Coin Control", "IP Monitor / IP Ban", "Reports", "Suspend ID", "Email Check"];

// 🎮 Games → one row per game (B). Same list as the app (SecretExtraTools.kt SecretGames).
const SECRET_GAMES = [
  { icon: "🎰", name: "Luxury Bet", bg: "#F3E3FB", tools: ["Bid rules", "Level & schedule", "Payout Check"] },
  { icon: "🃏", name: "LowCard", bg: "#DDF3E4", tools: ["LowCard Win Effect"] },
  { icon: "🏏", name: "Cricket", bg: "#DDE9FB", tools: ["Cricket Win Effect"] },
  { icon: "🏆", name: "Contests & Rewards", bg: "#FFF1C9", tools: ["Game Contest", "Gift Contest", "Daily Game Rewards"] },
  { icon: "🛠", name: "All games", bg: "#ECEEF3", tools: ["Game Refund", "Bot Restart"] },
];

export default function SecretPage() {
  const f = useFounderPerms();
  const [idOn, setIdOn] = useState(false);
  const [status, setStatus] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  // 🧰 Which Founder Tool is open (null = the tools list).
  const [tool, setTool] = useState<string | null>(null);
  const [gameOpen, setGameOpen] = useState<string | null>("Luxury Bet");
  // 🔐 A · Grid: the open category (null = the grid) and the search text
  const [openCat, setOpenCat] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [use, setUse] = useState<Record<string, number>>({});
  useEffect(() => setUse(readUse()), []);

  useEffect(() => {
    if (!f.isAnyFounder) return;
    return onSnapshot(doc(db, "app_settings", "id_creation"), (s) => setIdOn(s.get("otherUserCreationEnabled") === true), () => {});
  }, [f.isAnyFounder]);

  // 🧰 FOUNDER TOOLS — every tool in one tidy, grouped list (like the app).
  // Tools that are separate pages open those pages; the rest open right here
  // (tool) with the back arrow returning to this list.
  type Tool = { icon: string; label: string; hint: string; tint: string; href?: string; key?: string; ok: boolean };
  const groups: [string, Tool[]][] = (
    [
      [
        "👥 IDs & Accounts",
        [
          { icon: "👑", label: "Founders", hint: "Add / remove founders & their tools", tint: "#E0A82E", href: "/secret/founders", ok: f.isMigwith },
          { icon: "⚡", label: "Quick Create ID", hint: "Type only the ID name → Create", tint: "#F59E0B", key: "quick_id", ok: f.can("quick_id") },
          { icon: "👑", label: "Founder Create ID", hint: "Create a MIG ID yourself", tint: "#D4A017", key: "create_id", ok: f.can("create_id") },
          { icon: "🆔", label: "Other Users ID Creation", hint: "Let normal users create IDs (ON/OFF)", tint: "#E53935", key: "id_creation", ok: f.can("id_creation") },
          { icon: "🧪", label: "Review Account", hint: "Google Play's test ID — nothing reaches real people", tint: "#0F766E", href: "/secret/review-account", ok: f.can("review_account") },
          { icon: "✉", label: "Change Email", hint: "Change an ID's email", tint: "#2E86DE", href: "/secret/email", ok: f.can("change_email") },
          { icon: "🔐", label: "Security Question Reset", hint: "Remove an ID's security question", tint: "#6A4BD8", key: "security", ok: f.can("security_reset") },
          { icon: "📧", label: "Email Check", hint: "MIG ID → its email · email → its IDs", tint: "#2F80ED", href: "/secret/email-check", ok: f.can("email_check") },
          { icon: "🔒", label: "Private Emails", hint: "Hide everyone's email & push token (one-time move)", tint: "#37474F", key: "privacy", ok: f.can("privacy") },
          { icon: "⛔", label: "Suspend ID", hint: "Stop an ID from logging in · or bring it back", tint: "#C62828", href: "/secret/suspend", ok: f.isMigwith || f.can("ip_monitor") },
          { icon: "🗑", label: "Delete Account", hint: "For a “Delete my account” email · deleted after 7 days", tint: "#E53935", key: "delete_account", ok: f.can("delete_account") },
          { icon: "✔", label: "Verified", hint: "Give or remove the ✔ tick by MIG ID", tint: "#1D9BF0", href: "/secret/verified", ok: f.can("verified") },
          { icon: "🌈", label: "miGlife Rainbow names", hint: "Give an ID miGlife's moving rainbow name", tint: "#E91E63", href: "/secret/rainbow-names", ok: f.can("vip") },
          { icon: "🎄", label: "Contest Winners", hint: "Winners get a name colour and badge for 30 days", tint: "#D3283A", href: "/secret/contest-winners", ok: f.can("vip") },
          { icon: "🎨", label: "Role & Style colours", hint: "ID colour of each role and Style Studio colour", tint: "#0088A8", href: "/secret/colors", ok: f.isMigwith },
          { icon: "🎁", label: "Voucher", hint: "Coins in each box · winners · how often", tint: "#DB2777", href: "/secret/voucher", ok: f.isMigwith },
          { icon: "🧑‍🏫", label: "Mentor Trail", hint: "Which Mentor got how much trail, by day", tint: "#C2410C", href: "/secret/mentor-trail", ok: f.isMigwith },
        ],
      ],
      [
        "🛡 Safety",
        [
          { icon: "🌐", label: "IP Monitor / IP Ban", hint: "See IPs, ban an IP", tint: "#546E7A", href: "/secret/ip", ok: f.can("ip_monitor") },
          { icon: "🚩", label: "Reports", hint: "What users reported · handle within 24h", tint: "#D93025", href: "/secret/reports", ok: f.can("reports") },
          { icon: "⚠️", label: "Warnings", hint: "Warn a member for a rule breach", tint: "#B45309", href: "/secret/warnings", ok: f.can("warnings") },
          { icon: "🔒", label: "Profile Lock", hint: "Lock country changes (on / off)", tint: "#0B1F3A", href: "/secret/profile-lock", ok: f.can("profile_lock") },
          { icon: "🔒", label: "Public Profiles", hint: "Copy profiles without balance (run once)", tint: "#0B1F3A", href: "/secret/profiles", ok: f.can("public_profiles") },
          { icon: "🔐", label: "Share Permissions", hint: "Who can share pictures / voice / video", tint: "#00897B", href: "/secret/share", ok: f.can("share_permissions") },
          { icon: "⏱", label: "Watchdog Speed", hint: "Game backup timer: 1, 5 or 10 min", tint: "#0E7490", key: "watchdog_speed", ok: f.can("watchdog_speed") },
        ],
      ],
      [
        "💰 Coins & Shop",
        [
          { icon: "💰", label: "Coin Control", hint: "Add or remove coins", tint: "#2E7D32", href: "/secret/coins", ok: f.can("coin_control") },
          { icon: "🧾", label: "Coin History", hint: "Every coin in & out of one ID · gifts, combos, games", tint: "#1565C0", href: "/secret/coin-history", ok: f.can("coin_control") },
          { icon: "🎚", label: "Transfer Limits", hint: "Daily limit per role · Merchant accept", tint: "#00897B", key: "transfer_limits", ok: f.can("transfer_limits") },
          { icon: "🎁", label: "Gift Gallery", hint: "Add / edit / delete gifts", tint: "#E91E63", href: "/gifts", ok: f.can("gift_shop") },
          { icon: "💭", label: "FeelMig", hint: "Add / edit / delete feelings", tint: "#2563EB", href: "/feels", ok: f.can("gift_shop") },
          { icon: "🔊", label: "Manage Sounds", hint: "SoundMig: upload, price, delete", tint: "#059669", href: "/soundmig", ok: f.can("gift_shop") },
          { icon: "👑", label: "VIP Subscription", hint: "Approve payments · ON/OFF · rate", tint: "#AB47BC", key: "vip", ok: f.can("vip") },
          { icon: "🔁", label: "Mentor Renewals", hint: "Mentors' renew requests — renew or decline", tint: "#1E63D6", href: "/secret/mentor-renewals", ok: f.can("mentor_renewals") },
          { icon: "🍀", label: "Lucky User", hint: "Random-time lottery · rooms, prize, fairness", tint: "#14B88F", href: "/secret/lucky", ok: f.can("lucky_user") },
          { icon: "🎉", label: "App Launch & Victory Day Bonus", hint: "One coin bonus per person · app only", tint: "#FF7A59", href: "/secret/launch-bonus", ok: f.isMigwith },
        ],
      ],
      [
        "🎮 Games",
        [
          { icon: "↩", label: "Game Refund", hint: "Give back a game bet (stuck or broken round)", tint: "#10B981", href: "/secret/game-refund", ok: f.can("coin_control") || f.can("game_refund") },
          { icon: "🔄", label: "Bot Restart", hint: "A stuck game bot → refund everyone, ready again", tint: "#3B82F6", href: "/secret/bot-restart", ok: f.can("coin_control") || f.can("bot_restart") },
          { icon: "🎰", label: "Luxury Bet", hint: "⚙️ Bid rules · 🎚️ Level · 🔍 Payout", tint: "#8E24AA", key: "luxury_bet:rules", ok: f.can("luxury_bet") },
          // 🎮 2026-12-11 (B + C): each Luxury Bet part on its own row in Games → Luxury Bet
          { icon: "⚙️", label: "Bid rules", hint: "Luxury Bet · limit per round, time between bids", tint: "#8E24AA", key: "luxury_bet:rules", ok: f.can("luxury_bet") },
          { icon: "🎚️", label: "Level & schedule", hint: "Luxury Bet · Easy → Very hard, timeline", tint: "#8E24AA", key: "luxury_bet:level", ok: f.can("luxury_bet") },
          { icon: "🔍", label: "Payout Check", hint: "Luxury Bet wins re-checked · big wins · top winners", tint: "#D4AF37", key: "lb_audit", ok: f.can("lb_audit") },
          { icon: "🎮", label: "Game Contest", hint: "Start, stop and reset game contests", tint: "#2F6FD6", href: "/ludo-contest", ok: f.can("game_contest") },
          { icon: "🎁", label: "Gift Contest", hint: "Prize, rules, room and time", tint: "#E12A2A", href: "/gift-contest", ok: f.can("gift_contest") },
          { icon: "🎆", label: "Cricket Win Effect", hint: "Fireworks ON / OFF for each room", tint: "#FF6F00", key: "cricket_winfx", ok: f.can("win_effects") },
          { icon: "🃏", label: "LowCard Win Effect", hint: "Fireworks ON / OFF for each room", tint: "#7C3AED", key: "lowcard_winfx", ok: f.can("win_effects") },
          { icon: "🏆", label: "Daily Game Rewards", hint: "Luxury Top 10 · LowCard & Cricket Top 3 · paid at 12 am", tint: "#D4AF37", key: "daily_rewards", ok: f.can("daily_rewards") },
          { icon: "🛑", label: "Game Stop", hint: "All games & bots stop for everyone (miglife only)", tint: "#EF4444", href: "/secret/game-stop", ok: f.isMigwith },
        ],
      ],
      [
        "🏠 Rooms & Calls",
        [
          { icon: "🪑", label: "Always in Room", hint: "Keep any ID in rooms + Online, without logging in", tint: "#0EA5E9", href: "/secret/always-room", ok: f.can("always_room") },
          { icon: "ℹ", label: "Room Info", hint: "Room details & settings", tint: "#3949AB", href: "/secret/rooms", ok: f.can("room_info") },
          { icon: "🏠", label: "Rooms by ID", hint: "Type a MIG ID → every room it created", tint: "#0D9488", href: "/secret/rooms-by-id", ok: f.can("room_info") },
          { icon: "📞", label: "Audio Calls", hint: "Calls ON / OFF for everyone", tint: "#1D4ED8", href: "/secret/site-control#calls", ok: f.can("calls") },
          { icon: "⏱", label: "Call Limits", hint: "Minutes a day / a month, per member", tint: "#0E7490", href: "/secret/site-control#call-limits", ok: f.can("calls") },
        ],
      ],
      [
        "📣 Feed & Content",
        [
          { icon: "⚙️", label: "System posts", hint: "miGlife's own Migs: missions, birthdays, hadith…", tint: "#6366F1", href: "/secret/system-posts", ok: f.can("system_posts") },
          { icon: "🎬", label: "Feed Video", hint: "Video posts ON / OFF", tint: "#6366F1", href: "/secret/video", ok: f.can("feed_video") },
          { icon: "🎤", label: "Profile Songs", hint: "Upload any song (up to 5 min) for the shop", tint: "#8B4DFF", href: "/secret/songs", ok: f.can("profile_songs") },
          { icon: "🎤", label: "Sing Songs", hint: "Add new songs for /sing (old ones stay)", tint: "#7C3AED", href: "/secret/sing-lines", ok: f.can("sing_songs") },
          { icon: "🎉", label: "Wish Messages", hint: "Add your own /wish messages (one comes at random)", tint: "#F43F5E", href: "/secret/wish-messages", ok: f.isMigwith },
          { icon: "🔐", label: "Member Powers", hint: "What NEX, Country Rep, Honor, Mentor, Merchant may do in public rooms", tint: "#00A383", href: "/secret/member-powers", ok: f.isMigwith },
          { icon: "🤝", label: "Restore Friends", hint: "Bring back lost friend lists", tint: "#0E9F6E", href: "/secret/restore-friends", ok: f.isMigwith },
          { icon: "🔤", label: "Bad IDs", hint: "IDs that don't start with a letter → disable", tint: "#B91C1C", href: "/secret/bad-ids", ok: f.isMigwith },
          { icon: "🖥", label: "VPS Status", hint: "Server running? CPU · RAM · disk · slow functions · errors", tint: "#0B3D91", href: "/secret/vps-status", ok: f.isMigwith },
          { icon: "📣", label: "Push Notifications", hint: "Notify everyone · now, once or every day", tint: "#F57C00", href: "/secret/push", ok: f.can("push") },
          { icon: "📘", label: "Facebook Group", hint: "Join-the-group popup after login · link", tint: "#1877F2", href: "/secret/fb-group", ok: f.can("fb_group") },
          { icon: "📣", label: "Support Mail", hint: "Mail one member or a whole role", tint: "#174EA6", href: "/secret/support-mail", ok: f.can("support_mail") },
        ],
      ],
      [
        "⚙️ App & Rewards",
        [
          { icon: "🛠", label: "Site control", hint: "Refresh everyone, maintenance, stuck games", tint: "#16264A", href: "/secret/site-control", ok: f.can("site_control") },
          { icon: "📲", label: "App Download Link", hint: "Android app download link", tint: "#1E88E5", key: "app_link", ok: f.can("app_link") },
          { icon: "🔄", label: "App Update", hint: "Newest version · must update below (Play Store & APK)", tint: "#0F9D58", href: "/secret/app-update", ok: f.isMigwith },
          { icon: "⭐", label: "Level Control", hint: "Raise or lower any ID's level", tint: "#F2B705", key: "level_control", ok: f.can("level_curve") },
          { icon: "🔁", label: "Level Curve", hint: "New level curve (after Lv.50)", tint: "#F2B705", key: "level", ok: f.can("level_curve") },
          { icon: "🎟", label: "Season Pass", hint: "Start a season, Gold price, rewards", tint: "#EA580C", href: "/secret/season", ok: f.can("season_pass") },
          { icon: "🎯", label: "Daily Missions", hint: "Missions, targets, Season Points", tint: "#2563EB", href: "/secret/missions", ok: f.can("daily_missions") },
          { icon: "🏅", label: "Achievements & Badges", hint: "Recount badges · event badges", tint: "#FF8F00", key: "achievements", ok: f.can("achievements") },
        ],
      ],
    ] as [string, Tool[]][]
  )
    .map(([g, list]) => [g, list.filter((t) => t.ok)] as [string, Tool[]])
    .filter(([, list]) => list.length > 0);
  const allTools = groups.flatMap(([, list]) => list);
  const openTool = allTools.find((t) => t.key && t.key === tool) || null;
  const isLbTool = !!tool && (tool.startsWith("luxury_bet") || tool === "lb_audit");
  const qq = search.trim().toLowerCase();
  const found = qq ? allTools.filter((t) => `${t.label} ${t.hint}`.toLowerCase().includes(qq)) : [];
  const used = allTools.filter((t) => (use[t.label] || 0) > 0).sort((x, y) => (use[y.label] || 0) - (use[x.label] || 0));
  const mostUsed = (used.length >= 5 ? used : [...used, ...allTools.filter((t) => DEFAULT_MOST_USED.includes(t.label) && !used.includes(t))]).slice(0, 5);
  const pick = (t: Tool) => {
    countUse(t.label);
    setUse(readUse());
    if (t.key) setTool(t.key);
  };
  // One tool: a page link, or a tool that opens right here.
  const ToolLink = ({ t, className, children }: { t: Tool; className: string; children: ReactNode }) =>
    t.href ? (
      <Link href={t.href} className={className} onClick={() => pick(t)}>
        {children}
      </Link>
    ) : (
      <button type="button" className={className} onClick={() => pick(t)}>
        {children}
      </button>
    );
  // A clean list of tools (a category, or search results).
  const ToolList = ({ list, color, empty }: { list: Tool[]; color: string; empty: string }) =>
    list.length === 0 ? (
      <p className="py-6 text-center text-[13px] text-[#9AA1AB]">{empty}</p>
    ) : (
      <div className="overflow-hidden rounded-[16px] border border-[#EEF0F3] bg-white">
        {list.map((t, i) => (
          <ToolLink
            key={t.label}
            t={t}
            className={`flex w-full items-center gap-3 px-3.5 py-2.5 text-left transition hover:bg-[#F8FAFC] ${i > 0 ? "border-t border-[#F1F3F5]" : ""}`}
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] text-[18px]" style={{ background: `${color}18` }}>
              {t.icon}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-semibold text-[#111]">{t.label}</span>
              <span className="block truncate text-[11.5px] text-[#6B7280]">{t.hint}</span>
            </span>
            <span className="text-[18px] text-[#C0C5CC]">›</span>
          </ToolLink>
        ))}
      </div>
    );

  // 🎮 Games (2026-12-11, B): one row per game — tap it to open its tools. A tool not named
  // here goes under "All games", so nothing is lost. Same as the app (SecretGameList).
  const GameList = ({ list }: { list: Tool[] }) => {
    const named = new Set(SECRET_GAMES.flatMap((g) => g.tools));
    const extra = list.filter((t) => !named.has(t.label) && t.label !== "Luxury Bet");
    const games = SECRET_GAMES.map((g) => ({
      ...g,
      list: [...g.tools.map((l) => list.find((t) => t.label === l)).filter((t): t is Tool => !!t), ...(g.name === "All games" ? extra : [])],
    })).filter((g) => g.list.length > 0);
    if (!games.length) return <p className="py-6 text-center text-[13px] text-[#9AA1AB]">No tools here</p>;
    return (
      <div className="space-y-2.5">
        <p className="pl-0.5 text-[12.5px] text-[#8A6A55]">Tap a game to open its tools.</p>
        {games.map((g) => {
          const open = gameOpen === g.name;
          return (
            <div key={g.name} className="overflow-hidden rounded-[16px] border border-[#F0E2D6] bg-white">
              <button type="button" onClick={() => setGameOpen(open ? null : g.name)} className="flex w-full items-center gap-3 px-3.5 py-3 text-left">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] text-[19px]" style={{ background: g.bg }}>
                  {g.icon}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15.5px] font-black text-[#2B1B12]">{g.name}</span>
                  {!open && <span className="block text-[11.5px] text-[#8A7A70]">{g.list.length} tool{g.list.length === 1 ? "" : "s"}</span>}
                </span>
                <span className="text-[16px] text-[#B69A86]">{open ? "▾" : "▸"}</span>
              </button>
              {open &&
                g.list.map((t) => (
                  <ToolLink key={t.label} t={t} className="flex w-full items-center gap-3 border-t border-[#F6ECE3] px-3.5 py-2.5 text-left hover:bg-[#FFFAF5]">
                    <span className="w-[30px] text-center text-[17px]">{t.icon}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14.5px] font-semibold text-[#111]">{t.label}</span>
                      <span className="block truncate text-[11.5px] text-[#6B7280]">{t.hint.replace(/^Luxury Bet · /, "")}</span>
                    </span>
                    <span className="text-[18px] text-[#C2A58E]">›</span>
                  </ToolLink>
                ))}
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <FounderShell
      title={isLbTool ? "🎰 Luxury Bet" : openTool ? `${openTool.icon} ${openTool.label}` : openCat || "miGlife secret"}
      allowed={f.isAnyFounder}
      loaded={f.loaded}
      onBack={openTool ? () => setTool(null) : openCat ? () => setOpenCat(null) : undefined}
    >
      {/* 🔐 A · Grid (miglife): search, Most used, then 7 colour categories.
          Tap a category → its tools. Same as the app (SecretGrid). */}
      {!openTool && !openCat && (
        <div className="space-y-4">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value.slice(0, 40))}
            placeholder={`🔍 Search ${allTools.length} tools…`}
            className="h-11 w-full rounded-full bg-[#F2F4F7] px-4 text-[14px] outline-none placeholder:text-[#9AA1AB] focus:ring-2 focus:ring-[#3B82F6]/40"
          />
          {search.trim() ? (
            <ToolList list={found} color="#3B82F6" empty={`No tool named "${search.trim()}"`} />
          ) : (
            <>
              {mostUsed.length > 0 && (
                <div>
                  <p className="mb-2 pl-0.5 text-[12px] font-bold uppercase tracking-wider text-[#6B7280]">Most used</p>
                  <div className="grid grid-cols-5 gap-1">
                    {mostUsed.map((t) => (
                      <ToolLink key={t.label} t={t} className="flex flex-col items-center gap-1 text-center">
                        <span className="flex h-[52px] w-[52px] items-center justify-center rounded-[16px] bg-[#F2F4F7] text-[24px]">{t.icon}</span>
                        <span className="line-clamp-2 text-[11px] leading-tight text-[#374151]">{t.label}</span>
                      </ToolLink>
                    ))}
                  </div>
                </div>
              )}
              <div>
                <p className="mb-2 pl-0.5 text-[12px] font-bold uppercase tracking-wider text-[#6B7280]">Categories</p>
                <div className="grid grid-cols-2 gap-2.5">
                  {groups.map(([groupTitle, list]) => {
                    const c = catColor(groupTitle);
                    const icon = groupTitle.split(" ")[0];
                    const name = groupTitle.slice(icon.length).trim();
                    return (
                      <button
                        key={groupTitle}
                        type="button"
                        onClick={() => setOpenCat(groupTitle)}
                        className="rounded-[18px] p-3.5 text-left transition active:scale-[0.98]"
                        style={{ background: `${c}14`, border: `1px solid ${c}33` }}
                      >
                        <span className="flex h-10 w-10 items-center justify-center rounded-[12px] text-[20px]" style={{ background: c }}>
                          {icon}
                        </span>
                        <span className="mt-2.5 block text-[15px] font-bold text-[#111]">{name}</span>
                        <span className="block text-[12px] text-[#6B7280]">
                          {list.length} tool{list.length === 1 ? "" : "s"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>
      )}
      {!openTool && openCat && (openCat.includes("Game") ? (
        <GameList list={groups.find(([g]) => g === openCat)?.[1] || []} />
      ) : (
        <ToolList list={groups.find(([g]) => g === openCat)?.[1] || []} color={catColor(openCat)} empty="No tools here" />
      ))}

      {/* ID tools: the main founder (miglife) ONLY, whatever perms other founders have. */}
      {f.can("id_creation") && tool === "id_creation" && (
        <div className="rounded-[18px] border border-[#E0A82E] bg-white p-4">
          <p className="text-[17px] font-bold">🔴 Other Users ID Creation</p>
          <p className="mt-1 text-xs text-gray-500">{idOn ? "ENABLE — normal users can create IDs." : "OFF — normal users cannot create IDs."}</p>
          <div className="mt-2 flex items-center">
            <span className={`flex-1 font-bold ${idOn ? "text-[#0A9F4A]" : "text-[#B3261E]"}`}>{idOn ? "ENABLE" : "OFF"}</span>
            <Switch
              on={idOn}
              onChange={(v) => {
                const prev = idOn;
                setIdOn(v);
                setStatus("Saving ID creation setting...");
                setIdCreationStatus({ enabled: v })
                  .then(() => setStatus(v ? "Normal user ID creation is now ON." : "Normal user ID creation is now OFF."))
                  .catch((e) => {
                    setIdOn(prev);
                    setStatus(e?.message || "Setting save failed.");
                  });
              }}
            />
          </div>
          <AutoOpenCard on={idOn} />
          <DailyIdLimitCard />
          <WelcomeBonusCard />
        </div>
      )}

      {f.can("create_id") && tool === "create_id" && (
        <div className="rounded-[18px] border border-[#E0A82E] bg-[#11101A] p-4">
          <p className="text-lg font-extrabold text-[#FFD35A]">👑 FOUNDER CREATE ID</p>
          <p className="mt-1 text-xs text-[#D0D5E0]">FOUNDER mode uses the same MIG ID rule: minimum 3 characters and start with a small English letter (a-z).</p>
          <button type="button" onClick={() => setCreateOpen(true)} className="mt-3 w-full rounded-full bg-[#E0A82E] py-2.5 font-extrabold text-black">
            CREATE ID
          </button>
        </div>
      )}

      {/* miglife only, like the app: new level curve, Security Question Reset, 🎰 Luxury Bet. */}
      {f.can("quick_id") && tool === "quick_id" && <QuickCreateIdCard />}
      {f.can("achievements") && tool === "achievements" && <FounderAchievementsCard />}
      {f.can("vip") && tool === "vip" && <FounderSpecialColorCard />}
      {f.can("app_link") && tool === "app_link" && <AppDownloadLinkCard />}
      {f.can("level_curve") && tool === "level" && <LevelCurveCard />}
      {f.can("level_curve") && tool === "level_control" && <LevelControlCard />}
      {f.can("win_effects") && tool === "cricket_winfx" && <CricketWinFxCard />}
      {f.can("win_effects") && tool === "lowcard_winfx" && <CricketWinFxCard key="lowcard" field="lowcardRooms" game="LowCard" icon="🃏" />}
      {f.can("security_reset") && tool === "security" && <SecurityQuestionResetCard />}
      {f.can("privacy") && tool === "privacy" && <PrivateEmailsCard />}
      {/* 🎰 Luxury Bet (2026-12-11, C): tabs — the open tab is the open tool itself */}
      {isLbTool && (f.can("luxury_bet") || f.can("lb_audit")) && (
        <LuxuryBetTabs open={tool || ""} canBet={f.can("luxury_bet")} canAudit={f.can("lb_audit")} onTab={setTool} />
      )}
      {f.can("daily_rewards") && tool === "daily_rewards" && <DailyGameRewardsCard />}
      {f.can("transfer_limits") && tool === "transfer_limits" && <TransferLimitsCard />}
      {f.can("watchdog_speed") && tool === "watchdog_speed" && <WatchdogSpeedCard />}
      {f.can("delete_account") && tool === "delete_account" && <AccountDeleteCard />}

      {status && <p className="text-xs font-bold text-[#B3261E]">{status}</p>}

      {createOpen && (
        <CreateIdDialog
          onClose={() => setCreateOpen(false)}
          onDone={(m) => {
            setStatus(m);
            setCreateOpen(false);
          }}
        />
      )}
    </FounderShell>
  );
}

// ⚡ Quick Create: miglife types only the MIG ID. The email and password are set
// on the server (functions/.env QUICK_ID_EMAIL / QUICK_ID_PASSWORD) — never here.
function QuickCreateIdCard() {
  const [migId, setMigId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [made, setMade] = useState<string[]>([]);
  const create = async () => {
    const id = migId.trim();
    setError("");
    if (!/^(?=[a-z])[a-z0-9._-]{1,27}$/.test(id.toLowerCase()))
      return setError("1-27 characters, starting with a small English letter (a-z). Allowed: a-z 0-9 . _ -");
    setBusy(true);
    try {
      const { data } = await ceoQuickCreateId({ migId: id });
      setMade((m) => [data?.username || id, ...m]);
      setMigId("");
    } catch (e: any) {
      setError(e?.message || "Could not create the ID.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="space-y-3 rounded-[22px] border border-[#F59E0B] bg-white p-4 shadow-md">
      <div>
        <p className="text-lg font-extrabold">⚡ Quick Create ID</p>
        <p className="text-xs text-[#5B6B8C]">Type the ID name and tap Create — the email &amp; password are filled in by the server.</p>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void create();
        }}
        className="flex gap-2"
      >
        <input
          value={migId}
          onChange={(e) => setMigId(e.target.value.replace(/\s/g, ""))}
          placeholder="ID name"
          autoCapitalize="none"
          autoCorrect="off"
          disabled={busy}
          className="min-w-0 flex-1 rounded-xl border border-[#E3EAF5] bg-[#F7FAFE] px-3.5 py-2.5 text-[15px] font-semibold outline-none focus:border-[#F59E0B]"
        />
        <button type="submit" disabled={busy || !migId.trim()} className="shrink-0 rounded-xl bg-gradient-to-r from-[#F59E0B] to-[#D97706] px-5 font-extrabold text-white disabled:opacity-50">
          {busy ? "…" : "Create"}
        </button>
      </form>
      {error && <p className="text-xs font-bold text-[#B3261E]">{error}</p>}
      {made.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-[11px] font-bold uppercase tracking-[1px] text-[#5B6B8C]">Created now</p>
          {made.map((n) => (
            <p key={n} className="flex items-center gap-2 rounded-xl bg-[#E8F7EE] px-3 py-2 text-sm font-bold text-[#0A7A3A]">
              ✅ <span data-notranslate>{n}</span>
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

function CreateIdDialog({ onClose, onDone }: { onClose: () => void; onDone: (m: string) => void }) {
  const [migId, setMigId] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [gender, setGender] = useState("");
  const [country, setCountry] = useState("");
  const [countryOpen, setCountryOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const create = async () => {
    const id = migId.trim();
    const mail = email.trim();
    if (!id) return setError("MIG ID is required.");
    if (!/^(?=[a-z])[a-z0-9._-]{1,27}$/.test(id.toLowerCase()))
      return setError("MIG ID must be 1-27 characters and start with a small English letter (a-z). Allowed: a-z, 0-9, . _ -");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) return setError("Enter a valid email.");
    const pwErr = passwordProblem(password);
    if (pwErr) return setError(pwErr);
    if (password !== confirm) return setError("Passwords do not match.");
    if (!gender || !country) return setError("Gender and country are required.");
    setBusy(true);
    setError("");
    try {
      const { data } = await ceoCreateUserId({ migId: id, email: mail, password, gender, country });
      onDone(`ID created successfully: ${data?.username || id}`);
    } catch (e: any) {
      setError(e?.message || "FOUNDER ID creation failed.");
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-3" onClick={() => !busy && onClose()}>
      <div className="max-h-[90vh] w-full max-w-md space-y-2.5 overflow-y-auto rounded-3xl bg-white p-5" onClick={(e) => e.stopPropagation()}>
        <p className="text-lg font-extrabold">👑 FOUNDER CREATE ID</p>
        <input value={migId} onChange={(e) => setMigId(e.target.value)} placeholder="MIG ID" disabled={busy} className={input} />
        <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" type="email" disabled={busy} className={input} />
        <div className="relative">
          <input
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password"
            type={show ? "text" : "password"}
            disabled={busy}
            className={input}
          />
          <button type="button" onClick={() => setShow((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2" aria-label="Show password">
            {show ? "🙈" : "👁"}
          </button>
        </div>
        <input
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          placeholder="Confirm Password"
          type={show ? "text" : "password"}
          disabled={busy}
          className={input}
        />
        <select value={gender} onChange={(e) => setGender(e.target.value)} disabled={busy} className={input}>
          <option value="">Select gender</option>
          {["Male", "Female", "Other"].map((g) => (
            <option key={g}>{g}</option>
          ))}
        </select>
        {/* 🌍 the searchable country picker (type "phi", "uae", "usa" …) */}
        <button type="button" disabled={busy} onClick={() => setCountryOpen(true)} className={`${input} flex items-center justify-between text-left`}>
          <span className={country ? "" : "text-gray-400"}>{country ? countryWithFlag(country) : "Select country"}</span>
          <span className="text-gray-400">▾</span>
        </button>
        {countryOpen && (
          <CountryPickerDialog
            selected={country}
            onPick={(name) => {
              setCountry(name);
              setCountryOpen(false);
            }}
            onClose={() => setCountryOpen(false)}
          />
        )}
        {error && <p className="text-xs font-bold text-[#B3261E]">{error}</p>}
        <div className="flex justify-end gap-3 pt-1">
          <button type="button" disabled={busy} onClick={onClose} className="font-bold text-[#2F80ED]">
            CANCEL
          </button>
          <button type="button" disabled={busy} onClick={create} className="rounded-full bg-[#E0A82E] px-5 py-2 font-bold text-black">
            {busy ? "CREATING..." : "CREATE ID"}
          </button>
        </div>
      </div>
    </div>
  );
}

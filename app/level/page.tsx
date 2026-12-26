"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { collection, doc, limit, onSnapshot, orderBy, query } from "firebase/firestore";
import { db } from "../../lib/firebase";
import { useSession } from "../_components/AppSession";
import { useRequireLogin } from "../../lib/useRequireLogin";
import { levelFromXp, totalXpForLevel } from "../../lib/level";
import { badgeForLevel, badgeNameForLevel, LEVEL_TIERS } from "../../lib/rooms";
import { PageShell } from "../_components/PageShell";
import { NightIcon, NightRound } from "../_components/night/parts";
import type { NightIconName } from "../../lib/nightIcons";
import { DAILY_XP_CAP, todayKey } from "../../lib/xp";
import { isMainFounderName } from "../../lib/founder";

// 🌙 Your level, like the app's NightLevelView: the ring, the next unlock, the
// login streak and unlocked rewards; how XP is earned and the last 5 XP events
// only for miglife.

const BLUE = "from-[#3D7BFF] to-[#8B5CFF] text-white";
const PINK = "from-[#FF9A3D] to-[#FF4D7D] text-white";
const GOLD = "from-[#FFE08A] to-[#FFB52E] text-[#5A3A00]";

const EARN: [NightIconName, string, string, string, string][] = [
  ["chat", BLUE, "Send a chat message", "Every 15 seconds", "+2 XP"],
  ["door", BLUE, "Enter a room", "Every 30 min · Level 50+: once per room a day", "+5 XP"],
  ["userplus", BLUE, "Make a friend", "Both of you get it", "+10 XP"],
  ["gift", PINK, "Send a gift", "Gift Shower +10 XP · every 30 seconds", "+5 XP"],
  ["games", GOLD, "Bet in Luxury Bet", "Every 15 seconds · Level 50+: +1 XP for a win", "+3 XP"],
  ["trophy", GOLD, "Win at Cricket or LowCard", "Level 50+", "+3 XP"],
];

const GIFTS: [number, string][] = [
  [2, "Starter Gift"],
  [4, "Elite Gift"],
  [6, "Gold Gift"],
  [8, "Diamond Gift"],
  [10, "Legend Gift"],
];
/** The level where each badge tier starts (same order as LEVEL_TIERS). */
const TIER_START = [1, 11, 20, 30, 50, 75, 100, 150, 200, 300, 400, 500, 600, 700, 800, 900, 1000];

/** The next thing a higher level opens: a gift, or the next badge. */
function nextUnlock(level: number): [number, string] | null {
  const gift = GIFTS.find(([lv]) => lv > level);
  if (gift) return [gift[0], `${gift[1]} opens in the gift store`];
  const i = TIER_START.findIndex((lv) => lv > level);
  return i < 0 ? null : [TIER_START[i], `The ${LEVEL_TIERS[i][0]} badge beside your name`];
}

/** The last seven days (Bangladesh), oldest first: the day's letter and if I opened miGlife. */
function streakDays(streak: number, lastDay: string): [string, boolean][] {
  const key = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit", day: "2-digit" });
  const word = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Dhaka", weekday: "short" });
  const days = [6, 5, 4, 3, 2, 1, 0].map((n) => new Date(Date.now() - n * 86_400_000));
  const last = days.findIndex((d) => key.format(d) === lastDay);
  return days.map((d, i) => [word.format(d).slice(0, 1), last >= 0 && i <= last && i > last - streak]);
}

const xpLabel = (n: number) => (n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)}M` : n >= 10_000 ? `${(n / 1000).toFixed(1)}K` : n.toLocaleString("en-US"));
const num = (n: number) => n.toLocaleString("en-US");

type History = { id: string; amount: number; reason: string; ms: number };

function Title({ title, end }: { title: string; end?: string }) {
  return (
    <div className="flex w-full items-center pb-2.5 pt-6">
      <h2 className="nt-display flex-1 truncate text-[20px] font-bold">{title}</h2>
      {end && <span className="text-[14px] font-medium text-[var(--nt-soft)]">{end}</span>}
    </div>
  );
}

function Ring({ level, into, need }: { level: number; into: number; need: number }) {
  const part = Math.min(1, Math.max(0, into / need));
  const r = 83.5;
  const around = 2 * Math.PI * r;
  return (
    <div className="relative mt-1.5 flex h-[182px] w-[182px] items-center justify-center">
      <svg viewBox="0 0 182 182" className="absolute inset-0 -rotate-90" aria-hidden>
        <defs>
          <linearGradient id="lv-ring" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#8B5CFF" />
            <stop offset="1" stopColor="#3D7BFF" />
          </linearGradient>
        </defs>
        <circle cx="91" cy="91" r={r} fill="none" strokeWidth="15" stroke="var(--nt-line)" />
        {part > 0 && <circle cx="91" cy="91" r={r} fill="none" strokeWidth="15" strokeLinecap="round" stroke="url(#lv-ring)" strokeDasharray={`${Math.max(0.015, part) * around} ${around}`} />}
      </svg>
      <div className="relative text-center leading-tight">
        <p className="text-[14px] font-medium text-[var(--nt-soft)]">Level</p>
        <p className={`nt-display font-extrabold leading-none ${level > 999 ? "text-[42px]" : "text-[54px]"}`}>{level}</p>
        <p className="mt-1 text-[12.5px] font-medium text-[var(--nt-soft)]">
          {xpLabel(into)} / {xpLabel(need)} XP
        </p>
      </div>
    </div>
  );
}

export default function LevelPage() {
  const ready = useRequireLogin();
  const router = useRouter();
  const { user, username } = useSession();
  const [xp, setXp] = useState(0);
  const [lastLevelUp, setLastLevelUp] = useState(1);
  // 📅 XP earned today (Bangladesh day) — normal activity stops at DAILY_XP_CAP
  const [todayXp, setTodayXp] = useState(0);
  const [history, setHistory] = useState<History[]>([]);
  // 🔥 days in a row, counted by the server (achievements/{uid})
  const [streak, setStreak] = useState<{ n: number; day: string; best: number } | null>(null);

  // How much XP each thing gives is shown to miglife only.
  const showXpDetails = isMainFounderName(username);

  useEffect(() => {
    if (!ready || !user) return;
    const offUser = onSnapshot(doc(db, "users", user.uid), (s) => {
      setXp(Number(s.get("xp") || 0));
      setLastLevelUp(Number(s.get("lastLevelUpLevel") || 1));
      setTodayXp(s.get("dailyXpDate") === todayKey() ? Number(s.get("dailyXp") || 0) : 0);
    });
    const offStreak = onSnapshot(
      doc(db, "achievements", user.uid),
      (s) => {
        const n = Number(s.get("streak") || 0);
        if (n > 0) setStreak({ n, day: String(s.get("lastLoginDay") || ""), best: Number(s.get("bestStreak") || n) });
      },
      () => {}
    );
    const offHistory = !showXpDetails
      ? undefined
      : onSnapshot(
          query(collection(db, "users", user.uid, "xp_history"), orderBy("createdAt", "desc"), limit(5)),
          (snap) =>
            setHistory(
              snap.docs.map((d) => ({
                id: d.id,
                amount: Number(d.get("amount") || 0),
                reason: String(d.get("reason") || "Activity"),
                ms: d.get("createdAt")?.toMillis?.() ?? 0,
              }))
            ),
          () => {}
        );
    return () => {
      offUser();
      offStreak();
      offHistory?.();
    };
  }, [ready, user, showXpDetails]);

  const level = levelFromXp(xp);
  const start = totalXpForLevel(level);
  const next = totalXpForLevel(level + 1);
  const need = Math.max(1, next - start);
  const into = Math.max(0, xp - start);
  const unlocked = GIFTS.filter(([lv]) => level >= lv);
  const unlock = nextUnlock(level);
  const left = Math.max(0, DAILY_XP_CAP - todayXp);
  const days = streak ? streakDays(streak.n, streak.day) : null;

  return (
    <PageShell light>
      <div data-night="" data-nodark="" className="nt min-h-[70dvh]" style={{ background: "radial-gradient(225px 225px at 50% 172px, rgba(61,123,255,.24), rgba(61,123,255,0) 100%)" }}>
        <section className="mx-auto flex max-w-2xl flex-col items-center px-[18px] pb-8">
          <div className="flex w-full items-center gap-[13px] pb-3.5 pt-2.5">
            <NightRound icon="back" label="Back" onClick={() => router.back()} />
            <h1 className="nt-display flex-1 truncate text-[27px] font-extrabold">Your level</h1>
          </div>
          {ready && (
            <>
              <Ring level={level} into={into} need={need} />
              <p className="mt-3.5 flex items-center gap-2 text-[14.5px] font-medium text-[var(--nt-soft)]">
                <span className="text-[20px]">{badgeForLevel(level)}</span>
                {badgeNameForLevel(level)} · {xpLabel(xp)} XP in all
              </p>

              {unlock && (
                <div className="mt-[22px] flex w-full items-center gap-3.5 rounded-3xl border border-[rgba(255,200,61,.6)] bg-[var(--nt-surface)] p-4" style={{ backgroundImage: "linear-gradient(rgba(255,200,61,.13), rgba(255,200,61,.13))" }}>
                  <span className={`flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-[17px] bg-gradient-to-br ${GOLD}`}>
                    <NightIcon name="crown" size={23} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[16px] font-semibold">Level {unlock[0]} unlocks</span>
                    <span className="block text-[13.5px] text-[var(--nt-soft)]">{unlock[1]}</span>
                  </span>
                </div>
              )}
              {lastLevelUp > 1 && lastLevelUp !== level && <p className="mt-3 text-[13px] font-medium text-[var(--nt-muted)]">You reached Level {lastLevelUp}</p>}

              {showXpDetails && (
                <>
                  <Title title="Earn XP today" end={left > 0 ? `${num(left)} XP left` : "Limit reached"} />
                  <div className="h-[7px] w-full overflow-hidden rounded-full bg-[var(--nt-raise)]">
                    <div className={`h-full rounded-full bg-gradient-to-r ${left > 0 ? BLUE : PINK}`} style={{ width: `${Math.min(100, (todayXp / DAILY_XP_CAP) * 100)}%` }} />
                  </div>
                  <p className="w-full pb-1.5 pt-1.5 text-[13px] text-[var(--nt-muted)]">
                    {left > 0 ? `${num(todayXp)} of ${num(DAILY_XP_CAP)} XP today` : "More tomorrow. It starts again at 12 AM Bangladesh time."}
                  </p>
                  {EARN.map(([icon, tint, title, line, give]) => (
                    <div key={title} className="flex w-full items-center gap-[13px] py-[9px]">
                      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-gradient-to-br ${tint}`}>
                        <NightIcon name={icon} size={20} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15.5px] font-semibold">{title}</span>
                        <span className="block text-[12.5px] leading-4 text-[var(--nt-muted)]">{line}</span>
                      </span>
                      <span className="shrink-0 text-[14px] font-semibold text-[var(--nt-link)]">{give}</span>
                    </div>
                  ))}
                </>
              )}

              {streak && days && (
                <div className="mt-3.5 w-full rounded-3xl border border-[var(--nt-line)] bg-[var(--nt-surface)] px-[17px] py-4">
                  <div className="flex items-center">
                    <span className="flex-1 text-[16px] font-semibold">Login streak</span>
                    <span className="text-[13.5px] font-medium text-[var(--nt-soft)]">{days.filter((d) => d[1]).length} of 7 days</span>
                  </div>
                  <div className="mt-[13px] grid grid-cols-7 gap-2">
                    {days.map(([letter, on], i) => (
                      <span key={i} className={`flex aspect-square items-center justify-center rounded-xl text-[14px] font-semibold ${on ? `bg-gradient-to-br ${GOLD}` : "bg-[var(--nt-raise)] text-[var(--nt-muted)]"}`}>
                        {letter}
                      </span>
                    ))}
                  </div>
                  {streak.best > 1 && (
                    <p className="mt-[11px] text-[13px] text-[var(--nt-muted)]">
                      {days[6][1] && streak.n > 1 ? `${streak.n} days in a row · best ${streak.best}` : `Your best: ${streak.best} days in a row`}
                    </p>
                  )}
                </div>
              )}

              <Title title="Unlocked rewards" end={unlocked.length ? `${unlocked.length} of 5` : ""} />
              <div className="w-full rounded-3xl border border-[var(--nt-line)] bg-[var(--nt-surface)] py-[5px]">
                {unlocked.length === 0 && <p className="px-[17px] py-[13px] text-[14.5px] text-[var(--nt-soft)]">Reach Level 2 to unlock your first gift.</p>}
                {unlocked.map(([, name], i) => (
                  <div key={name} className={`mx-[17px] flex items-center py-3 ${i ? "border-t border-[var(--nt-line)]" : ""}`}>
                    <span className="flex-1 text-[15px] font-medium">{name}</span>
                    <NightIcon name="check" size={18} className="text-[#22C98A]" />
                  </div>
                ))}
              </div>

              {showXpDetails && (
                <>
                  <Title title="Recent XP" />
                  {history.length === 0 && <p className="w-full text-[14.5px] text-[var(--nt-muted)]">No XP activity yet.</p>}
                  {history.map((h) => (
                    <div key={h.id} className="flex w-full items-center border-b border-[var(--nt-line)] py-[9px]">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px] font-semibold">{h.reason}</span>
                        <span className="block text-[13px] text-[var(--nt-muted)]">
                          {h.ms
                            ? `${new Date(h.ms).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} · ${new Date(h.ms).toLocaleDateString(undefined, { day: "2-digit", month: "short" })}`
                            : "Time pending"}
                        </span>
                      </span>
                      <span className="text-[14.5px] font-semibold text-[var(--nt-link)]">+{h.amount} XP</span>
                    </div>
                  ))}
                </>
              )}
            </>
          )}
        </section>
      </div>
    </PageShell>
  );
}

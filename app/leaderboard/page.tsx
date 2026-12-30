"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { collection, getDocs, limit, orderBy, query, Timestamp, where } from "../../lib/cloud";
import { httpsCallable } from "../../lib/functions";
import { levelFromXp } from "../../lib/level";
import { apiFlags, apiReady, db, functions } from "../../lib/firebase";
import { useCurrentUser } from "../../lib/useCurrentUser";
import { PageShell } from "../_components/PageShell";
import { NightAvatar, NightChip, NightEmpty, NightIcon, NightRound, NIGHT_SECONDARY } from "../_components/night/parts";
import { nightShort } from "../_components/night/ProfileParts";

// 🌙 The Leaderboard, like the app's NightLeader.kt: Top gifters, Top receivers, Level
// and Games on one page — a stage for the first three, my own place, then the rest.
// Game boards come from the getLeaderboard function (ranked by spend, but only win
// counts are sent); gift boards count gift_activity; Level reads profiles by level.

type Kind = "sent" | "got" | "level" | "games";
const KINDS: [Kind, string][] = [["sent", "Top gifters"], ["got", "Top receivers"], ["level", "Level"], ["games", "Games"]];

type Ranking = { id: string; title: string; gameKey?: string; gifts?: "sent" | "received" };

// every game together first (the server adds the games up)
const GAMES: Ranking[] = [
  { id: "all", title: "All Games", gameKey: "all" },
  { id: "cricket", title: "Cricket", gameKey: "cricket" },
  { id: "teenpatti", title: "Teen Patti", gameKey: "teenpatti" },
  { id: "ludo", title: "Ludo", gameKey: "ludo" },
  { id: "royale", title: "MIG Royale", gameKey: "royale" },
  { id: "twentynine", title: "29", gameKey: "twentynine" },
  { id: "lowcard", title: "LowCard", gameKey: "lowcard" },
  { id: "luxury", title: "Luxury", gameKey: "luxury" },
];
const BOARDS: Record<Exclude<Kind, "games">, Ranking> = {
  sent: { id: "gift_sent", title: "Top gifters", gifts: "sent" },
  got: { id: "gift_received", title: "Top receivers", gifts: "received" },
  level: { id: "level", title: "Level" },
};

const PERIODS: [string, string][] = [["Today", "Today"], ["Yesterday", "Yesterday"], ["This Week", "Week"], ["This Month", "Month"]];

type Row = { name: string; position: number; photoUrl: string; value: number };
/** myPlace 0 = not on it. mySpend = my own coins played (only I see it). */
type Board = { rows: Row[]; myPlace: number; myValue: number; mySpend: number | null; failed?: boolean };

/** Games change day at midnight in Dhaka (the server's day), gifts at midnight on this device. */
function endsIn(games: boolean, now: number): string {
  let h = new Date(now).getHours();
  let m = new Date(now).getMinutes();
  if (games) {
    const d = new Date(now + 6 * 3_600_000); // Dhaka is UTC+6 all year
    h = d.getUTCHours();
    m = d.getUTCMinutes();
  }
  const left = 1440 - (h * 60 + m);
  return left >= 60 ? `Ends in ${Math.floor(left / 60)}h ${String(left % 60).padStart(2, "0")}m` : `Ends in ${left}m`;
}

const getLeaderboard = httpsCallable<
  { gameKey: string; period: string },
  { players: { uid: string; username: string; wins: number; position: number }[]; mySpend: number }
>(functions, "getLeaderboard");

// Gift boards added up by miGlife's server (no need to read every gift here)
const getGiftLeaderboard = httpsCallable<
  { field: "sent" | "received"; fromMs: number; toMs: number; me: string },
  { rows: { name: string; value: number }[]; myPlace: number; myValue: number }
>(functions, "getGiftLeaderboard");

// The same numbers counted from gift_activity itself: only when the server can't answer.
async function countGifts(field: "sent" | "received", period: string, me: string) {
  // "Yesterday" ends at today's midnight; the other periods run up to now.
  const range = [where("createdAt", ">=", periodStart(period))];
  if (period === "Yesterday") range.push(where("createdAt", "<", periodStart("Today")));
  const snap = await getDocs(query(collection(db, "gift_activity"), ...range));
  const counts = new Map<string, number>();
  snap.docs.forEach((d) => {
    const name = String(d.get(field === "received" ? "toUsername" : "fromUsername") || "").trim();
    if (name) counts.set(name, (counts.get(name) || 0) + Math.max(1, Number(d.get("count") || 1))); // 🔥 a combo counts ×N
  });
  const all = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  const my = all.findIndex(([name]) => !!me && name.toLowerCase() === me.toLowerCase());
  return {
    rows: all.slice(0, 20).map(([name, value]) => ({ name, value })),
    // my own place counts even below the 20 shown (like the app)
    myPlace: my + 1,
    myValue: my >= 0 ? all[my][1] : 0,
  };
}

function photoOf(d: { get: (k: string) => unknown }): string {
  for (const k of ["photoUrl", "profilePic", "avatarUrl", "imageUrl"]) {
    const v = String(d.get(k) || "").trim();
    if (v) return v;
  }
  return "";
}

// Same start as the app's leaderboardPeriodStart (device midnight based).
function periodStart(period: string): Timestamp {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  if (period === "Yesterday") d.setDate(d.getDate() - 1);
  else if (period === "This Week") d.setDate(d.getDate() - 7);
  else if (period === "This Month") d.setDate(d.getDate() - 30);
  return Timestamp.fromDate(d);
}

async function photoByUsername(name: string): Promise<string> {
  const snap = await getDocs(query(collection(db, "profiles"), where("username", "==", name), limit(1)));
  return snap.docs[0] ? photoOf(snap.docs[0]) : "";
}

async function load(r: Ranking, period: string, me: string): Promise<Board> {
  if (r.gameKey) {
    const { data } = await getLeaderboard({ gameKey: r.gameKey, period });
    const players = data?.players || [];
    const top = players[0];
    let topPhoto = "";
    if (top?.username) topPhoto = await photoByUsername(top.username).catch(() => "");
    const rows = players.map((p, i) => ({
      name: String(p.username || "Player"),
      position: p.position || i + 1,
      photoUrl: i === 0 ? topPhoto : "",
      value: Number(p.wins || 0),
    }));
    const mine = rows.find((x) => !!me && x.name.toLowerCase() === me.toLowerCase());
    return { rows, myPlace: mine?.position || 0, myValue: mine?.value || 0, mySpend: Number(data?.mySpend || 0) };
  }

  if (r.gifts) {
    await apiReady;
    const served = apiFlags.useVps
      ? await getGiftLeaderboard({
          field: r.gifts,
          fromMs: periodStart(period).toMillis(),
          toMs: period === "Yesterday" ? periodStart("Today").toMillis() : 0,
          me,
        })
          .then((x) => x.data)
          .catch(() => null)
      : null;
    const board = served || (await countGifts(r.gifts, period, me));
    const topPhoto = board.rows[0] ? await photoByUsername(board.rows[0].name).catch(() => "") : "";
    return {
      rows: board.rows.map((p, i) => ({ name: p.name, position: i + 1, photoUrl: i === 0 ? topPhoto : "", value: p.value })),
      myPlace: board.myPlace,
      myValue: board.myValue,
      mySpend: null,
    };
  }

  // Top Level: not time based. Sorted by XP, the same 15 as the app.
  const snap = await getDocs(query(collection(db, "profiles"), orderBy("xp", "desc"), limit(15)));
  const rows = snap.docs
    .filter((d) => String(d.get("username") || "").trim())
    .map((d, i) => ({
      name: String(d.get("username")).trim(),
      position: i + 1,
      photoUrl: i === 0 ? photoOf(d) : "",
      value: levelFromXp(Number(d.get("xp") || 0)),
    }));
  const mine = rows.find((x) => !!me && x.name.toLowerCase() === me.toLowerCase());
  return { rows, myPlace: mine?.position || 0, myValue: mine?.value || 0, mySpend: null };
}

const METALS = ["linear-gradient(#FFE08A,#FFB92E)", "linear-gradient(#E3E7F4,#9EA8C6)", "linear-gradient(#F0B07A,#B8693A)"];

/** The number with its sign: a gift, a cup, or "Lv". */
function Score({ value, kind, onColor }: { value: number; kind: Kind; onColor?: boolean }) {
  if (kind === "level") return <span className="whitespace-nowrap text-[15px] font-semibold">Lv {value}</span>;
  const gift = kind !== "games";
  return (
    <span className="flex items-center gap-1.5 whitespace-nowrap text-[15px] font-semibold">
      <NightIcon name={gift ? "gift" : "trophy"} size={16} className={onColor ? "text-white" : gift ? "text-[#FF7A1A]" : "text-[#E59A00]"} />
      {nightShort(value)}
    </span>
  );
}

const profileHref = (name: string) => `/profile/${encodeURIComponent(name)}`;

function Stand({ r, place, kind, photo }: { r?: Row; place: 1 | 2 | 3; kind: Kind; photo: string }) {
  const first = place === 1;
  const size = first ? 104 : 78;
  const grow = first ? "flex-[1.2]" : "flex-1";
  if (!r) return <div className={`min-w-0 ${grow}`} />;
  return (
    <Link href={profileHref(r.name)} className={`flex min-w-0 flex-col items-center rounded-3xl py-1 ${grow}`}>
      {first ? <NightIcon name="crown" size={28} className="text-[#E59A00]" /> : <span className="h-[30px]" />}
      <span className="relative mb-3 mt-2 flex justify-center">
        <span data-nodark="" className="flex rounded-full p-[3px]" style={{ background: METALS[place - 1], boxShadow: first ? "0 0 30px rgba(255,194,61,.55)" : "none" }}>
          <span className="flex rounded-full bg-[var(--nt-night)] p-[2px]">
            <NightAvatar name={r.name} size={size} photo={photo} />
          </span>
        </span>
        <span data-nodark="" className="absolute -bottom-[11px] flex h-[26px] w-[26px] rounded-full bg-[var(--nt-night)] p-[2px]">
          <span className="flex h-full w-full items-center justify-center rounded-full text-[13px] font-bold text-[#2B2038]" style={{ background: METALS[place - 1] }}>
            {place}
          </span>
        </span>
      </span>
      <span data-notranslate="" className="max-w-full truncate px-1 py-[3px] text-[15.5px] font-semibold">{r.name}</span>
      <Score value={r.value} kind={kind} />
    </Link>
  );
}

export default function LeaderboardPage() {
  const router = useRouter();
  const { user, username, loading } = useCurrentUser();
  const [photos, setPhotos] = useState<Record<string, string>>({});
  const [kind, setKind] = useState<Kind>("sent");
  const [game, setGame] = useState<Ranking>(GAMES[0]);
  const [period, setPeriod] = useState("Today");
  // every board that was opened stays here, so going back to it shows it at once while it is read again
  const [boards, setBoards] = useState<Record<string, Board>>({});
  const [refresh, setRefresh] = useState(0);
  // 0 until the page runs on the phone: the page is made ahead of time on the server, with another clock
  const [now, setNow] = useState(0);

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  useEffect(() => {
    setNow(Date.now());
    const t = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(t);
  }, []);

  const ranking = kind === "games" ? game : BOARDS[kind];
  const key = kind === "level" ? "level" : `${ranking.id}|${period}`;

  useEffect(() => {
    if (!user || !username) return;
    let cancelled = false;
    load(ranking, period, username)
      .then((res) => !cancelled && setBoards((b) => ({ ...b, [key]: res })))
      .catch((err) => {
        console.error(err);
        // a failed reading never wipes a board that is already on screen
        if (!cancelled) setBoards((b) => (b[key] && !b[key].failed ? b : { ...b, [key]: { rows: [], myPlace: 0, myValue: 0, mySpend: null, failed: true } }));
      });
    return () => {
      cancelled = true;
    };
  }, [user, username, key, refresh]);

  const board = boards[key];
  const rows = board?.rows || [];

  // Profile pictures of everyone on the board (by username, 10 per read), each read once.
  const nameKey = [...rows.map((r) => r.name), username].filter(Boolean).join(",");
  useEffect(() => {
    const want = nameKey.split(",").filter((n) => n && !(n in photos));
    if (!want.length) return;
    let gone = false;
    const chunks: string[][] = [];
    for (let i = 0; i < want.length; i += 10) chunks.push(want.slice(i, i + 10));
    Promise.all(chunks.map((c) => getDocs(query(collection(db, "profiles"), where("username", "in", c))).catch(() => null))).then((snaps) => {
      if (gone) return;
      const got: Record<string, string> = Object.fromEntries(want.map((n) => [n, ""]));
      snaps.forEach((q) => q?.docs.forEach((d) => (got[String(d.get("username") || "")] = photoOf(d))));
      setPhotos((p) => ({ ...p, ...got }));
    });
    return () => {
      gone = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nameKey]);

  const photo = (r?: Row) => (r ? photos[r.name] || r.photoUrl : "");
  const clock =
    kind === "level" ? "All time" : period === "Today" ? (now ? endsIn(kind === "games", now) : "Today") : period === "Yesterday" ? "Ended" : period === "This Week" ? "Last 7 days" : "Last 30 days";
  const again = () => {
    if (boards[key]?.failed) setBoards(({ [key]: _gone, ...rest }) => rest);
    setRefresh((n) => n + 1);
  };

  return (
    <PageShell light pale noTopBar>
      {/* 🌙 Night look, like the app */}
      <div data-night="" data-nodark="" className="nt nt-board min-h-dvh">
        <div className="mx-auto max-w-[520px] pb-9">
          <div className="flex items-center gap-3 px-[18px] pb-3.5 pt-[max(8px,env(safe-area-inset-top))]">
            <NightRound icon="back" label="Back" onClick={() => (window.history.length > 1 ? router.back() : router.push("/me"))} />
            <h1 className="nt-display min-w-0 flex-1 truncate text-[25px] font-extrabold">Leaderboard</h1>
            <span className="flex h-[34px] shrink-0 items-center rounded-full border border-[var(--nt-line)] bg-[var(--nt-surface)] px-[13px] text-[13px] font-medium text-[var(--nt-soft)]">{clock}</span>
          </div>
          <div className="no-scrollbar flex gap-[9px] overflow-x-auto px-[18px]">
            {KINDS.map(([k, label]) => (
              <NightChip key={k} text={label} on={k === kind} onClick={() => setKind(k)} />
            ))}
          </div>
          {kind === "games" && (
            <div className="no-scrollbar mt-2.5 flex gap-2 overflow-x-auto px-[18px]">
              {GAMES.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  aria-pressed={g.id === game.id}
                  onClick={() => setGame(g)}
                  className={`h-8 shrink-0 whitespace-nowrap rounded-full border px-[13px] text-[13px] ${
                    g.id === game.id ? "border-[#8B5CFF]/80 bg-[#8B5CFF]/25 font-semibold" : "border-[var(--nt-line)] font-medium text-[var(--nt-soft)]"
                  }`}
                >
                  {g.title}
                </button>
              ))}
            </div>
          )}
          {kind !== "level" && (
            <div className="mx-[18px] mt-3 flex h-12 gap-1 rounded-full border border-[var(--nt-line)] bg-[var(--nt-surface)] p-1">
              {PERIODS.map(([p, label]) => (
                <button
                  key={p}
                  type="button"
                  aria-pressed={p === period}
                  onClick={() => setPeriod(p)}
                  className={`flex-1 rounded-full text-[14px] ${p === period ? "bg-[var(--nt-raise)] font-semibold shadow" : "font-medium text-[var(--nt-soft)]"}`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}

          {!board ? (
            <div aria-label="Loading" className="space-y-3 px-[18px] pt-7">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="h-14 animate-pulse rounded-full bg-[var(--nt-raise)]" />
              ))}
            </div>
          ) : board.failed ? (
            <NightEmpty title="Could not load this board" text="Check your internet and try again.">
              <button type="button" onClick={again} className={`${NIGHT_SECONDARY} h-11 px-6 text-[14.5px]`}>
                Try again
              </button>
            </NightEmpty>
          ) : rows.length === 0 ? (
            <NightEmpty
              title="The stage is empty"
              text={kind === "sent" ? "No gifts were sent in this time. Send one and stand here first." : kind === "got" ? "No gifts were received in this time." : "No one is on this board yet."}
            />
          ) : (
            <>
              <div className="flex items-start px-3.5 pb-3.5 pt-5">
                <Stand r={rows[1]} place={2} kind={kind} photo={photo(rows[1])} />
                <Stand r={rows[0]} place={1} kind={kind} photo={photo(rows[0])} />
                <Stand r={rows[2]} place={3} kind={kind} photo={photo(rows[2])} />
              </div>
              {username && (
                <Link
                  href={profileHref(username)}
                  data-nodark=""
                  className="mx-[18px] my-1.5 flex items-center rounded-[22px] bg-gradient-to-r from-[#3D7BFF] to-[#8B5CFF] px-3.5 py-2.5 text-white shadow-[0_10px_24px_-8px_#6B5CFF]"
                >
                  <span className="w-[38px] shrink-0 text-[15.5px] font-semibold">{board.myPlace > 0 ? board.myPlace : "–"}</span>
                  <NightAvatar name={username} size={40} photo={photos[username]} />
                  <span className="ml-[13px] min-w-0 flex-1">
                    <span className="block text-[16px] font-semibold">You</span>
                    {board.myPlace === 0 && <span className="block truncate text-[12.5px] opacity-85">Not on the board yet</span>}
                  </span>
                  {board.myPlace > 0 && <Score value={board.myValue} kind={kind} onColor />}
                </Link>
              )}
              {rows.slice(3).map((r) => (
                <Link key={`${r.position}-${r.name}`} href={profileHref(r.name)} className="flex items-center px-8 py-2">
                  <span className="w-8 shrink-0 text-[15px] font-medium text-[var(--nt-soft)]">{r.position}</span>
                  <NightAvatar name={r.name} size={42} photo={photo(r)} />
                  <span data-notranslate="" className="ml-[13px] mr-2 min-w-0 flex-1 truncate text-[16px] font-medium">{r.name}</span>
                  <Score value={r.value} kind={kind} />
                </Link>
              ))}
            </>
          )}

          {board && !board.failed && (
            <div className="flex flex-col items-center px-[26px] py-4 text-center">
              <p className="text-[13px] text-[var(--nt-muted)]">
                {kind === "sent" && "Ranked by gifts sent."}
                {kind === "got" && "Ranked by gifts received."}
                {kind === "level" && "The highest levels on miGlife."}
                {kind === "games" && "Ranked by coins played, the number is wins."}
                {kind === "games" && board.mySpend !== null && ` You played ${board.mySpend.toLocaleString("en-US")} coins (only you see this).`}
              </p>
              <button type="button" onClick={again} className="mt-1.5 flex items-center gap-[7px] rounded-full px-3.5 py-2 text-[14px] font-semibold text-[var(--nt-link)]">
                <NightIcon name="refresh" size={15} />
                Refresh
              </button>
            </div>
          )}
        </div>
      </div>
    </PageShell>
  );
}

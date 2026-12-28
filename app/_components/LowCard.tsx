"use client";

import { useEffect, useRef, useState } from "react";
import { doc, onSnapshot } from "../../lib/cloud";
import { httpsCallable } from "firebase/functions";
import { db, functions } from "../../lib/firebase";

// 🃏 LowCard — every step is a server-side, idempotent Cloud Function
// (startLowCardRound / joinLowCardGame / drawOwnLowCardCard /
// advanceLowCardRound / drawLowCardRound / resolveLowCardTieBreak /
// cancelLowCardNotEnoughPlayers). Like every device in the app's room, the web
// moves the game on when a phase's deadline has passed; the server lets only
// one of those calls through. All chat lines come from the server.

export const LOWCARD_ROOM = "🃏 LowCard Official";
// The − / + steps; any amount from MIN up can also be typed (MAX = 100 crore, keeps the sums safe).
export const LOWCARD_ENTRY_OPTIONS = [200, 500, 1000, 2000, 5000, 10000, 20000, 50000, 100000, 200000, 500000, 1000000];
export const LOWCARD_MIN_ENTRY = 200;
export const LOWCARD_MAX_ENTRY = 1_000_000_000;
const entryOk = (n: number) => Number.isInteger(n) && n >= LOWCARD_MIN_ENTRY && n <= LOWCARD_MAX_ENTRY;
const shortEntry = (n: number) =>
  n >= 1_000_000 && n % 1_000_000 === 0 ? `${n / 1_000_000}M` : n >= 10000 && n % 1000 === 0 ? `${n / 1000}k` : String(n);

const call = (name: string) => httpsCallable(functions, name);
const startCall = call("startLowCardRound");
const joinCall = call("joinLowCardGame");
const drawOwnCall = call("drawOwnLowCardCard");
const advanceCall = call("advanceLowCardRound");
const drawRoundCall = call("drawLowCardRound");
const tieBreakCall = call("resolveLowCardTieBreak");
const cancelCall = call("cancelLowCardNotEnoughPlayers");

type Player = { uid: string; username: string };

export type LowCardState = {
  running: boolean;
  phase: string;
  round: number;
  gameRound: number;
  entryCost: number;
  pot: number;
  players: Player[];
  cards: Record<string, string>;
  tieBreakActive: boolean;
  tieCandidates: string[];
  tieDrawn: string[];
  secondsLeft: number;
  busy: boolean;
  start: (entry: number) => void;
  join: () => void;
  draw: () => void;
};

// roomId = the official LowCard room, or any room where LowCard Bot was
// switched on with /bot lowcard (null = no LowCard here).
export function useLowCard(roomId: string | null, uid: string | undefined, note: (t: string) => void): LowCardState | null {
  const enabled = !!roomId;
  const [g, setG] = useState({
    running: false,
    phase: "IDLE",
    phaseEndsAt: 0,
    round: 0,
    gameRound: 1,
    entryCost: 200,
    pot: 0,
    players: [] as Player[],
    cards: {} as Record<string, string>,
    tieBreakActive: false,
    tieCandidates: [] as string[],
    tieDrawn: [] as string[],
  });
  const [now, setNow] = useState(Date.now());
  const [busy, setBusy] = useState(false);
  const lastDrive = useRef(0);
  const noteRef = useRef(note);
  noteRef.current = note;

  // The game document.
  useEffect(() => {
    if (!roomId || !uid) return;
    return onSnapshot(doc(db, "room_game", roomId), (d) => {
      if (!d.exists()) {
        setG((prev) => ({ ...prev, running: false, phase: "IDLE" }));
        return;
      }
      const phase = String(d.get("phase") || "IDLE");
      const rawPlayers = d.get("players");
      const seen = new Set<string>();
      const players: Player[] = Array.isArray(rawPlayers)
        ? rawPlayers
            .filter((m: any) => m && m.uid && !seen.has(m.uid) && seen.add(m.uid))
            .map((m: any) => ({ uid: String(m.uid), username: String(m.username || "") }))
        : [];
      const rawCards = (d.get("cards") || {}) as Record<string, any>;
      const tb = (d.get("tieBreak") || {}) as Record<string, any>;
      setG((prev) => ({
        running: d.get("gameRunning") === true,
        phase,
        phaseEndsAt: Number(d.get("phaseEndsAt") || 0),
        round: Number(d.get("roundNumber") || 0),
        gameRound: phase === "JOINING" ? 1 : Number(d.get("gameRound") || prev.gameRound),
        entryCost: Number(d.get("entryCost") || 200),
        pot: Number(d.get("totalPot") || 0),
        players,
        cards: Object.fromEntries(
          Object.entries(rawCards)
            .filter(([, v]) => v && v.rank && v.suit)
            .map(([k, v]) => [k, `${v.rank}${v.suit}`])
        ),
        tieBreakActive: tb.active === true,
        tieCandidates: Array.isArray(tb.candidateUids) ? tb.candidateUids.map(String) : [],
        tieDrawn: Object.keys((tb.cards || {}) as Record<string, unknown>),
      }));
    });
  }, [roomId, uid]);

  // Countdown + move the game on once a deadline has passed (same checks as
  // the app's rescue watcher; the server accepts each step only once).
  useEffect(() => {
    if (!enabled) return;
    const t = setInterval(() => {
      const n = Date.now();
      setNow(n);
      if (!g.running || g.round <= 0 || g.phaseEndsAt <= 0 || document.visibilityState !== "visible") return;
      if (n - lastDrive.current < 1500) return;
      const stuck = n - g.phaseEndsAt;
      const args = { roomId, roundNumber: g.round };

      if (g.phase === "JOINING" && stuck >= 1000 && stuck <= 150_000 && g.players.length < 2) {
        lastDrive.current = n;
        cancelCall(args).catch(() => {});
      } else if (
        ((g.phase === "JOINING" && g.players.length >= 2) || g.phase === "COUNTDOWN") &&
        stuck >= 0 &&
        stuck <= 150_000
      ) {
        lastDrive.current = n;
        advanceCall(args).catch(() => {});
      } else if (g.phase === "DRAWING" && stuck >= 3500 && stuck <= 150_000) {
        lastDrive.current = n;
        (g.tieBreakActive ? tieBreakCall : drawRoundCall)({ ...args, gameRound: g.gameRound }).catch(() => {});
      }
    }, 500);
    return () => clearInterval(t);
  }, [enabled, roomId, g]);

  if (!enabled) return null;

  const run = (p: Promise<unknown>, fallback: string) => {
    setBusy(true);
    p.catch((err: any) => noteRef.current(`LowCard Bot: ${err?.message || fallback}`)).finally(() => setBusy(false));
  };

  const left = g.phaseEndsAt - now;
  const joined = g.players.some((p) => p.uid === uid);

  return {
    ...g,
    secondsLeft: g.running && left > 0 ? Math.ceil(left / 1000) : 0,
    busy,
    start: (entry: number) => {
      if (busy) return;
      setBusy(true);
      startCall({ entryCost: entry, roomId })
        .then(({ data }: any) => {
          if (data?.claimed !== true) noteRef.current("LowCard Bot: A game is already running.");
        })
        .catch((err: any) =>
          noteRef.current(`LowCard Bot: Could not start the game. ${err?.message || "Please try again."}`)
        )
        .finally(() => setBusy(false));
    },
    join: () => {
      if (busy || !g.running || g.phase !== "JOINING" || joined) return;
      run(joinCall({ roomId, operationId: crypto.randomUUID() }), "Could not join. Please try again.");
    },
    draw: () => {
      if (!uid || !g.running || g.phase !== "DRAWING") return;
      if (g.tieBreakActive) {
        if (!g.tieCandidates.includes(uid) || g.tieDrawn.includes(uid)) return;
      } else if (g.cards[uid] || !joined) {
        return;
      }
      drawOwnCall({ roomId, roundNumber: g.round, gameRound: g.gameRound }).catch(() => {});
    },
  };
}

// Chat commands in the LowCard room. True = handled (not posted as chat).
export function lowCardHandleCommand(
  state: LowCardState,
  clean: string,
  note: (t: string) => void,
  defaultEntry: number
): boolean {
  const lower = clean.trim().toLowerCase();
  if (lower === "!start") {
    state.start(defaultEntry);
    return true;
  }
  if (lower.startsWith("!start ")) {
    const amount = Number(lower.slice(7).trim());
    if (entryOk(amount)) state.start(amount);
    else note("LowCard Bot: Entry must be at least 200 coins.");
    return true;
  }
  if (lower === "!j" || lower === "!join") {
    state.join();
    return true;
  }
  if (lower === "!d" || lower === "!draw") {
    state.draw();
    return true;
  }
  if (lower === "!help") {
    note("LowCard Bot: !start [200 or more] · !j join · !d draw your card · lowest card each round is out");
    return true;
  }
  return false;
}

// 🃏 LowCard box (simple, like the app): the time left and three round buttons —
// START, JOIN, DRAW. Only the one that can be used now is coloured.
function LcRoundButton({ label, on, fill, ink, onClick }: { label: string; on: boolean; fill: string; ink: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!on}
      className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-full text-[11px] font-black"
      style={on ? { background: fill, color: ink, boxShadow: `0 3px 10px ${fill}80` } : { background: "var(--nt-raise)", color: "var(--nt-soft)", opacity: 0.6 }}
    >
      {label}
    </button>
  );
}

function LcStepKey({ label, name, to, onPick }: { label: string; name: string; to: number | undefined; onPick: (v: number) => void }) {
  return (
    <button
      type="button"
      aria-label={name}
      disabled={to === undefined}
      onClick={() => to !== undefined && onPick(to)}
      className="flex h-[30px] w-[30px] items-center justify-center rounded-full bg-[var(--nt-surface)] text-[17px] font-bold text-[var(--nt-ink)] disabled:opacity-30"
    >
      {label}
    </button>
  );
}

export function LowCardBox({ state, uid }: { state: LowCardState; uid: string }) {
  // entry fee for START: − / + steps through LOWCARD_ENTRY_OPTIONS, a tap on the number types any amount
  const [entry, setEntry] = useState(200);
  const [typing, setTyping] = useState<string | null>(null);
  const lower = [...LOWCARD_ENTRY_OPTIONS].reverse().find((v) => v < entry);
  const higher = LOWCARD_ENTRY_OPTIONS.find((v) => v > entry);
  const canStart = !state.running && !state.busy && typing === null;
  const joined = state.players.some((p) => p.uid === uid);
  const inTie = state.tieBreakActive && state.tieCandidates.includes(uid);
  const canJoin = state.running && state.phase === "JOINING" && !joined && !state.busy;
  const canDraw =
    state.running &&
    state.phase === "DRAWING" &&
    (state.tieBreakActive ? inTie && !state.tieDrawn.includes(uid) : joined && !state.cards[uid]);

  return (
    <div className="px-[7px] py-1">
      <div className="nt flex items-center gap-[10px] rounded-[18px] border border-[var(--nt-line)] bg-[var(--nt-surface)] px-3 py-[7px]">
        {/* between games: the entry fee for START; in a game: the time left */}
        {!state.running ? (
          <span className="flex flex-1">
            <span className="flex items-center rounded-full bg-[var(--nt-raise)] p-[3px]">
              <LcStepKey label="−" name="Lower entry fee" to={lower} onPick={setEntry} />
              <button type="button" onClick={() => setTyping(String(entry))} aria-label="Type the entry fee" className="min-w-[46px] px-1 py-1.5 text-center text-[13px] font-black text-[var(--nt-ink)]">
                {shortEntry(entry)}
              </button>
              <LcStepKey label="+" name="Raise entry fee" to={higher} onPick={setEntry} />
            </span>
          </span>
        ) : (
          <span
            className="flex-1 whitespace-nowrap text-[13px] font-bold"
            style={{ color: state.secondsLeft >= 1 && state.secondsLeft <= 5 ? "#DC3C3D" : "var(--nt-soft)" }}
          >
            {/* while joining is open the entry fee is shown: a tap on JOIN pays it */}
            {state.secondsLeft > 0 ? `⏱️ ${state.secondsLeft}s${state.phase === "JOINING" ? ` · ${shortEntry(state.entryCost)}` : ""}` : ""}
          </span>
        )}
        <LcRoundButton label="START" on={canStart} fill="#16A34A" ink="#FFFFFF" onClick={() => state.start(entry)} />
        <LcRoundButton label="JOIN" on={canJoin} fill="#FFB300" ink="#3E2723" onClick={state.join} />
        <LcRoundButton label="DRAW" on={canDraw} fill="#EC4899" ink="#FFFFFF" onClick={state.draw} />
      </div>
      {!state.running && typing !== null && (
        <form
          className="nt mt-1 flex items-center gap-2 rounded-[18px] border border-[var(--nt-line)] bg-[var(--nt-surface)] px-3 py-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!entryOk(Number(typing))) return;
            setEntry(Number(typing));
            setTyping(null);
          }}
        >
          <input
            autoFocus
            inputMode="numeric"
            aria-label="Entry fee"
            placeholder="200 or more"
            value={typing}
            onChange={(e) => setTyping(e.target.value.replace(/\D/g, "").slice(0, 10))}
            className="min-w-0 flex-1 rounded-full border bg-[var(--nt-raise)] px-3 py-1.5 text-[13px] font-bold text-[var(--nt-ink)] outline-none"
            style={{ borderColor: entryOk(Number(typing)) ? "var(--nt-line)" : "#DC3C3D" }}
          />
          <button type="submit" disabled={!entryOk(Number(typing))} className="rounded-full bg-[#16A34A] px-4 py-1.5 text-[12px] font-black text-white disabled:opacity-40">
            OK
          </button>
          <button type="button" onClick={() => setTyping(null)} className="px-2 text-[12px] font-bold text-[var(--nt-soft)]">
            Cancel
          </button>
        </form>
      )}
    </div>
  );
}

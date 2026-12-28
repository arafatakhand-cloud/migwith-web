"use client";

import { useEffect, useState } from "react";
import { doc, onSnapshot } from "../../../lib/cloud";
import { httpsCallable } from "../../../lib/functions";
import { db, functions } from "../../../lib/firebase";
import { useFounderPerms } from "../../../lib/founder";
import { FounderShell, card } from "../_Shell";

// 🛑 Game stop (miglife only). ON: no game, join, bet or room bot can start for anyone —
// on the web and in the phone app — and the House Bots switch is turned off. OFF: the
// games open again and House Bots go back to the setting they had before.
// Server: secretSetGameControl. Games already running finish on their own.
const setGameControl = httpsCallable<{ paused: boolean }, { paused: boolean }>(functions, "secretSetGameControl");

export default function GameStopPage() {
  const f = useFounderPerms();
  const allowed = f.isMigwith;
  const [paused, setPaused] = useState<boolean | null>(null);
  const [by, setBy] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    if (!allowed) return;
    return onSnapshot(
      doc(db, "app_settings", "game_control"),
      (d) => {
        setPaused(d.exists() && d.get("paused") === true);
        setBy(String(d.get("pausedBy") || ""));
      },
      () => setPaused(false)
    );
  }, [allowed]);

  const set = async (next: boolean) => {
    setBusy(true);
    setMsg("");
    try {
      await setGameControl({ paused: next });
      setMsg(next ? "🛑 All games and bots are stopped for everyone." : "✅ Games are open again.");
    } catch (e) {
      setMsg((e as { message?: string })?.message || "Could not change it.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <FounderShell title="🛑 Game Stop" allowed={allowed} loaded={f.loaded}>
      <div className={`${card} space-y-4`}>
        <div className="rounded-2xl bg-[#F2F4F7] p-4 text-center">
          <p className="text-sm text-[#5B6B8C]">Status</p>
          <p className={`mt-1 text-xl font-black ${paused ? "text-[#B91C1C]" : "text-[#15803D]"}`}>
            {paused === null ? "…" : paused ? "🛑 Games STOPPED" : "🟢 Games open"}
          </p>
          {paused && by && <p className="mt-1 text-xs text-[#6B7280]">Stopped by {by}</p>}
        </div>
        <p className="text-xs text-[#5B6B8C]">
          While stopped: no Luxury Bet, LowCard, Cricket, Teen Patti, Ludo, Royale, 29, Trivia, Horse, Liar or room bot can start, and nobody can join or bet. House Bots are turned off too. Games that are already running finish on their own.
        </p>
        {paused ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => void set(false)}
            className="h-12 w-full rounded-full bg-[#15803D] text-[15px] font-bold text-white disabled:opacity-50"
          >
            {busy ? "…" : "▶ Open games again"}
          </button>
        ) : (
          <button
            type="button"
            disabled={busy || paused === null}
            onClick={() => void set(true)}
            className="h-12 w-full rounded-full bg-[#EF4444] text-[15px] font-bold text-white disabled:opacity-50"
          >
            {busy ? "…" : "🛑 Stop all games & bots"}
          </button>
        )}
        {msg && <p className="text-center text-sm font-semibold text-[#0B2A5B]">{msg}</p>}
      </div>
    </FounderShell>
  );
}

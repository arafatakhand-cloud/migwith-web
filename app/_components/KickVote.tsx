"use client";

// 🗳️ Public Kick (vote kick) of a public room — the same as the app's KickVoteBanner.
// The 5-votes-in-60-seconds rule is decided on the server (voteKick function); the
// running votes are read from room_votekicks/{room}/votes.
import { useEffect, useRef, useState } from "react";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { db, functions } from "../../lib/firebase";
import { serverNow } from "../../lib/serverTime";

const voteKickFn = httpsCallable<{ roomId: string; action: string; target: string }, unknown>(functions, "voteKick");

/** Start a vote against somebody, or add my vote to the running one. "" or an error message. */
export async function sendKickVote(roomId: string, target: string): Promise<string> {
  try {
    await voteKickFn({ roomId, action: "vote", target });
    return "";
  } catch (e: any) {
    return e?.message || "Could not send your vote.";
  }
}

type Vote = { target: string; startedBy: string; voters: string[]; needed: number; expiresAt: number };

export function KickVoteBanner({ room, uid, myName, onVote }: { room: string; uid: string; myName: string; onVote: (target: string) => void }) {
  const [votes, setVotes] = useState<Vote[]>([]);
  const [now, setNow] = useState(() => serverNow());
  const finalized = useRef(new Set<string>());

  useEffect(
    () =>
      onSnapshot(
        query(collection(db, "room_votekicks", room, "votes"), where("status", "==", "open")),
        (snap) => {
          setNow(serverNow());
          setVotes(
            snap.docs
              .map((d) => ({
                target: String(d.get("target") || ""),
                startedBy: String(d.get("startedByName") || ""),
                voters: ((d.get("voters") as unknown[]) || []).map(String),
                needed: Number(d.get("needed") || 5),
                expiresAt: Number(d.get("expiresAtMillis") || 0),
              }))
              .filter((v) => v.target)
          );
        },
        () => setVotes([])
      ),
    [room]
  );

  // the seconds tick only while a vote is running
  useEffect(() => {
    if (!votes.length) return;
    const t = setInterval(() => setNow(serverNow()), 1000);
    return () => clearInterval(t);
  }, [votes.length]);

  // ⏱ time is up: one of the phones / browsers tells the server, a little apart from each other
  useEffect(() => {
    votes.forEach((v) => {
      const key = `${v.target.toLowerCase()}@${v.expiresAt}`;
      if (now <= v.expiresAt + 800 || finalized.current.has(key)) return;
      finalized.current.add(key);
      setTimeout(() => {
        voteKickFn({ roomId: room, action: "finalize", target: v.target }).catch(() => {});
      }, Math.random() * 2500);
    });
  }, [votes, now, room]);

  const running = votes.filter((v) => v.expiresAt > now);
  if (!running.length) return null;
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-20 space-y-1.5 px-2.5 py-1.5">
      {running.map((v) => {
        const left = Math.ceil(Math.min(60_000, v.expiresAt - now) / 1000);
        const iAmTarget = v.target.toLowerCase() === myName.toLowerCase();
        return (
          <div key={v.target} className="pointer-events-auto flex items-center gap-2.5 rounded-[14px] bg-[#15385C] px-3 py-2 text-white shadow-lg">
            <span className="text-[22px]">🗳️</span>
            <span className="min-w-0 flex-1">
              <span data-notranslate className="block truncate text-sm font-bold">
                {iAmTarget ? "A vote to kick YOU is running" : `Kick ${v.target}?`}
              </span>
              <span className="block truncate text-[11px] text-[#B9C6DE]">
                {Math.max(0, v.needed - v.voters.length)} more votes needed, {left}s remaining · started by {v.startedBy}
              </span>
            </span>
            {iAmTarget ? null : v.voters.includes(uid) ? (
              <span className="text-[13px] font-bold text-[#7CE0A0]">Voted ✓</span>
            ) : (
              <button type="button" onClick={() => onVote(v.target)} className="rounded-[10px] bg-[#FFC84A] px-4 py-2 text-sm font-extrabold text-[#15385C]">
                Vote
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}

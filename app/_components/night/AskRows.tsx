"use client";

// 🌙 Friend requests (to me, then the ones I sent), and the note after an action.
import { useEffect, useState } from "react";
import type { FriendRequests } from "../../../lib/friends";
import { NIGHT_PRIMARY, NIGHT_SECONDARY, NightIcon, NightPersonRow } from "./parts";

export function nightAgo(at: number): string {
  if (!at) return "";
  const m = Math.floor((Date.now() - at) / 60000);
  if (m < 1) return "now";
  if (m < 60) return `${m}m`;
  if (m < 1440) return `${Math.floor(m / 60)}h`;
  if (m < 10080) return `${Math.floor(m / 1440)}d`;
  return new Date(at).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

/** Run one friend action: the button waits, then a note says what happened. */
export function useAskActions() {
  const [busy, setBusy] = useState<string[]>([]);
  const [note, setNote] = useState<{ text: string; bad: boolean } | null>(null);
  useEffect(() => {
    if (!note) return;
    const t = window.setTimeout(() => setNote(null), 5000);
    return () => window.clearTimeout(t);
  }, [note]);
  const run = async (name: string, fn: () => Promise<unknown>, ok: string) => {
    const k = name.toLowerCase();
    if (busy.includes(k)) return;
    setBusy((b) => [...b, k]);
    try {
      await fn();
      setNote({ text: ok, bad: false });
    } catch (e) {
      setNote({ text: (e as { message?: string })?.message || "Something went wrong.", bad: true });
    } finally {
      setBusy((b) => b.filter((x) => x !== k));
    }
  };
  return { isBusy: (name: string) => busy.includes(name.toLowerCase()), run, note };
}
export type AskActions = ReturnType<typeof useAskActions>;

export function AskNote({ act }: { act: AskActions }) {
  if (!act.note) return null;
  return (
    <div className={`mx-[18px] mb-2 flex items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-[14px] font-medium ${act.note.bad ? "bg-[#FF6B81]/15" : "bg-[#2EE59D]/15"}`}>
      <NightIcon name={act.note.bad ? "info" : "check"} size={17} className={act.note.bad ? "text-[var(--nt-error)]" : "text-[#22C98A]"} />
      <span className="min-w-0 flex-1">{act.note.text}</span>
    </div>
  );
}

const title = "px-5 pb-1 pt-4 text-[14px] font-semibold";
const profile = (n: string) => `/profile/${encodeURIComponent(n)}`;

export function AskRows({ fr, act }: { fr: FriendRequests; act: AskActions }) {
  return (
    <>
      {fr.incoming.length > 0 && <p className={`${title} text-[#E0660A]`}>Friend requests</p>}
      {fr.incoming.map((r) => (
        <NightPersonRow
          key={r.id}
          name={r.from}
          href={profile(r.from)}
          line={`Wants to be your friend${r.createdAtMs ? ` · ${nightAgo(r.createdAtMs)}` : ""}`}
          end={
            <span className="flex gap-2">
              <button type="button" data-nodark="" disabled={act.isBusy(r.from)} onClick={() => act.run(r.from, () => fr.accept(r), `You and ${r.from} are friends now.`)} className={`${NIGHT_PRIMARY} h-[38px] px-4 text-[14px]`}>
                {act.isBusy(r.from) ? "…" : "Accept"}
              </button>
              <button type="button" aria-label="Decline" disabled={act.isBusy(r.from)} onClick={() => act.run(r.from, () => fr.decline(r), `Declined ${r.from}'s friend request.`)} className={`${NIGHT_SECONDARY} h-[38px] w-[38px]`}>
                <NightIcon name="close" size={17} />
              </button>
            </span>
          }
        />
      ))}
      {fr.sent.length > 0 && <p className={`${title} text-[var(--nt-muted)]`}>Sent requests</p>}
      {fr.sent.map((r) => (
        <NightPersonRow
          key={r.id}
          name={r.to}
          href={profile(r.to)}
          line={`Waiting for an answer${r.createdAtMs ? ` · ${nightAgo(r.createdAtMs)}` : ""}`}
          end={
            <button type="button" disabled={act.isBusy(r.to)} onClick={() => act.run(r.to, () => fr.cancel(r), `Cancelled your request to ${r.to}.`)} className={`${NIGHT_SECONDARY} h-[38px] px-4 text-[14px]`}>
              {act.isBusy(r.to) ? "…" : "Cancel"}
            </button>
          }
        />
      ))}
    </>
  );
}

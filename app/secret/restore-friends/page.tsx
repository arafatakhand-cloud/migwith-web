"use client";

import { useState } from "react";
import { httpsCallable } from "../../../lib/functions";
import { functions } from "../../../lib/firebase";
import { useFounderPerms } from "../../../lib/founder";
import { FounderShell, card } from "../_Shell";

// 🤝 Restore Friends (miGlife only) — the same as the app: rebuilds lost friendships from the
// unfriend logs and "accepted your friend request" alerts. Preview first, then restore.
type Res = {
  restore?: number; fromLogs?: number; fromAlerts?: number; alreadyFriends?: number; removedOnPurpose?: number; missingUser?: number;
  written?: number; examples?: unknown[]; diag?: Record<string, unknown>;
};
const restoreFriends = httpsCallable<{ dryRun: boolean }, Res>(functions, "restoreFriends", { timeout: 540_000 });
const n = (v: unknown) => Number(v || 0).toLocaleString("en-US");

export default function RestoreFriendsPage() {
  const f = useFounderPerms();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [preview, setPreview] = useState<Res | null>(null);
  const [armed, setArmed] = useState(false);

  const run = async (dryRun: boolean) => {
    setBusy(true);
    setMsg("");
    try {
      const { data } = await restoreFriends({ dryRun });
      if (dryRun) setPreview(data);
      else {
        setMsg(`✅ Restored ${n(data.written)} friendships.`);
        setPreview(null);
      }
    } catch (e: any) {
      setMsg("❌ " + (e?.message || "Something went wrong."));
    } finally {
      setBusy(false);
      setArmed(false);
    }
  };
  const d = preview?.diag;

  return (
    <FounderShell title="🤝 Restore Friends" allowed={f.isMigwith} loaded={f.loaded}>
      <div className={`${card} space-y-3`}>
        <p className="text-[13px] text-[#5B6B8C]">
          Finds friendships that disappeared (from the unfriend log and the &quot;accepted your friend request&quot; alerts) and puts them back. Pairs where someone removed the other on purpose, deleted accounts and pairs that are already friends are skipped. Press Preview first.
        </p>
        <button type="button" disabled={busy} onClick={() => run(true)} className="w-full rounded-xl bg-[#0B1F3A] py-3 font-extrabold text-white disabled:opacity-60">
          {busy ? "Working… (can take a few minutes)" : "🔍 Preview"}
        </button>
        {d && (
          <p data-notranslate className="whitespace-pre-line text-xs text-[#133552]">
            {`🔍 Diagnosis\nAll friend requests: ${d.allFriendRequests} · accepted: ${d.allAccepted}\nMy ID: ${d.myName} · my friends (exact): ${d.myAcceptedExact} · (any case): ${d.myAcceptedAnyCase}\nMy friends with a profile: ${d.myFriendProfiles}\nFriendships: ${d.friendships} · unfriend logs: ${d.unfriendLogs} · accepted alerts: ${d.acceptedAlerts}\nFull Reset (friends): ${d.fullResetFriendsAt}\nLast restore: ${d.lastRestore}`}
          </p>
        )}
        {preview && (
          <>
            <p className="whitespace-pre-line text-[13px] font-bold text-[#0B2A5B]">
              {`Will restore: ${n(preview.restore)} friendships\n  from unfriend log: ${n(preview.fromLogs)} · from alerts: ${n(preview.fromAlerts)}\nSkipped — already friends: ${n(preview.alreadyFriends)}, removed on purpose: ${n(preview.removedOnPurpose)}, account gone: ${n(preview.missingUser)}`}
            </p>
            {!!preview.examples?.length && <p data-notranslate className="whitespace-pre-line text-xs text-[#5B6B8C]">{preview.examples.map(String).join("\n")}</p>}
            {Number(preview.restore || 0) > 0 && (
              <button type="button" disabled={busy} onClick={() => (armed ? run(false) : setArmed(true))} className="w-full rounded-xl bg-[#0E9F6E] py-3 font-extrabold text-white disabled:opacity-60">
                {armed ? `Tap again: restore ${n(preview.restore)} friendships (nobody gets an alert)` : `🤝 Restore ${n(preview.restore)} friendships`}
              </button>
            )}
          </>
        )}
        {msg && <p className="text-sm font-bold text-[#133552]">{msg}</p>}
      </div>
    </FounderShell>
  );
}

"use client";

import { useState } from "react";
import { httpsCallable } from "../../../lib/functions";
import { functions } from "../../../lib/firebase";
import { useFounderPerms } from "../../../lib/founder";
import { FounderShell, card } from "../_Shell";

// 🔤 Bad IDs (miGlife only) — the same as the app: a MIG ID must start with a letter; this
// finds the old ones and disables them (suspended + sign-in off). Preview first.
type Res = { scanned?: number; found?: number; alreadyDisabled?: number; disabled?: number; names?: unknown[] };
const badIdSweep = httpsCallable<{ dryRun: boolean }, Res>(functions, "badIdSweep", { timeout: 540_000 });
const n = (v: unknown) => Number(v || 0).toLocaleString("en-US");

export default function BadIdsPage() {
  const f = useFounderPerms();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [preview, setPreview] = useState<Res | null>(null);
  const [armed, setArmed] = useState(false);

  const run = async (dryRun: boolean) => {
    setBusy(true);
    setMsg("");
    try {
      const { data } = await badIdSweep({ dryRun });
      if (dryRun) setPreview(data);
      else {
        setMsg(`✅ Disabled ${n(data.disabled)} IDs.`);
        setPreview(null);
      }
    } catch (e: any) {
      setMsg("❌ " + (e?.message || "Something went wrong."));
    } finally {
      setBusy(false);
      setArmed(false);
    }
  };

  return (
    <FounderShell title="🔤 Bad IDs" allowed={f.isMigwith} loaded={f.loaded}>
      <div className={`${card} space-y-3`}>
        <p className="text-[13px] text-[#5B6B8C]">
          A MIG ID must start with a letter (a-z). New IDs like &quot;..hi&quot;, &quot;1abc&quot; or &quot;_x&quot; can&apos;t be made any more. This finds the old ones and disables them (suspended, can&apos;t sign in). Press Preview first.
        </p>
        <button type="button" disabled={busy} onClick={() => run(true)} className="w-full rounded-xl bg-[#0B1F3A] py-3 font-extrabold text-white disabled:opacity-60">
          {busy ? "Working…" : "🔍 Preview"}
        </button>
        {preview && (
          <>
            <p className="whitespace-pre-line text-[13px] font-bold text-[#0B2A5B]">{`Checked: ${n(preview.scanned)} IDs\nBad IDs to disable: ${n(preview.found)}\nAlready disabled: ${n(preview.alreadyDisabled)}`}</p>
            {!!preview.names?.length && <p data-notranslate className="text-[13px] text-[#B91C1C]">{preview.names.map(String).join("   ")}</p>}
            {Number(preview.found || 0) > 0 && (
              <button type="button" disabled={busy} onClick={() => (armed ? run(false) : setArmed(true))} className="w-full rounded-xl bg-[#B91C1C] py-3 font-extrabold text-white disabled:opacity-60">
                {armed ? `Tap again: disable ${n(preview.found)} IDs (they can't sign in)` : `⛔ Disable ${n(preview.found)} IDs`}
              </button>
            )}
          </>
        )}
        {msg && <p className="text-sm font-bold text-[#133552]">{msg}</p>}
      </div>
    </FounderShell>
  );
}

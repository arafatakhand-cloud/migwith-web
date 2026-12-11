"use client";

import { useEffect, useState } from "react";
import { httpsCallable } from "firebase/functions";
import { functions } from "../../lib/firebase";

// 🎉 Launch Bonus: asks the server once per sign-in. Shows only on the claim day
// for IDs that can still claim; the server checks phone / email / IP (one per person).
type Status = { show?: boolean; amount?: number };
type Claim = { ok?: boolean; amount?: number; message?: string };
const launchBonus = httpsCallable<Record<string, unknown>, Status & Claim>(functions, "launchBonus");
const fmt = (n: number) => n.toLocaleString("en-US");

export function LaunchBonusPopup({ uid }: { uid: string }) {
  const [amount, setAmount] = useState(0);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    let alive = true;
    setOpen(false);
    setResult(null);
    launchBonus({ action: "status" })
      .then((r) => {
        if (alive && r.data.show && (r.data.amount || 0) > 0) {
          setAmount(r.data.amount || 0);
          setOpen(true);
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [uid]);

  if (!open) return null;

  const claim = async () => {
    setBusy(true);
    try {
      const r = await launchBonus({ action: "claim", web: true });
      if (r.data.ok) setResult({ ok: true, text: `${fmt(r.data.amount || amount)} coins added! Enjoy the launch 🎉` });
      else setResult({ ok: false, text: r.data.message || "Could not claim the bonus." });
    } catch (e) {
      const t = e instanceof Error ? e.message : "";
      setResult({ ok: false, text: t && !t.startsWith("internal") ? t : "Could not claim the bonus. Please try again." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center bg-black/45 px-4" onClick={() => !busy && setOpen(false)}>
      <div className="w-full max-w-[340px] overflow-hidden rounded-[22px] bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="bg-gradient-to-br from-[#FFB86B] to-[#FF7A59] px-4 py-5 text-center text-white">
          <div className="text-[42px] leading-none">🎉</div>
          <div className="mt-1 text-[22px] font-extrabold">Launch Bonus</div>
          <div className="text-[13px] opacity-95">miGlife starts today — thank you for being here!</div>
        </div>
        <div className="p-[18px] text-center">
          {!result ? (
            <>
              <div className="text-[32px] font-extrabold text-[#C2410C]">🪙 {fmt(amount)}</div>
              <div className="mb-3.5 mt-1.5 text-xs text-[#8A6A55]">One bonus per person · Today only</div>
              <button
                type="button"
                disabled={busy}
                onClick={claim}
                className="w-full rounded-[14px] bg-[#FF7A59] py-3 text-base font-extrabold text-white disabled:opacity-60"
              >
                {busy ? "Claiming…" : "Claim now"}
              </button>
              <button type="button" disabled={busy} onClick={() => setOpen(false)} className="mt-2.5 text-[13px] text-[#999]">
                Later
              </button>
            </>
          ) : (
            <>
              <div className="text-[34px]">{result.ok ? "✅" : "🔒"}</div>
              <p className={`my-2 text-[15px] font-bold ${result.ok ? "text-[#166534]" : "text-[#9A3412]"}`}>{result.text}</p>
              <button type="button" onClick={() => setOpen(false)} className="w-full rounded-[14px] bg-[#3B2A1E] py-2.5 font-bold text-white">
                OK
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

"use client";

import { onAuthStateChanged } from "../../lib/auth";
import { httpsCallable } from "../../lib/functions";
import { useEffect, useState } from "react";
import { auth, functions } from "../../lib/firebase";

/*
 * 🔐 Staff 2-step verification (miglife 2026-12-03), same as the app (StaffMfa.kt).
 *
 * Admin, Staff, Country Representatives and Founders use an authenticator app (Google Authenticator …):
 *  - Settings › Security › 2-step verification: turn it on (add the key to the app,
 *    type its 6-digit code, keep the 8 backup codes)
 *  - those roles can only be given to someone who has it on (the server checks)
 *  - when miGlife switches it on (app_settings/security.staffMfa), staff / founder
 *    tools ask for a code every 12 hours (StaffCheckGate)
 * The secret stays on the server (staffMfa Cloud Function).
 */

type Status = { required?: boolean; enabled?: boolean; enforced?: boolean; verified?: boolean; backupLeft?: number };
const call = httpsCallable<Record<string, unknown>, Record<string, unknown>>(functions, "staffMfa");
const mfa = async (args: Record<string, unknown>) => (await call(args)).data || {};
const errText = (e: unknown) => (e as { message?: string })?.message || "Something went wrong. Try again.";

function CodeBox({ value, onChange, hint = "6-digit code" }: { value: string; onChange: (v: string) => void; hint?: string }) {
  return (
    <input
      value={value}
      onChange={(e) => onChange(e.target.value.replace(/[^0-9A-Za-z-]/g, "").slice(0, 11))}
      inputMode="numeric"
      autoComplete="one-time-code"
      placeholder={hint}
      className="w-full rounded-2xl border-2 border-[#2563EB] bg-white py-3 text-center text-[24px] font-black tracking-[0.3em] text-[#0F1D3A] outline-none placeholder:text-[15px] placeholder:font-normal placeholder:tracking-normal placeholder:text-[#9AA6BF]"
    />
  );
}
const btn = "mt-2.5 w-full rounded-xl py-3 text-[15px] font-bold text-white disabled:bg-[#9CA3AF]";

function Sheet({ title, children, onClose }: { title: string; children: React.ReactNode; onClose?: () => void }) {
  return (
    <div className="fixed inset-0 z-[400] flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div className="max-h-[90vh] w-full max-w-sm overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center">
          <h2 className="flex-1 text-[18px] font-black text-[#0F1D3A]">{title}</h2>
          {onClose && (
            <button type="button" onClick={onClose} className="text-[14px] font-bold text-[#6B7FA6]">
              Close
            </button>
          )}
        </div>
        {children}
      </div>
    </div>
  );
}

/** Settings › Security › 2-step verification. */
/** Settings shows the 2-step row only to staff / admin / founders, or to someone who already
 *  turned it on (so they can turn it off). Everyone else never sees it. */
export async function staffMfaRowWanted(): Promise<boolean> {
  try {
    const st = (await call({ action: "status" })).data || {};
    return st.required === true || st.enabled === true;
  } catch {
    return false;
  }
}

export function StaffMfaDialog({ onClose }: { onClose: () => void }) {
  const [st, setSt] = useState<Status | null>(null);
  const [setup, setSetup] = useState<{ secret: string; uri: string } | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [backup, setBackup] = useState<string[]>([]);
  const refresh = () => mfa({ action: "status" }).then((r) => setSt(r as Status)).catch((e) => (setErr(errText(e)), setSt({})));
  useEffect(() => {
    void refresh();
  }, []);
  const run = async (args: Record<string, unknown>, ok: (r: Record<string, unknown>) => void) => {
    setBusy(true);
    setErr("");
    try {
      ok(await mfa(args));
    } catch (e) {
      setErr(errText(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet title="🔐 2-step verification" onClose={backup.length ? undefined : onClose}>
      {!st ? (
        <p className="text-[#6B7FA6]">Loading…</p>
      ) : backup.length ? (
        <>
          <p className="font-bold text-[#16A34A]">✓ 2-step verification is on.</p>
          <p className="mt-2 text-[13px] text-[#0F1D3A]">Keep these backup codes somewhere safe (not in chat). Each one works once if you lose your phone:</p>
          <pre className="mt-2 rounded-xl bg-[#F1F5F9] p-3 text-[15px] font-bold text-[#0F1D3A]">{backup.join("\n")}</pre>
          <button type="button" className={`${btn} bg-[#2563EB]`} onClick={() => navigator.clipboard?.writeText(backup.join("\n")).catch(() => {})}>
            📋 Copy codes
          </button>
          <button type="button" className={`${btn} bg-[#16A34A]`} onClick={onClose}>
            I saved them
          </button>
        </>
      ) : st.enabled ? (
        <>
          <p className="font-bold text-[#16A34A]">✓ On for your account.</p>
          <p className="mt-1.5 text-[13px] text-[#0F1D3A]">{st.verified ? "Staff check done for the next 12 hours." : "Type the code from your authenticator app to do the staff check now."}</p>
          <p className="mb-2.5 mt-1 text-[12px] text-[#6B7FA6]">Backup codes left: {st.backupLeft || 0}</p>
          <CodeBox value={code} onChange={setCode} hint="Code or backup code" />
          <button type="button" disabled={busy || code.length < 6} className={`${btn} bg-[#2563EB]`} onClick={() => run({ action: "verify", code }, () => (setCode(""), void refresh()))}>
            Staff check
          </button>
          {!st.required && (
            <button type="button" disabled={busy || code.length < 6} className="mt-3 w-full text-[13px] font-bold text-[#DC2626] disabled:opacity-40" onClick={() => run({ action: "disable", code }, () => (setCode(""), void refresh()))}>
              Turn off
            </button>
          )}
        </>
      ) : !setup ? (
        <>
          <p className="text-[13.5px] text-[#0F1D3A]">
            A 6-digit code from an authenticator app protects your account, even if someone learns your password.
            {st.required && <><br /><br />Admin, Staff, Country Representative and Founder accounts must use it.</>}
          </p>
          <button type="button" disabled={busy} className={`${btn} bg-[#2563EB]`} onClick={() => run({ action: "setupStart" }, (r) => setSetup({ secret: String(r.secret || ""), uri: String(r.uri || "") }))}>
            Turn on
          </button>
        </>
      ) : (
        <>
          <p className="text-[13px] text-[#0F1D3A]">1. Install Google Authenticator (or any authenticator app).</p>
          <a href={setup.uri} className={`${btn} block bg-[#2563EB] text-center`}>
            📲 Add to authenticator app
          </a>
          <p className="mt-2.5 text-[12px] text-[#6B7FA6]">Or type this key in the app (time-based):</p>
          <button type="button" onClick={() => navigator.clipboard?.writeText(setup.secret).catch(() => {})} className="mt-1 w-full rounded-xl bg-[#F1F5F9] p-2.5 text-left font-mono text-[14px] font-bold text-[#0F1D3A]">
            {setup.secret.match(/.{1,4}/g)?.join(" ")} 📋
          </button>
          <p className="mb-2 mt-3 text-[13px] text-[#0F1D3A]">2. Type the 6-digit code the app shows:</p>
          <CodeBox value={code} onChange={setCode} />
          <button
            type="button"
            disabled={busy || code.length !== 6}
            className={`${btn} bg-[#16A34A]`}
            onClick={() => run({ action: "setupConfirm", code }, (r) => (setCode(""), setBackup(((r.backupCodes as string[]) || []).map(String)), void refresh()))}
          >
            ✓ Turn on
          </button>
        </>
      )}
      {err && <p className="mt-2.5 text-[12.5px] text-[#DC2626]">{err}</p>}
    </Sheet>
  );
}

/**
 * Mounted once (layout). For Admin / Staff / Founder accounts, when miGlife switched
 * the staff check on: asks for the code (every 12 hours, every new sign-in), or asks
 * them to turn 2-step verification on.
 */
export function StaffCheckGate() {
  const [need, setNeed] = useState<"" | "verify" | "setup">("");
  const [setupOpen, setSetupOpen] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const check = () =>
    mfa({ action: "status" })
      .then((r) => {
        const s = r as Status;
        setNeed(!s.required ? "" : !s.enabled ? (s.enforced ? "setup" : "") : s.enforced && !s.verified ? "verify" : "");
      })
      .catch(() => {});
  useEffect(() => onAuthStateChanged(auth, (u) => (u ? void check() : setNeed(""))), []);
  if (setupOpen) return <StaffMfaDialog onClose={() => (setSetupOpen(false), setNeed(""), void check())} />;
  if (!need) return null;
  return (
    <Sheet title="🔐 Staff check" onClose={() => setNeed("")}>
      {need === "setup" ? (
        <>
          <p className="text-[13.5px] text-[#0F1D3A]">Admin, Staff, Country Representative and Founder accounts need 2-step verification. Turn it on to keep using staff tools.</p>
          <button type="button" className={`${btn} bg-[#2563EB]`} onClick={() => setSetupOpen(true)}>
            Turn on now
          </button>
        </>
      ) : (
        <>
          <p className="mb-2.5 text-[13.5px] text-[#0F1D3A]">Type the code from your authenticator app to use staff tools. Asked again every 12 hours, or on a new sign-in.</p>
          <CodeBox value={code} onChange={setCode} hint="Code or backup code" />
          <button
            type="button"
            disabled={busy || code.length < 6}
            className={`${btn} bg-[#2563EB]`}
            onClick={async () => {
              setBusy(true);
              setErr("");
              try {
                await mfa({ action: "verify", code });
                setNeed("");
                setCode("");
              } catch (e) {
                setErr(errText(e));
              } finally {
                setBusy(false);
              }
            }}
          >
            Continue
          </button>
        </>
      )}
      {err && <p className="mt-2 text-[12.5px] text-[#DC2626]">{err}</p>}
    </Sheet>
  );
}

/** The founder tried to give a staff role to someone without 2-step verification. */
export function StaffMfaTargetDialog({ username, onClose }: { username: string; onClose: () => void }) {
  const [msg, setMsg] = useState("");
  return (
    <Sheet title="🔐 2-step verification needed" onClose={onClose}>
      <p className="text-[13.5px] text-[#0F1D3A]">@{username} has not turned on 2-step verification. Admin, Staff, Country Representative and Founder need it first, so a stolen password can&apos;t take over a staff account.</p>
      <button
        type="button"
        className={`${btn} bg-[#2563EB]`}
        onClick={() => mfa({ action: "remind", username }).then(() => setMsg(`🔔 @${username} was asked to turn it on`)).catch((e) => setMsg(errText(e)))}
      >
        🔔 Ask @{username}
      </button>
      {msg && <p className="mt-2 text-[13px] font-bold text-[#0F1D3A]">{msg}</p>}
    </Sheet>
  );
}

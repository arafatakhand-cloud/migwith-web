"use client";

import { useEffect, useState } from "react";
import { httpsCallable } from "../../lib/functions";
import { functions } from "../../lib/firebase";
import { NIGHT_PRIMARY } from "./night/parts";

// 🛡️ Wallet Security (miglife "A", Nov 2026 — same as the app): tapping Transfer with no
// own PIN (or the sign-up 123456) opens ONE sheet over the Wallet — no trip to /security:
//   intro → 1 · Security Question (set one, or answer the one already set) → 2 · PIN
//   (keypad, 4–6 digits, typed twice) → "Wallet secured!" → Send coins now.
// Same server calls and checks as /security. 🌙 Night look, like the app's sheet.
const call = <T,>(name: string) => httpsCallable<Record<string, unknown>, T>(functions, name);
const QUESTIONS = [
  "What was your childhood nickname?",
  "What is the name of your first school?",
  "What is your favorite teacher's name?",
  "What was the name of your first pet?",
  "What city were you born in?",
];
const errText = (e: unknown) => String((e as { message?: string })?.message || "Please try again.").replace(/^FirebaseError:\s*/, "");

// 🌙 the app's one main button (the last steps too)
function Key({ children, onClick, disabled }: { children: React.ReactNode; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={`${NIGHT_PRIMARY} h-[52px] w-full text-[16px]`}>
      {children}
    </button>
  );
}

function Steps({ step }: { step: number }) {
  const dot = (n: number, label: string) => {
    const done = step > n;
    const on = step === n;
    return (
      <span className={`flex items-center gap-1.5 text-[11.5px] font-extrabold ${done || on ? "" : "text-[var(--nt-muted)]"}`}>
        <i className={`flex h-6 w-6 items-center justify-center rounded-full text-[12px] not-italic ${done ? "bg-[#22C98A] text-white" : on ? "bg-[#3D7BFF] text-white" : "bg-[var(--nt-line)] text-[var(--nt-soft)]"}`}>{done ? "✓" : n}</i>
        {label}
      </span>
    );
  };
  return (
    <div className="mb-3.5 mt-0.5 flex items-center gap-2">
      {dot(1, "Question")}
      <span className={`h-[2px] flex-1 rounded ${step > 1 ? "bg-[#22C98A]" : "bg-[var(--nt-line)]"}`} />
      {dot(2, "PIN")}
    </div>
  );
}

export function WalletSecuritySheet({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [loaded, setLoaded] = useState(false);
  const [hasQuestion, setHasQuestion] = useState(false);
  const [savedQuestion, setSavedQuestion] = useState("");
  const [pinIsDefault, setPinIsDefault] = useState(false);
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [question, setQuestion] = useState(QUESTIONS[0]);
  const [answer, setAnswer] = useState("");
  const [answer2, setAnswer2] = useState("");
  const [show, setShow] = useState(false);
  const [pin, setPin] = useState("");
  const [firstPin, setFirstPin] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const q = await call<{ hasQuestion?: boolean; question?: string }>("getSecurityQuestion")({});
        setHasQuestion(q.data?.hasQuestion === true);
        setSavedQuestion(String(q.data?.question || ""));
        const p = await call<{ isDefault?: boolean }>("getPinStatus")({});
        setPinIsDefault(p.data?.isDefault === true);
      } catch {
        // the steps still work; the server checks everything
      } finally {
        setLoaded(true);
      }
    })();
  }, []);
  // 🔢 the keyboard's numbers work on the keypad too
  useEffect(() => {
    if (step !== 2) return;
    const on = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) setPin((p) => (p.length < 6 ? p + e.key : p));
      else if (e.key === "Backspace") setPin((p) => p.slice(0, -1));
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, [step]);

  const nextFromQuestion = async () => {
    const a = answer.trim();
    if (a.length < 2) return setErr("Enter an answer (at least 2 letters).");
    if (!hasQuestion && a !== answer2.trim()) return setErr("The answers don't match.");
    setBusy(true);
    setErr("");
    try {
      if (hasQuestion) await call("verifySecurityAnswer")({ answer: a });
      else await call("setSecurityQuestion")({ question, answer: a });
      setStep(2);
    } catch (e) {
      setErr(errText(e));
    } finally {
      setBusy(false);
    }
  };
  const pinKey = async () => {
    if (!firstPin) {
      if (pin === "123456") return setErr("Please choose a PIN other than 123456.");
      setFirstPin(pin);
      setPin("");
      return;
    }
    if (pin !== firstPin) {
      setErr("The PINs don't match — try again.");
      setPin("");
      setFirstPin("");
      return;
    }
    setBusy(true);
    try {
      await call("setSecurityPin")({ pin, ...(pinIsDefault ? { currentPin: "123456" } : {}) });
      setStep(3);
    } catch (e) {
      setErr(errText(e));
      setPin("");
      setFirstPin("");
    } finally {
      setBusy(false);
    }
  };
  const close = () => !busy && step !== 3 && onClose();
  const field = "w-full rounded-[14px] border-2 border-[var(--nt-line)] bg-[var(--nt-raise)] px-3.5 py-3 text-[14.5px] text-[var(--nt-ink)] outline-none placeholder:text-[var(--nt-muted)] focus:border-[#3D7BFF]";
  const check = (icon: string, label: string, done: boolean) => (
    <div className="flex items-center border-b border-[var(--nt-line)] py-[11px] last:border-0">
      <span className="flex-1 text-[13.5px] font-bold">{icon} {label}</span>
      <span className={`text-[12px] font-bold ${done ? "text-[#22C98A]" : "text-[#FF7A1A]"}`}>{done ? "✓ Done" : "To do"}</span>
    </div>
  );

  return (
    <div data-nodark="" className="fixed inset-0 z-[90] flex items-end justify-center bg-black/55 sm:items-center sm:p-4" onClick={close}>
      <div className="nt max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-[28px] border border-[var(--nt-line)] bg-[var(--nt-surface)] px-[18px] pb-[max(20px,env(safe-area-inset-bottom))] pt-2.5 shadow-2xl sm:rounded-[28px]" onClick={(e) => e.stopPropagation()}>
        <div className="mx-auto mb-3 h-[5px] w-11 rounded bg-[var(--nt-line)]" />
        {step === 0 && (
          <>
            <div className="flex items-center gap-3">
              <span className="flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-[15px] bg-gradient-to-br from-[#FDE68A] to-[#F59E0B] text-[23px]">🛡️</span>
              <div>
                <p className="text-[17px] font-black">Secure your Wallet first</p>
                <p className="text-[12px] font-semibold text-[var(--nt-soft)]">Just 2 quick steps before sending coins — takes 1 minute</p>
              </div>
            </div>
            <div className="mt-3.5 rounded-2xl bg-[var(--nt-raise)] px-3">
              {check("❓", hasQuestion ? "Answer your Security Question" : "Security Question", false)}
              {check("🔢", "Your own PIN (4–6 digits)", false)}
            </div>
            <div className="mt-3.5">
              <Key onClick={() => (setErr(""), setStep(1))} disabled={!loaded}>{loaded ? "Start" : "…"}</Key>
            </div>
            <button type="button" onClick={onClose} className="mt-3 w-full text-center text-[12.5px] font-bold text-[var(--nt-muted)]">
              Later
            </button>
          </>
        )}
        {step === 1 && (
          <>
            <Steps step={1} />
            {!hasQuestion ? (
              <>
                <p className="text-[17px] font-black">Pick a question</p>
                <p className="text-[12px] font-semibold text-[var(--nt-soft)]">If you forget your PIN, this answer lets you make a new one</p>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {QUESTIONS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => setQuestion(q)}
                      className={`rounded-xl px-2.5 py-1.5 text-[12px] font-bold ${q === question ? "bg-[#3D7BFF] text-white" : "bg-[var(--nt-raise)] text-[var(--nt-soft)]"}`}
                    >
                      {q.replace(/^What (was|is) (the name of )?/, "").replace(/^./, (c) => c.toUpperCase())}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <>
                <p className="text-[17px] font-black">Answer your question</p>
                <p className="mt-2 rounded-xl bg-[var(--nt-raise)] p-2.5 text-[13.5px] font-semibold text-[var(--nt-soft)]">❓ {savedQuestion}</p>
              </>
            )}
            <p className="mb-1.5 mt-3 text-[12px] font-extrabold text-[var(--nt-soft)]">Answer</p>
            <div className="relative">
              <input type={show ? "text" : "password"} value={answer} onChange={(e) => (setAnswer(e.target.value.slice(0, 200)), setErr(""))} placeholder="Your answer" className={field} />
              <button type="button" onClick={() => setShow((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-[16px]" aria-label="Show">
                {show ? "🙈" : "👁"}
              </button>
            </div>
            {!hasQuestion && (
              <>
                <p className="mb-1.5 mt-3 text-[12px] font-extrabold text-[var(--nt-soft)]">Confirm answer</p>
                <div className="relative">
                  <input type={show ? "text" : "password"} value={answer2} onChange={(e) => (setAnswer2(e.target.value.slice(0, 200)), setErr(""))} placeholder="Type it again" className={field} />
                  {answer2 && (
                    <span className={`absolute right-3 top-1/2 -translate-y-1/2 text-[12.5px] font-extrabold ${answer2.trim() === answer.trim() ? "text-[#22C98A]" : "text-[var(--nt-error)]"}`}>
                      {answer2.trim() === answer.trim() ? "✓ Matches" : "✗"}
                    </span>
                  )}
                </div>
              </>
            )}
            {err && <p className="mt-2 text-[12.5px] text-[var(--nt-error)]">{err}</p>}
            <div className="mt-3.5">
              <Key onClick={nextFromQuestion} disabled={busy}>{busy ? "Checking…" : "Next"}</Key>
            </div>
          </>
        )}
        {step === 2 && (
          <>
            <Steps step={2} />
            <p className="text-center text-[17px] font-black">{firstPin ? "Enter the PIN again" : "Choose a PIN (4–6 digits)"}</p>
            <p className="text-center text-[12px] font-semibold text-[var(--nt-soft)]">You&apos;ll need it to send coins</p>
            <div className="my-3.5 flex justify-center gap-[9px]">
              {Array.from({ length: 6 }, (_, i) => (
                <span
                  key={i}
                  className={`flex h-[46px] w-[38px] items-center justify-center rounded-xl border-2 text-[26px] font-black bg-[var(--nt-raise)] ${i === pin.length ? "border-[#3D7BFF]" : "border-[var(--nt-line)]"}`}
                >
                  {i < pin.length ? "•" : ""}
                </span>
              ))}
            </div>
            {err && <p className="mb-1.5 text-center text-[12.5px] text-[var(--nt-error)]">{err}</p>}
            <div className="grid grid-cols-3 gap-2">
              {["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "⌫"].map((k, i) =>
                k ? (
                  <button
                    key={i}
                    type="button"
                    disabled={busy}
                    onClick={() => (setErr(""), setPin((p) => (k === "⌫" ? p.slice(0, -1) : p.length < 6 ? p + k : p)))}
                    className="h-12 rounded-[14px] bg-[var(--nt-raise)] text-[20px] font-extrabold shadow-[0_2px_0_var(--nt-line)] transition active:translate-y-[2px] active:shadow-none"
                  >
                    {k}
                  </button>
                ) : (
                  <span key={i} />
                )
              )}
            </div>
            <div className="mt-3">
              <Key onClick={pinKey} disabled={busy || pin.length < 4}>
                {busy ? "Saving…" : firstPin ? "Save PIN" : "Continue"}
              </Key>
            </div>
          </>
        )}
        {step === 3 && (
          <>
            <div className="text-center">
              <span className="mx-auto flex h-[84px] w-[84px] items-center justify-center rounded-full bg-gradient-to-br from-[#A7F3D0] to-[#22C98A] text-[40px] font-black text-[#064E3B] shadow-[0_6px_0_#0A6656]">✓</span>
              <p className="mt-3.5 text-[19px] font-black">Wallet secured! 🎉</p>
              <p className="text-[12.5px] font-semibold text-[var(--nt-soft)]">You can now send coins safely</p>
            </div>
            <div className="mt-3.5 rounded-2xl bg-[var(--nt-raise)] px-3">
              {check("❓", "Security Question", true)}
              {check("🔢", "PIN", true)}
            </div>
            <div className="mt-3.5">
              <Key onClick={onDone}>Send coins now</Key>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

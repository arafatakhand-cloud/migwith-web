"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { doc, onSnapshot } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { signInWithEmailAndPassword } from "firebase/auth";
import { auth, db, functions } from "../../lib/firebase";
import { countryFlag, countryInfoFor } from "../../lib/countries";
import { CountryPickerDialog } from "../_components/CountryPicker";
import { isMainFounderName } from "../../lib/founder";
import { migAliasEmail } from "../../lib/migAlias";
import { useSession } from "../_components/AppSession";
import { NightIcon, NightLogo, NightRound, NIGHT_PRIMARY, NIGHT_SECONDARY } from "../_components/night/parts";
import { AuthField, AuthNote, AuthPage, EyeButton, NightMascot } from "../_components/night/Auth";
import { WalletSheet } from "../_components/night/WalletParts";
import { passwordProblem } from "../../lib/password";

// Create ID, the same flow (and the same look) as the app's Night create page:
// fill in one page, get a 6-character code by email (sendEmailVerificationCode), enter it
// (verifyEmailVerificationCode), then createNormalUserId makes the account
// and we sign straight in. Open only while the founder has "Other Users ID
// Creation" switched on (app_settings/id_creation); the server checks again.

const sendCode = httpsCallable(functions, "sendEmailVerificationCode");
const checkId = httpsCallable(functions, "checkMigIdAvailable");
const verifyCode = httpsCallable(functions, "verifyEmailVerificationCode");
const createId = httpsCallable<Record<string, unknown>, { username?: string }>(functions, "createNormalUserId");
const setSecurityPin = httpsCallable(functions, "setSecurityPin");

const GENDERS = ["Male", "Female", "Other"];

export default function RegisterPage() {
  const router = useRouter();
  const { username } = useSession();
  const isFounder = isMainFounderName(username);

  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [migId, setMigId] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [email, setEmail] = useState("");
  const [gender, setGender] = useState("");
  const [country, setCountry] = useState("");
  const [referral, setReferral] = useState("");
  const [code, setCode] = useState("");
  // the email code, in a sheet over the page
  const [codeOpen, setCodeOpen] = useState(false);
  const [sentTo, setSentTo] = useState({ email: "", at: 0 });
  // the field that is wrong ("" = the message goes above the button)
  const [errorAt, setErrorAt] = useState("");
  const [inviteOpen, setInviteOpen] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [countryOpen, setCountryOpen] = useState(false);
  const [resendWait, setResendWait] = useState(0);
  const [busy, setBusy] = useState<"" | "checking" | "sending" | "verifying" | "creating">("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  useEffect(
    () =>
      onSnapshot(
        doc(db, "app_settings", "id_creation"),
        (s) => setEnabled(s.get("otherUserCreationEnabled") === true),
        () => setEnabled(false)
      ),
    []
  );

  const minLen = isFounder ? 1 : 6;
  const maxLen = isFounder ? 27 : 16;
  const cleanEmail = email.trim().toLowerCase();

  const send = async () => {
    setError("");
    setInfo("");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) return setError("Please enter a valid email first.");
    setBusy("sending");
    try {
      await sendCode({ email: cleanEmail, migId: migId.trim() });
      setCode("");
      setCodeOpen(true);
      setSentTo({ email: cleanEmail, at: Date.now() });
      setResendWait(60);
    } catch (e: any) {
      setError(e?.message || "Could not send verification code.");
    } finally {
      setBusy("");
    }
  };

  // "Resend in 59s…"
  useEffect(() => {
    if (resendWait <= 0) return;
    const t = setTimeout(() => setResendWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [resendWait]);

  const idRe = new RegExp(`^(?=[a-z])[a-z0-9._-]{${minLen},${maxLen}}$`);
  const cleanId = migId.trim();
  const idOk = idRe.test(cleanId.toLowerCase());
  const confirmOk = confirm.length > 0 && confirm === password;

  // 🆔 live check while typing: 0.6 s after the last key, ask the server if the ID is free
  const [idState, setIdState] = useState<{ id: string; s: "checking" | "free" | "taken" | "bad"; msg?: string } | null>(null);
  useEffect(() => {
    if (!idOk) return setIdState(null);
    const id = cleanId.toLowerCase();
    let gone = false;
    const t = window.setTimeout(async () => {
      setIdState({ id, s: "checking" });
      try {
        await checkId({ migId: id });
        if (!gone) setIdState({ id, s: "free" });
      } catch (e: any) {
        if (gone) return;
        if (e?.code === "functions/already-exists") setIdState({ id, s: "taken" });
        else if (e?.code === "functions/invalid-argument") setIdState({ id, s: "bad", msg: e?.message });
        else setIdState(null); // offline / older server: say nothing, Next checks again
      }
    }, 600);
    return () => {
      gone = true;
      window.clearTimeout(t);
    };
  }, [cleanId, idOk]);
  const liveId = idState && idState.id === cleanId.toLowerCase() ? idState : null;

  const fail = (at: string, text: string) => {
    setErrorAt(at);
    setError(text);
    if (at) window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const typed = () => {
    setError("");
    setErrorAt("");
  };

  // one page: check everything, then the code is sent
  const submit = async () => {
    if (busy) return;
    typed();
    if (!isFounder && !enabled) return fail("", "ID creation is currently disabled by the founder.");
    if (!idOk) return fail("id", `${minLen}-${maxLen} characters: a-z 0-9 . _ - and a letter first.`);
    if (liveId?.s === "taken") return fail("id", "This miG ID is already taken. Please choose another.");
    const pwErr = passwordProblem(password);
    if (pwErr) return fail("pass", pwErr);
    if (password !== confirm) return fail("pass2", confirm ? "Passwords do not match." : "Type the password again.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) return fail("email", "Please enter a valid email.");
    if (!GENDERS.includes(gender)) return fail("gender", "Please select your gender.");
    if (!country) return fail("country", "Please select your country.");
    // a code is already in this inbox and still good (they last 10 minutes)
    if (sentTo.email === cleanEmail && Date.now() - sentTo.at < 9 * 60_000) return setCodeOpen(true);
    // 🆔 is the miG ID free? (before the email is sent)
    setBusy("checking");
    try {
      await checkId({ migId: cleanId });
    } catch (e: any) {
      // an older server without this check: carry on, the next steps check again
      if (e?.code !== "functions/not-found") {
        setBusy("");
        return fail("id", e?.message || "Could not check the MIG ID. Please try again.");
      }
    }
    send();
  };

  const verifyAndCreate = async () => {
    const c = code.trim();
    setError("");
    setInfo("");
    if (c.length !== 6) return setError("Enter the 6-character verification code.");
    setBusy("verifying");
    try {
      await verifyCode({ email: cleanEmail, code: c });
    } catch (e: any) {
      setBusy("");
      return setError(e?.message || "Invalid or expired verification code.");
    }
    typed();
    setInfo("✓ Email verified. Creating your MIG ID...");
    setBusy("creating");
    const id = migId.trim();
    let created = id;
    try {
      const { data } = await createId({
        migId: id,
        email: cleanEmail,
        password,
        confirmPassword: confirm,
        gender,
        country,
        referralCode: referral.trim(),
        // the line under the button says so: tapping Create agrees to it
        termsAccepted: true,
        verificationCode: c,
        // 📵 the server allows at most 3 new IDs a day per browser / network
        webDevice: webDeviceId(),
      });
      created = data?.username || id;
    } catch (e: any) {
      setBusy("");
      setInfo("");
      return setError(e?.message || "MIG ID creation failed.");
    }
    try {
      await signInWithEmailAndPassword(auth, migAliasEmail(created), password);
      // Every account starts with the default coin-transfer PIN, like the app.
      setSecurityPin({ pin: "123456" }).catch(() => {});
      setInfo("MIG ID created successfully. Welcome to miGlife!");
      router.replace("/");
    } catch {
      setBusy("");
      setInfo("");
      setError("MIG ID created, but automatic login failed. Please sign in manually.");
    }
  };

  const off = !!busy;
  const ci = countryInfoFor(country);
  const busyLabel = busy === "checking" ? "Checking miG ID…" : busy === "sending" ? "Sending code…" : busy === "verifying" ? "Verifying…" : "Creating your ID…";
  const bad = (at: string) => !!error && errorAt === at;

  if (enabled === null || (!isFounder && !enabled)) {
    return (
      <AuthPage>
        <div className="mx-auto flex min-h-dvh max-w-[460px] flex-col items-center justify-center px-7 text-center">
          {enabled === null ? (
            <p className="text-[15px] text-[var(--nt-muted)]">Loading…</p>
          ) : (
            <>
              <NightMascot color={1} mood={2} width={92} />
              <p className="nt-display mt-5 text-[26px] font-extrabold">New IDs are closed</p>
              <p className="mt-2 text-[15px] text-[var(--nt-soft)]">New IDs can&apos;t be created right now. Please try again later.</p>
            </>
          )}
          <Link href="/login" className={`${NIGHT_SECONDARY} mt-6 h-12 px-7 text-[15px]`}>
            Back to log in
          </Link>
        </div>
      </AuthPage>
    );
  }

  const same = !!confirm && confirmOk;
  const differs = !!confirm && !confirmOk && confirm.length >= password.length;
  const mark = (ok: boolean) => <NightIcon name={ok ? "check" : "close"} size={ok ? 20 : 18} className={ok ? "text-[var(--nt-green)]" : "text-[var(--nt-error)]"} />;

  return (
    // 🌙 the app's Night create page (NightCreate.kt): one page, then the email code
    <>
      <AuthPage>
        <div className="mx-auto flex w-full max-w-[460px] flex-col items-center px-[18px] pb-5 pt-3">
          <div className="relative flex w-full justify-center">
            <div className="absolute left-0 top-0">
              <NightRound icon="back" label="Back" onClick={() => !off && router.push("/login")} />
            </div>
            <div className="pt-3.5">
              <NightLogo w={104} />
            </div>
          </div>
          <p className="nt-display mt-4 text-[30px] font-extrabold leading-[34px]">Join miGlife</p>
          <p className="mb-4 mt-1 text-[15px] text-[var(--nt-soft)]">One page, less than a minute.</p>

          <form
            className="w-full space-y-2.5"
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
          >
            {/* ---- miG ID */}
            <AuthField
              icon="at"
              bad={bad("id") || liveId?.s === "taken" || liveId?.s === "bad"}
              value={migId}
              onChange={(e) => {
                setMigId(e.target.value.toLowerCase().replace(/[^a-z0-9._-]/g, "").slice(0, maxLen));
                typed();
              }}
              placeholder="miG ID"
              autoComplete="username"
              autoCapitalize="none"
              disabled={off}
              trailing={liveId?.s === "free" ? mark(true) : liveId?.s === "taken" || liveId?.s === "bad" ? mark(false) : liveId?.s === "checking" ? <span className="text-[13px] text-[var(--nt-muted)]">…</span> : null}
            />
            {bad("id") ? (
              <AuthNote tone="bad">{error}</AuthNote>
            ) : liveId?.s === "free" ? (
              <AuthNote tone="ok">{cleanId} is free</AuthNote>
            ) : liveId?.s === "taken" ? (
              <AuthNote tone="bad">{cleanId} is already taken. Please choose another.</AuthNote>
            ) : liveId?.s === "bad" ? (
              <AuthNote tone="bad">{liveId.msg || "This miG ID can't be used."}</AuthNote>
            ) : migId && !idOk ? (
              <AuthNote>{`${minLen}-${maxLen} characters: a-z 0-9 . _ - and a letter first.`}</AuthNote>
            ) : null}
            {/* ---- password, twice */}
            <AuthField
              icon="lock"
              bad={bad("pass")}
              type={showPw ? "text" : "password"}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value.slice(0, 64));
                typed();
              }}
              placeholder="Password (8+, letters and numbers)"
              autoComplete="new-password"
              disabled={off}
              trailing={<EyeButton shown={showPw} onClick={() => setShowPw((v) => !v)} />}
            />
            {bad("pass") && <AuthNote tone="bad">{error}</AuthNote>}
            <AuthField
              icon="lock"
              bad={bad("pass2") || differs}
              type={showPw ? "text" : "password"}
              value={confirm}
              onChange={(e) => {
                setConfirm(e.target.value.slice(0, 64));
                typed();
              }}
              placeholder="Password again"
              autoComplete="new-password"
              disabled={off}
              trailing={same ? mark(true) : differs ? mark(false) : null}
            />
            {bad("pass2") ? <AuthNote tone="bad">{error}</AuthNote> : differs ? <AuthNote tone="bad">Passwords do not match.</AuthNote> : null}
            {/* ---- email */}
            <AuthField
              icon="mail"
              bad={bad("email")}
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value.trim().slice(0, 120));
                typed();
              }}
              placeholder="Email"
              autoComplete="email"
              disabled={off}
            />
            {bad("email") && <AuthNote tone="bad">{error}</AuthNote>}
            {/* ---- gender */}
            <div className={`nt-field flex h-14 gap-1 p-1 ${bad("gender") ? "bad" : ""}`}>
              {GENDERS.map((g) => (
                <button
                  key={g}
                  type="button"
                  disabled={off}
                  aria-pressed={gender === g}
                  onClick={() => {
                    setGender(g);
                    typed();
                  }}
                  className={`flex-1 rounded-2xl text-[15.5px] ${gender === g ? "bg-gradient-to-r from-[#3D7BFF] to-[#8B5CFF] font-semibold text-white" : "font-medium text-[var(--nt-soft)]"}`}
                >
                  {g}
                </button>
              ))}
            </div>
            {bad("gender") && <AuthNote tone="bad">{error}</AuthNote>}
            {/* ---- country */}
            <button type="button" disabled={off} onClick={() => setCountryOpen(true)} className={`nt-field flex h-14 w-full items-center gap-3 px-4 text-left ${bad("country") ? "bad" : ""}`}>
              {ci ? <span className="text-[18px] leading-none">{countryFlag(ci.iso)}</span> : <NightIcon name="globe" size={20} className="text-[var(--nt-muted)]" />}
              <span className={`min-w-0 flex-1 truncate text-[16.5px] ${country ? "font-medium" : "text-[var(--nt-muted)]"}`}>{country || "Country"}</span>
              <NightIcon name="down" size={18} className="text-[var(--nt-muted)]" />
            </button>
            {bad("country") && <AuthNote tone="bad">{error}</AuthNote>}
            {/* ---- invite code, only for who has one */}
            {inviteOpen ? (
              <AuthField
                icon="userTag"
                value={referral}
                onChange={(e) => {
                  setReferral(e.target.value.trim().slice(0, 40));
                  typed();
                }}
                placeholder="Invite code"
                disabled={off}
              />
            ) : (
              <button type="button" onClick={() => setInviteOpen(true)} className="flex items-center gap-1.5 px-2 py-2 text-[15px] font-semibold text-[var(--nt-link)]">
                <NightIcon name="plus" size={17} />I have an invite code
              </button>
            )}
            <button type="submit" hidden aria-hidden tabIndex={-1} />
          </form>

          {error && !errorAt && !codeOpen && <p className="w-full px-2 py-1 text-[14px] font-medium text-[var(--nt-error)]">{error}</p>}
          {info && !error && !codeOpen && <p className="w-full px-2 py-1 text-[14px] font-medium text-[var(--nt-green)]">{info}</p>}
          <button type="button" disabled={off} onClick={submit} className={`${NIGHT_PRIMARY} mt-2 h-[54px] w-full text-[17px]`}>
            {busy ? busyLabel : "Create my ID"}
          </button>

          <p className="mt-3.5 text-center text-[13.5px] text-[var(--nt-soft)]">
            By tapping Create you say you are 18 or older
            <br />
            and agree to the{" "}
            <a href="/terms" target="_blank" rel="noreferrer" className="font-semibold text-[var(--nt-link)]">
              Terms
            </a>{" "}
            and{" "}
            <a href="/privacy" target="_blank" rel="noreferrer" className="font-semibold text-[var(--nt-link)]">
              Privacy Policy
            </a>
          </p>
          <Link href="/login" className="mt-1 px-3.5 py-2.5 text-[15px] text-[var(--nt-soft)]">
            Already have an ID? <span className="font-bold text-[var(--nt-ink)]">Log in</span>
          </Link>
        </div>
      </AuthPage>

      {countryOpen && (
        <CountryPickerDialog
          selected={country}
          onPick={(n) => {
            setCountry(n);
            setCountryOpen(false);
            typed();
          }}
          onClose={() => setCountryOpen(false)}
        />
      )}

      {/* a tap outside does nothing: the code may still be on its way */}
      {codeOpen && (
        <WalletSheet
          title="Check your email"
          sub={`We sent a 6-character code to ${cleanEmail}`}
          onAway={() => {}}
          onClose={() => {
            if (off) return;
            typed();
            setCodeOpen(false);
          }}
        >
          <label className="relative flex gap-2">
            <input
              autoFocus
              value={code}
              onChange={(e) => {
                if (off) return;
                setCode(e.target.value.replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, 6));
                typed();
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && code.length === 6 && !off) verifyAndCreate();
              }}
              aria-label="6-character code"
              autoComplete="one-time-code"
              autoCapitalize="characters"
              className="absolute inset-0 h-full w-full cursor-text opacity-0"
            />
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <span
                key={i}
                className={`nt-display flex h-[54px] min-w-0 flex-1 items-center justify-center rounded-2xl border bg-[var(--nt-raise)] text-[22px] font-bold ${
                  error ? "border-2 border-[var(--nt-error)]" : i === code.length ? "border-2 border-[#8B5CFF]" : "border-[var(--nt-line)]"
                }`}
              >
                {code[i] || ""}
              </span>
            ))}
          </label>
          <p className={`px-1 pt-2.5 text-[13.5px] font-medium ${error ? "text-[var(--nt-error)]" : "text-[var(--nt-muted)]"}`}>{error || info || "It can take a minute. Look in Spam too."}</p>
          <div className="flex justify-between pb-2.5 pt-1.5 text-[15px] font-semibold">
            <button
              type="button"
              disabled={off}
              onClick={() => {
                typed();
                setCodeOpen(false);
              }}
              className="px-1 py-2 text-[var(--nt-link)]"
            >
              Change email
            </button>
            <button type="button" disabled={off || resendWait > 0} onClick={send} className={`px-1 py-2 ${resendWait > 0 ? "text-[var(--nt-muted)]" : "text-[var(--nt-link)]"}`}>
              {resendWait > 0 ? `Send again in ${resendWait}s` : "Send again"}
            </button>
          </div>
          <button type="button" disabled={off || code.length !== 6} onClick={verifyAndCreate} className={`${NIGHT_PRIMARY} mb-1 h-[52px] w-full text-[16px]`}>
            {busy ? busyLabel : "Create my ID"}
          </button>
        </WalletSheet>
      )}
    </>
  );
}

// A random ID for this browser (kept in localStorage), sent with sign-up so the
// server can count new IDs per device. "" if storage is blocked.
function webDeviceId(): string {
  try {
    const key = "migwith.deviceId";
    let v = localStorage.getItem(key) || "";
    if (!/^[a-z0-9-]{16,64}$/.test(v)) {
      v = typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
      localStorage.setItem(key, v);
    }
    return v;
  } catch {
    return "";
  }
}

"use client";

import { useState } from "react";
import Link from "next/link";
import { httpsCallable } from "../../lib/functions";
import { functions } from "../../lib/firebase";
import { passwordProblem } from "../../lib/password";
import { NightLogo, NightRound, NIGHT_PRIMARY, NIGHT_SECONDARY } from "../_components/night/parts";
import { AuthField, AuthPage, EyeButton } from "../_components/night/Auth";

const requestPasswordResetEmailCode = httpsCallable<
  { username: string },
  { sent: boolean; emailHint?: string }
>(functions, "requestPasswordResetEmailCode");

const resetPasswordWithEmailCode = httpsCallable(functions, "resetPasswordWithEmailCode");

export default function ForgotPasswordPage() {
  const [username, setUsername] = useState("");
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [step, setStep] = useState<"request" | "reset" | "done">("request");
  const [info, setInfo] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleRequest = async () => {
    setError("");
    setInfo("");

    const cleanId = username.trim();

    if (!cleanId) {
      setError("Please enter your MIG ID.");
      return;
    }

    try {
      setLoading(true);

      const { data } = await requestPasswordResetEmailCode({ username: cleanId });

      if (!data?.sent) {
        setError(
          "We couldn't send a code. Check your MIG ID, or add a recovery email in the app's Settings first."
        );
        return;
      }

      setStep("reset");
      setInfo(
        `A reset code was sent to ${data.emailHint || "your recovery email"}. It expires in 10 minutes.`
      );
    } catch (err: any) {
      console.error(err);
      setError(err?.message || "Could not send the reset code.");
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async () => {
    setError("");

    if (!code.trim()) {
      setError("Please enter the code from your email.");
      return;
    }

    const pwErr = passwordProblem(newPassword);
    if (pwErr) {
      setError(pwErr);
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    try {
      setLoading(true);

      await resetPasswordWithEmailCode({
        username: username.trim(),
        code: code.trim(),
        newPassword,
      });

      setStep("done");
      setInfo("Your password has been changed. You can now log in.");
    } catch (err: any) {
      console.error(err);
      setError(err?.message || "Could not reset the password.");
    } finally {
      setLoading(false);
    }
  };

  const eye = <EyeButton shown={showPassword} onClick={() => setShowPassword(!showPassword)} />;

  return (
    // 🌙 the same Night look as Log in and Create ID
    <AuthPage>
      <div className="mx-auto flex w-full max-w-[460px] flex-col items-center px-[18px] pb-6 pt-3">
        <div className="relative flex w-full justify-center">
          <div className="absolute left-0 top-0">
            <NightRound icon="back" label="Back to log in" href="/login" />
          </div>
          <div className="pt-3.5">
            <NightLogo w={104} />
          </div>
        </div>
        <p className="nt-display mt-5 text-center text-[30px] font-extrabold leading-[34px]">Forgot password?</p>
        <p className="mb-5 mt-1.5 text-center text-[15px] text-[var(--nt-soft)]">We&apos;ll email a reset code to your recovery email.</p>

        <form
          className="w-full space-y-2.5"
          onSubmit={(e) => {
            e.preventDefault();
            if (step === "request") handleRequest();
            else if (step === "reset") handleReset();
          }}
        >
          <AuthField icon="at" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="miG ID" autoComplete="username" autoCapitalize="none" disabled={step !== "request"} />
          {step === "reset" && (
            <>
              <AuthField icon="key" value={code} onChange={(e) => setCode(e.target.value)} placeholder="Code from the email" autoComplete="one-time-code" />
              <AuthField icon="lock" type={showPassword ? "text" : "password"} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="New password" autoComplete="new-password" trailing={eye} />
              <AuthField icon="lock" type={showPassword ? "text" : "password"} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="New password again" autoComplete="new-password" />
            </>
          )}
          <button type="submit" hidden aria-hidden tabIndex={-1} />
        </form>

        {info && !error && <p className="w-full px-2 pt-2.5 text-[14px] font-medium text-[var(--nt-green)]">{info}</p>}
        {error && <p className="w-full px-2 pt-2.5 text-[14px] font-medium text-[var(--nt-error)]">{error}</p>}

        {step === "request" && (
          <button type="button" onClick={handleRequest} disabled={loading} className={`${NIGHT_PRIMARY} mt-4 h-[54px] w-full text-[17px]`}>
            {loading ? "Sending…" : "Send reset code"}
          </button>
        )}
        {step === "reset" && (
          <>
            <button type="button" onClick={handleReset} disabled={loading} className={`${NIGHT_PRIMARY} mt-4 h-[54px] w-full text-[17px]`}>
              {loading ? "Saving…" : "Change password"}
            </button>
            <button type="button" onClick={handleRequest} disabled={loading} className="mt-1.5 px-3 py-2.5 text-[14.5px] font-semibold text-[var(--nt-link)] disabled:opacity-50">
              Didn&apos;t get it? Send a new code
            </button>
          </>
        )}
        {step === "done" ? (
          <Link href="/login" className={`${NIGHT_PRIMARY} mt-4 h-[54px] w-full text-[17px]`}>
            Log in
          </Link>
        ) : (
          <Link href="/login" className={`${NIGHT_SECONDARY} mt-3 h-12 w-full text-[15px]`}>
            Back to log in
          </Link>
        )}
      </div>
    </AuthPage>
  );
}

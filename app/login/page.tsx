"use client";

import { cancelAccountDeletion } from "../../lib/accountDeletion";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  browserLocalPersistence,
  setPersistence,
  signInWithEmailAndPassword,
} from "firebase/auth";
import { doc, updateDoc } from "firebase/firestore";
import { auth, db } from "../../lib/firebase";
import { AndroidDownload } from "../_components/AndroidDownload";
import { requestWelcomeSplash } from "../_components/LoginWelcome";
import { migAliasEmail } from "../../lib/migAlias";
import { setThemeMode } from "../../lib/theme";
import { NightLogo, NightRound, NIGHT_PRIMARY } from "../_components/night/parts";
import { AuthField, AuthPage, EyeButton, MascotRow, NightToggle, useIsDark } from "../_components/night/Auth";

const REMEMBER_ID_KEY = "migwith.rememberedId";
const OFFLINE_KEY = "migwith.loginOffline";

export default function LoginPage() {
  const router = useRouter();
  const dark = useIsDark();

  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  // "Login as Offline": signed in, but everyone sees you as Offline (anyone may)
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    try {
      setOffline(localStorage.getItem(OFFLINE_KEY) === "1");
      // "Remember Me" (like the app): the MIG ID is filled in next time
      const saved = localStorage.getItem(REMEMBER_ID_KEY);
      if (saved) {
        setLoginId(saved);
        setRememberMe(true);
      }
    } catch {
      // storage blocked
    }
  }, []);
  const [error, setError] = useState("");
  // 🫨 a login error shakes the two fields (like the app)
  const [shake, setShake] = useState(false);
  useEffect(() => {
    if (!error) return;
    setShake(true);
    const t = setTimeout(() => setShake(false), 400);
    return () => clearTimeout(t);
  }, [error]);
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    setError("");

    const cleanId = loginId.trim();

    if (!cleanId || !password) {
      setError("Please enter your MIG ID and password.");
      return;
    }

    try {
      setLoading(true);

      const authEmail = cleanId.includes("@")
        ? cleanId.toLowerCase()
        : migAliasEmail(cleanId);

      // Stay signed in like the app (closing / minimising the browser used to
      // sign you out when "Remember Me" was off). "Remember Me" now only
      // remembers the MIG ID, same as the app.
      await setPersistence(auth, browserLocalPersistence);
      try {
        if (rememberMe) localStorage.setItem(REMEMBER_ID_KEY, cleanId);
        else localStorage.removeItem(REMEMBER_ID_KEY);
      } catch {
        // storage blocked
      }

      const cred = await signInWithEmailAndPassword(
        auth,
        authEmail,
        password
      );

      // 🔑 Offer to save the ID + password in the browser's own password manager
      // (Google Password Manager on Chrome) — next time it fills them in. The
      // site itself never stores the password.
      try {
        const PC = (window as unknown as { PasswordCredential?: new (d: { id: string; password: string; name?: string }) => Credential }).PasswordCredential;
        if (PC && navigator.credentials?.store) {
          await navigator.credentials.store(new PC({ id: cleanId, password, name: cleanId }));
        }
      } catch {
        // not supported here — the browser may still offer to save on its own
      }

      // Same as the app: every login writes the presence — ONLINE, or OFFLINE
      // when "Login as Offline" is ticked (anyone may be shown as Offline).
      try {
        localStorage.setItem(OFFLINE_KEY, offline ? "1" : "0");
      } catch {
        // storage blocked
      }
      await updateDoc(doc(db, "users", cred.user.uid), {
        isInvisible: false,
        presenceStatus: offline ? "OFFLINE" : "ONLINE",
      }).catch((err) => console.error("presence on login failed", err));

      // 🗑 Signing in again cancels a pending "Delete my account" (7 days).
      try {
        const { data } = await cancelAccountDeletion({});
        if (data?.cancelled) window.alert("Welcome back! Your account deletion was cancelled.");
      } catch {
        // not important for signing in
      }

      requestWelcomeSplash();
      router.push("/");
      router.refresh();
    } catch (err: any) {
      console.error(err);

      if (
        err?.code === "auth/invalid-credential" ||
        err?.code === "auth/wrong-password" ||
        err?.code === "auth/user-not-found"
      ) {
        setError("Incorrect MIG ID or password.");
      } else if (err?.code === "auth/too-many-requests") {
        // Firebase stopped logins from this device for a while (too many tries)
        setError("Too many login attempts from this device. Please wait 30–60 minutes and try again.");
      } else {
        setError(err?.message || "Login failed.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    // 🌙 the app's Night log in (NightLogin.kt)
    <AuthPage>
      <FitToScreen>
        {/* 🌙 / ☀️ the only theme switch here; the full choice (with Auto) is in Settings */}
        <div className="flex w-full justify-end">
          <NightRound icon={dark ? "sun" : "moon"} label={dark ? "Light theme" : "Dark theme"} onClick={() => setThemeMode(dark ? "light" : "dark")} />
        </div>
        <Link href="/welcome" aria-label="About miGlife" className="mt-1.5 block">
          <NightLogo w={148} />
        </Link>
        <p className="nt-display mt-6 text-center text-[34px] font-extrabold leading-[37px]">
          Your rooms
          <br />
          are waiting.
        </p>
        <p className="mt-2.5 text-center text-[15px] text-[var(--nt-soft)]">Log in with your miG ID to keep chatting.</p>

        <div className="mt-[18px] w-full">
          {/* the mascots sit on the card's top edge */}
          <MascotRow />
          <div className="rounded-[32px] border border-[var(--nt-line)] bg-[var(--nt-surface)] px-3.5 pb-[18px] pt-4 shadow-[0_14px_34px_-18px_rgba(107,92,200,.45)]">
            {/* a real form, so the browser recognises the ID + password and offers to save / fill them */}
            <form
              className={`space-y-2.5 ${shake ? "login-shake" : ""}`}
              onSubmit={(e) => {
                e.preventDefault();
                handleLogin();
              }}
            >
              <AuthField icon="at" bad={!!error} id="identifier" type="text" value={loginId} onChange={(e) => setLoginId(e.target.value)} placeholder="miG ID" autoComplete="username" autoCapitalize="none" />
              <AuthField
                icon="lock"
                bad={!!error}
                id="password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                autoComplete="current-password"
                trailing={<EyeButton shown={showPassword} onClick={() => setShowPassword(!showPassword)} />}
              />
              <button type="submit" hidden aria-hidden tabIndex={-1} />
            </form>
            {error && <p className="px-1.5 pt-2 text-[14px] font-medium text-[var(--nt-error)]">{error}</p>}

            <div className="mt-2.5 flex items-center justify-between gap-2">
              <button type="button" role="switch" aria-checked={rememberMe} onClick={() => setRememberMe(!rememberMe)} className="flex items-center gap-2.5 whitespace-nowrap px-1 py-1.5 text-[15px] font-medium">
                <NightToggle on={rememberMe} />
                Remember me
              </button>
              <Link href="/forgot-password" className="whitespace-nowrap px-1 py-2 text-[15px] font-semibold text-[var(--nt-link)]">
                Forgot password?
              </Link>
            </div>
            <button type="button" onClick={handleLogin} disabled={loading} className={`${NIGHT_PRIMARY} mt-3 h-[54px] w-full text-[17px]`}>
              {loading ? "Logging in…" : "Log in"}
            </button>
            <button type="button" role="switch" aria-checked={offline} onClick={() => setOffline(!offline)} className="mt-3 flex w-full items-center gap-2.5 px-1 py-1 text-left text-[14px] font-medium text-[var(--nt-soft)]">
              <span className="min-w-0 flex-1">Appear offline after login</span>
              <NightToggle on={offline} />
            </button>
          </div>
        </div>

        <Link href="/register" className="mt-4 px-3.5 py-2.5 text-[15.5px] text-[var(--nt-soft)]">
          New here? <span className="font-bold text-[var(--nt-ink)]">Create a miG ID</span>
        </Link>
        {/* Android app download (the link miglife sets in miglife secret) */}
        <AndroidDownload />
      </FitToScreen>
    </AuthPage>
  );
}

// 📱 The whole login page fits on the phone's screen — no scrolling. When it is
// taller than the screen it is shrunk (zoom) to fit; the tallest screen height
// seen is used, so the keyboard opening doesn't shrink it further.
function FitToScreen({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const [zoom, setZoom] = useState(1);
  useEffect(() => {
    let tallest = 0;
    let width = window.innerWidth;
    const fit = () => {
      const el = ref.current;
      if (!el) return;
      if (window.innerWidth !== width) {
        // turned the phone: start again
        width = window.innerWidth;
        tallest = 0;
      }
      tallest = Math.max(tallest, window.innerHeight);
      // its height at full size
      const was = el.style.zoom;
      el.style.zoom = "1";
      const natural = el.getBoundingClientRect().height;
      el.style.zoom = was;
      if (natural > 0) setZoom(Math.max(0.6, Math.min(1, tallest / natural)));
    };
    fit();
    const t = setTimeout(fit, 400); // after the fonts / pictures settle
    window.addEventListener("resize", fit);
    return () => {
      clearTimeout(t);
      window.removeEventListener("resize", fit);
    };
  }, []);
  return (
    <section
      ref={ref}
      style={{ zoom }}
      className="relative mx-auto flex w-full max-w-[460px] flex-col items-center px-5 pb-6 pt-3"
    >
      {children}
    </section>
  );
}

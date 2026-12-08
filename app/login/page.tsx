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
import { setThemeMode, useThemeMode, type ThemeMode } from "../../lib/theme";

const REMEMBER_ID_KEY = "migwith.rememberedId";
const OFFLINE_KEY = "migwith.loginOffline";

export default function LoginPage() {
  const router = useRouter();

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
    // 🍑 2026-12-08 (like the app, login design H + E): a cream page with a peach band on
    // top, the big blue "mig" pill with its orange "life" badge, and everything else in one
    // white card that the little "life" friends peek over. The same on every theme (inline
    // colours, so the Dark theme does not repaint it).
    <main className="login-page relative min-h-dvh overflow-x-hidden" style={{ background: P.bg, color: P.ink }}>
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0" style={{ height: 330, background: P.top, borderBottomLeftRadius: "50% 40px", borderBottomRightRadius: "50% 40px" }} />
      <FitToScreen>
        <Link href="/welcome" aria-label="About miGlife" className="relative mt-2 block">
          <MigPillLogo />
        </Link>

        <p className="mt-5 text-[25px] font-extrabold tracking-tight" style={{ color: P.ink }}>Join the Fun!</p>
        <p className="mt-1 text-[14px]" style={{ color: P.muted }}>Log in to continue chatting</p>

        <div className="relative mt-6 w-full rounded-[24px] bg-white px-4 pb-[18px]" style={{ boxShadow: "0 12px 30px -10px rgba(200,112,48,.35)" }}>
          {/* the little "life" friends peek up over the fields */}
          <div className="flex justify-center"><MascotRow /></div>

          {/* a real form, so the browser recognises the ID + password and offers to save / fill them */}
          <form
            className={`space-y-1.5 ${shake ? "login-shake" : ""}`}
            onSubmit={(e) => {
              e.preventDefault();
              handleLogin();
            }}
          >
            <label className="peach-field flex h-[52px] items-center gap-3 rounded-[14px] px-3.5">
              <PersonIcon />
              <input
                id="identifier"
                type="text"
                value={loginId}
                onChange={(e) => setLoginId(e.target.value)}
                placeholder="Username"
                autoComplete="username"
                aria-label="Username"
                className="min-w-0 flex-1 bg-transparent text-[17px] font-semibold outline-none"
                style={{ color: "#1E1208", caretColor: P.orange }}
              />
            </label>
            <label className="peach-field flex h-[52px] items-center gap-3 rounded-[14px] px-3.5">
              <LockIcon />
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                autoComplete="current-password"
                aria-label="Password"
                className="min-w-0 flex-1 bg-transparent text-[17px] font-semibold outline-none"
                style={{ color: "#1E1208", caretColor: P.orange }}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="shrink-0 p-1"
                style={{ color: "#BE9A80" }}
              >
                <EyeIcon open={showPassword} />
              </button>
            </label>
            <button type="submit" hidden aria-hidden tabIndex={-1} />
          </form>

          <div className="mt-2.5 flex w-full items-center justify-between gap-3">
            <AppSwitch checked={rememberMe} onChange={setRememberMe} label="Remember me" />
            <AppSwitch checked={offline} onChange={setOffline} label="Login as offline" right />
          </div>

          {error && (
            <p className="mt-2.5 text-center text-[15px]" style={{ color: "#C7341A" }}>{error}</p>
          )}

          {/* a round orange button with a darker orange edge under it */}
          <button
            type="button"
            onClick={handleLogin}
            disabled={loading}
            className="mt-[18px] block h-[58px] w-full rounded-[26px] pb-1.5 transition active:translate-y-[2px] disabled:opacity-60"
            style={{ background: P.orangeDeep }}
          >
            <span className="flex h-full w-full items-center justify-center rounded-[26px] text-[17px] font-bold text-white" style={{ background: P.orange }}>
              {loading ? "…" : "Login"}
            </span>
          </button>
          <Link
            href="/register"
            className="mt-3 flex h-[54px] w-full items-center justify-center rounded-[26px] text-[17px] font-bold transition active:scale-[.98]"
            style={{ background: P.soft, color: P.link }}
          >
            Create Account
          </Link>
          <div className="mt-3.5 text-center">
            <Link href="/forgot-password" className="text-[15px] font-semibold" style={{ color: P.link }}>
              Forgot password?
            </Link>
          </div>
        </div>

        {/* ── APPEARANCE ── */}
        <div className="mb-3 mt-6 flex w-full items-center gap-2.5 text-[11px] font-bold tracking-[0.16em]" style={{ color: P.muted }}>
          <span className="h-px flex-1" style={{ background: P.line }} />
          APPEARANCE
          <span className="h-px flex-1" style={{ background: P.line }} />
        </div>
        {/* ☀️ / 🌙 / 📱 Light, Dark or Auto (same choice as Settings › Appearance) */}
        <LoginThemeChoice />
        {/* Android app download (the link miglife sets in miglife secret) */}
        <AndroidDownload />
      </FitToScreen>
    </main>
  );
}

// 🍑 the login page's colours (the app's PeachBg / PeachTop / PeachOrange …)
const P = {
  bg: "#FFFAF5",
  top: "#FFE7D3",
  orange: "#F2711C",
  orangeDeep: "#B94F0B",
  soft: "#FFF1E6",
  line: "#F6DCC6",
  ink: "#2B1406",
  text: "#33200F",
  muted: "#6E4122",
  link: "#B54500",
};

/** 🎈 the big blue "mig" pill; it drops in and bounces, then the orange "life" badge spins in. */
function MigPillLogo() {
  return (
    <div className="relative h-[132px] w-[226px] login-pill-drop">
      <div
        className="absolute bottom-1 left-0 flex h-[106px] w-[196px] items-center justify-center rounded-[53px] pb-1.5 text-[60px] font-black tracking-[-1px] text-white"
        style={{ background: "linear-gradient(180deg,#5BA0E4,#3C77BA)", boxShadow: "0 14px 24px -10px rgba(40,80,140,.55)" }}
      >
        mig
      </div>
      <div
        className="login-badge-spin absolute right-0 top-0 flex h-[66px] w-[66px] items-center justify-center rounded-full text-[21px] font-black text-white"
        style={{ background: "linear-gradient(180deg,#F08A3C,#C9601F)", border: "3px solid #8A3E12" }}
      >
        life
      </div>
    </div>
  );
}

/** 🎈 six little "life" friends (plain shapes, our own) peek up one by one and blink now and then. */
function MascotRow() {
  const bodies = ["#F6C744", "#C9B8FF", "#4FB6E8", "#9BD86A", "#F39A3B", "#FAD4DC"];
  const mouths = [0, 1, 2, 0, 1, 1]; // 0 grin · 1 smile · 2 "o"
  const mouthPath = (m: number) =>
    m === 0 ? "M16 33 L36 33 Q34 42 26 42 Q18 42 16 33 Z" : m === 1 ? "M17 34 Q26 44 35 34 Z" : "M22 35 Q26 31 30 35 Q26 41 22 35 Z";
  return (
    <div className="flex items-end gap-0.5" aria-hidden>
      {bodies.map((body, i) => (
        <div key={i} className="h-[44px] w-[50px] overflow-hidden">
          <svg viewBox="0 0 52 46" className="login-peek h-full w-full" style={{ animationDelay: `${900 + i * 120}ms` }}>
            <ellipse cx="26" cy="38" rx="24" ry="26" fill={body} />
            <ellipse cx="26" cy="11" rx="12" ry="7" fill="#E0752B" />
            <text x="26" y="14" textAnchor="middle" fontSize="8" fontWeight="800" fill="#fff">life</text>
            <g className="login-blink" style={{ animationDelay: `${i * 280}ms` }}>
              <ellipse cx="19" cy="28" rx="3.2" ry="3.2" fill="#1B2240" />
              <ellipse cx="33" cy="28" rx="3.2" ry="3.2" fill="#1B2240" />
            </g>
            <path d={mouthPath(mouths[i])} fill="#C0392B" stroke="#1B2240" strokeWidth="1.5" strokeLinejoin="round" />
          </svg>
        </div>
      ))}
    </div>
  );
}

/** Two-part picker (Modern | Classic, Glass | Blue): the chosen half is a white pill. */
function LoginSegment({ options, value, onPick }: { options: [string, string][]; value: string; onPick: (id: string) => void }) {
  return (
    <div className="mb-2 flex w-full rounded-xl p-[3px]" style={{ background: P.soft, border: `1px solid ${P.line}` }}>
      {options.map(([id, label]) => (
        <button
          key={id}
          type="button"
          onClick={() => onPick(id)}
          className={`flex-1 whitespace-nowrap rounded-[9px] py-2 text-[14px] transition ${
            value === id ? "bg-white font-bold shadow-[0_2px_6px_-2px_rgba(200,112,48,.4)]" : "font-medium"
          }`}
          style={{ color: value === id ? "#C85500" : "#5E3B20" }}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

/** A rounded tick box with its label. */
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
      className="relative z-10 mx-auto flex w-full max-w-sm flex-col items-center px-[18px] pb-5 pt-6"
    >
      {children}
    </section>
  );
}

// ☀️ Light / 🌙 Dark / 📱 Auto: the same choice as Settings › Appearance.
function LoginThemeChoice() {
  const mode = useThemeMode();
  return (
    <LoginSegment
      options={[
        ["light", "☀️ Light"],
        ["dark", "🌙 Dark"],
        ["auto", "📱 Auto"],
      ]}
      value={mode}
      onPick={(id) => setThemeMode(id as ThemeMode)}
    />
  );
}

/** A small on/off switch with its label (Remember me / Login as offline). */
function AppSwitch({ checked, onChange, label, right }: { checked: boolean; onChange: (v: boolean) => void; label: string; right?: boolean }) {
  const sw = (
    <span
      className="relative h-[21px] w-9 shrink-0 rounded-full transition-colors"
      style={{ background: checked ? P.orange : "#F1D8C4" }}
    >
      <span
        className={`absolute top-[2.5px] h-4 w-4 rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,.3)] transition-all ${checked ? "left-[17.5px]" : "left-[2.5px]"}`}
      />
    </span>
  );
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex items-center gap-2 whitespace-nowrap text-left text-[14px] font-semibold"
      style={{ color: P.text }}
    >
      {!right && sw}
      {label}
      {right && sw}
    </button>
  );
}

const ICON = "peach-icon h-[22px] w-[22px] shrink-0";
function PersonIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={ICON} aria-hidden>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1Z" />
    </svg>
  );
}
function LockIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={ICON} aria-hidden>
      <rect x="5" y="10" width="14" height="11" rx="3" />
      <path d="M8 10V7a4 4 0 0 1 8 0v3M12 14.5v2" />
    </svg>
  );
}
function EyeIcon({ open }: { open: boolean }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className="h-6 w-6" aria-hidden>
      <path d="M12 5c-5 0-9 4.5-10 7 1 2.5 5 7 10 7s9-4.5 10-7c-1-2.5-5-7-10-7Zm0 11a4 4 0 1 1 0-8 4 4 0 0 1 0 8Zm0-2.2a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6Z" />
      {open && <path d="M3 3l18 18" stroke="currentColor" strokeWidth="2" />}
    </svg>
  );
}


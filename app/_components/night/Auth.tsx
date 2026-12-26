"use client";

// 🌙 The pieces of the signed-out pages (Log in, Create ID, Forgot password), like
// the app's NightLogin.kt / NightCreate.kt. Looks only.
import { useEffect, useState } from "react";
import { NightIcon } from "./parts";
import type { NightIconName } from "../../../lib/nightIcons";

/** The soft light behind these pages: violet from the top, a warm glow bottom right. */
export function AuthPage({ children }: { children: React.ReactNode }) {
  return (
    <main data-night="" data-nodark="" className="nt nt-auth relative min-h-dvh overflow-x-hidden">
      {children}
    </main>
  );
}

/** Is the page dark right now? */
export function useIsDark(): boolean {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const html = document.documentElement;
    const read = () => setDark(html.dataset.theme === "dark_night");
    read();
    const watch = new MutationObserver(read);
    watch.observe(html, { attributes: true, attributeFilter: ["data-theme"] });
    return () => watch.disconnect();
  }, []);
  return dark;
}

/** A text field: an icon, the words, a blue ring while typing and a red one for an error. */
export function AuthField({ icon, bad, trailing, ...input }: { icon: NightIconName; bad?: boolean; trailing?: React.ReactNode } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className={`nt-field flex h-14 items-center gap-3 px-4 ${bad ? "bad" : ""}`}>
      <NightIcon name={icon} size={20} className="text-[var(--nt-muted)]" />
      <input
        {...input}
        aria-label={input["aria-label"] || input.placeholder}
        className="min-w-0 flex-1 bg-transparent text-[16.5px] font-medium text-[var(--nt-ink)] outline-none placeholder:font-normal placeholder:text-[var(--nt-muted)] disabled:opacity-60"
      />
      {trailing}
    </label>
  );
}

export function EyeButton({ shown, onClick }: { shown: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-label={shown ? "Hide password" : "Show password"} className="-mr-2 flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full text-[var(--nt-muted)]">
      <NightIcon name={shown ? "eyeOff" : "eye"} size={20} />
    </button>
  );
}

export function NightToggle({ on }: { on: boolean }) {
  return (
    <span className={`relative h-7 w-12 shrink-0 rounded-full border transition-colors ${on ? "border-transparent bg-[#3D7BFF]" : "border-[var(--nt-line)] bg-[var(--nt-raise)]"}`}>
      <span className={`absolute top-[3px] h-5 w-5 rounded-full transition-all ${on ? "left-[23px] bg-white" : "left-[3px] bg-[#8A84AE]"}`} />
    </span>
  );
}

const MASCOTS = ["#F6C744", "#C4B2FF", "#45B0EC", "#86D560", "#F59A38", "#FBC4DA"];

/** One little "life" friend: a dome with a face. mood 0 grin, 1 smile, 2 "o". */
export function NightMascot({ color, mood, width = 43, delay = 0, blink = 0 }: { color: number; mood: number; width?: number; delay?: number; blink?: number }) {
  const mouth =
    mood === 0 ? "M21 40 H39 Q37 49 30 49 Q23 49 21 40 Z" : mood === 1 ? "M23 41 Q30 50 37 41 Z" : "M26.5 43 Q30 37 33.5 43 Q30 49 26.5 43 Z";
  return (
    <span aria-hidden className="block overflow-hidden" style={{ width, height: width * 0.95 }}>
      <svg viewBox="0 0 60 57" className="login-peek h-full w-full" style={{ animationDelay: `${delay}ms` }}>
        <path d="M0 57 V36 C0 16 13 8 30 8 C47 8 60 16 60 36 V57 Z" fill={MASCOTS[color]} />
        <path d="M7 30 Q9 17 22 13" fill="none" stroke="#fff" strokeOpacity="0.45" strokeWidth="3.2" strokeLinecap="round" />
        <g className="login-blink" style={{ animationDelay: `${blink}ms` }}>
          {[21, 39].map((x) => (
            <g key={x}>
              <ellipse cx={x} cy="32" rx="3.4" ry="3.8" fill="#1B1638" />
              <circle cx={x + 1.1} cy="30.4" r="1.2" fill="#fff" />
            </g>
          ))}
        </g>
        <path d={mouth} fill="#C8372D" stroke="#1B1638" strokeWidth="1.6" strokeLinejoin="round" />
        <rect x="16" y="0" width="28" height="14" rx="7" fill="#fff" />
        <rect x="17.2" y="1.2" width="25.6" height="11.6" rx="5.8" fill="#F07A1F" />
        <text x="30" y="10" textAnchor="middle" fontSize="8.4" fontWeight="800" fill="#fff">life</text>
      </svg>
    </span>
  );
}

/** The six friends: they peek up one by one and blink now and then. */
export function MascotRow() {
  return (
    <div data-notranslate="" className="flex items-end justify-between px-3.5">
      {[0, 1, 2, 0, 1, 1].map((mood, i) => (
        <NightMascot key={i} color={i} mood={mood} delay={250 + i * 90} blink={i * 280} />
      ))}
    </div>
  );
}

export const AuthNote = ({ tone = "muted", children }: { tone?: "muted" | "bad" | "ok" | "link"; children: React.ReactNode }) => (
  <p className={`px-2.5 text-[13.5px] font-medium ${tone === "bad" ? "text-[var(--nt-error)]" : tone === "ok" ? "text-[var(--nt-green)]" : tone === "link" ? "text-[var(--nt-link)]" : "text-[var(--nt-muted)]"}`}>{children}</p>
);

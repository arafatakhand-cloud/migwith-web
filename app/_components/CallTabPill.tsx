"use client";

import { useEffect, useState } from "react";
import { onCallView, setCallMinimized, type CallView } from "../../lib/calls";

// 📞 D "Call Tab" (miglife 2026-12-10): while a call is put away (⌄ Minimize), a green
// tab in the top bar shows the time; tap it to go back to the call screen.
export function CallTabPill() {
  const [v, setV] = useState<CallView | null>(null);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const off = onCallView(setV);
    return () => void off();
  }, []);
  const show = !!v && !!v.minimized;
  useEffect(() => {
    if (!show) return;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [show]);
  if (!v || !show) return null;
  const live = v.status === "accepted";
  const s = Math.max(0, Math.floor((now - v.acceptedAtMs) / 1000));
  const time = live
    ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`
    : v.status === "ringing" || v.status === "starting" ? "Calling…" : v.status === "connecting" ? "…" : "Ended";
  return (
    <button
      type="button"
      onClick={() => setCallMinimized(false)}
      aria-label={`Back to the call with ${v.peer}`}
      title={`Call with ${v.peer} — tap to open`}
      className="ml-1.5 flex shrink-0 items-center gap-1.5 rounded-full bg-[#16A34A] px-2.5 py-1.5 text-[12px] font-black tabular-nums text-white shadow-[0_2px_6px_rgba(22,163,74,.45)] active:scale-95"
    >
      <span className="flex items-end gap-[2px]" aria-hidden>
        {[6, 10, 7, 12, 8].map((h, i) => (
          <span key={i} className={`w-[3px] rounded-full bg-white ${live ? "animate-pulse" : ""}`} style={{ height: h, animationDelay: `${i * 120}ms` }} />
        ))}
      </span>
      {time}
    </button>
  );
}

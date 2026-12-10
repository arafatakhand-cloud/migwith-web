"use client";

import { useEffect, useState } from "react";
import { useSession } from "./AppSession";
import { acceptCall, declineCall, hangUp, listenIncoming, onCallView, ringIncoming, setCallMinimized, toggleMute, toggleSpeaker, type CallView } from "../../lib/calls";

// 📞 The call screens (2026-11-24): a friend calling (Decline / Accept) and the
// call itself (time, Mute, Speaker, End). Shown over every page.

function fmt(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}` : `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

const LABEL: Record<string, string> = {
  starting: "Calling…",
  ringing: "Ringing…",
  connecting: "Connecting…",
  declined: "Call declined",
  cancelled: "Call ended",
  missed: "No answer",
  ended: "Call ended",
  busy: "On another call",
};

export default function CallHost() {
  const { user, username } = useSession();
  const [v, setV] = useState<CallView | null>(null);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const off = onCallView(setV);
    return () => void off();
  }, []);
  useEffect(() => {
    if (!user?.uid) return;
    return listenIncoming({ uid: user.uid }, (id, from) => ringIncoming({ uid: user.uid }, id, from));
  }, [user?.uid]);
  useEffect(() => {
    if (!v || v.status !== "accepted") return;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [v]);
  // leaving the page with a call open hangs it up
  useEffect(() => {
    if (!v) return;
    const bye = () => void hangUp();
    window.addEventListener("pagehide", bye);
    return () => window.removeEventListener("pagehide", bye);
  }, [v]);

  if (!v || !username) return null;
  const incoming = v.role === "callee" && v.status === "ringing";
  const live = v.status === "accepted";
  const sub = live ? fmt(now - v.acceptedAtMs) : v.error || LABEL[v.status] || "";
  // ⏱ the last minute of a limited call: how long is left
  const leftMs = live && v.maxSec ? v.acceptedAtMs + v.maxSec * 1000 - now : Infinity;
  // ⌄ put away: the call goes on, a green tab in the top bar brings this screen back
  if (v.minimized && !incoming) return null;

  // ⚪ D "Calm" on white (miglife 2026-12-10): a white screen, line icons, Mic / Speaker in rings
  // (filled dark when on) and a wide red "End call"
  return (
    <div data-nodark className="fixed inset-0 z-[90] flex justify-center bg-black/40" role="dialog" aria-label="Audio call">
      <div className="relative flex h-full w-full max-w-[480px] flex-col items-center bg-white pt-[max(70px,env(safe-area-inset-top))] text-[#1F2430]">
        {/* ⌄ Minimize: keep talking and chat — the call becomes a green tab in the top bar */}
        {!incoming && (
          <button
            type="button"
            onClick={() => setCallMinimized(true)}
            aria-label="Minimize call"
            className="absolute left-4 top-[max(18px,env(safe-area-inset-top))] flex items-center gap-1.5 rounded-full bg-[#F1F3F6] px-3 py-1.5 text-[13px] font-bold text-[#4B5263] active:scale-95"
          >
            <span className="text-[16px] leading-none">⌄</span> Minimize
          </button>
        )}
        <div className="text-[13px] tracking-[2px] text-[#8B93A3]">{incoming ? "INCOMING AUDIO CALL" : "AUDIO CALL"}</div>
        <div className="mt-3 max-w-[90%] truncate text-[30px] font-bold" data-notranslate>
          {v.peer}
        </div>
        <div className={`mt-1.5 text-[16px] ${live ? "text-[20px] tabular-nums" : ""} ${v.error ? "text-[#DC2626]" : "text-[#6B7385]"}`}>{sub}</div>
        <div className="relative mt-11 h-[150px] w-[150px]">
          {(incoming || v.status === "ringing") && (
            <span className="absolute -inset-[26px] animate-ping rounded-full border-2 border-[#F2711C]/20 [animation-duration:2.4s]" />
          )}
          <span className="flex h-full w-full items-center justify-center rounded-full border-4 border-white bg-[#FFE7D3] text-[64px] font-black text-[#C2410C] shadow-[0_10px_28px_-10px_rgba(31,36,48,.35)]">
            {(v.peer[0] || "?").toUpperCase()}
          </span>
        </div>
        {live && <div className="mt-10 text-[14px] text-[#8B93A3]">🔒 Only you two can hear this call</div>}
        {leftMs <= 60000 && leftMs > 0 && (
          <div className="mt-3 rounded-full bg-[#FEF3C7] px-3 py-1 text-[13px] font-bold text-[#B45309]">⏱ Call time ends in {fmt(leftMs)}</div>
        )}
        {(v.status === "connecting" || v.status === "ringing") && v.relay !== false && v.relayCheck && (
          <div className="mt-6 text-[12px] text-[#8B93A3]">{v.relayCheck === "ok" ? "🛰 Relay: OK" : "🛰 Relay: not reachable from this network"}</div>
        )}
        {v.status === "connecting" && v.relay === false && (
          <div className="mx-8 mt-8 rounded-xl bg-[#FEF3C7] px-4 py-2.5 text-center text-[12.5px] text-[#92400E]">
            ⚠️ No relay server (TURN) — some Wi-Fi and mobile networks can't connect.
            {v.relayWhy && <span className="mt-1 block text-[11px] text-[#B45309]">({v.relayWhy})</span>}
          </div>
        )}

        <div className="absolute inset-x-0 bottom-[max(48px,env(safe-area-inset-bottom))] flex flex-col items-center gap-5 px-6">
          {incoming ? (
            <div className="flex w-full justify-around">
              <CallBtn label="Decline" cls="bg-[#EF4444] text-white shadow-[0_6px_16px_rgba(239,68,68,.35)]" onClick={() => void declineCall()}><EndIcon /></CallBtn>
              <CallBtn label="Accept" cls="bg-[#22C55E] text-white shadow-[0_6px_16px_rgba(34,197,94,.35)]" onClick={() => void acceptCall()}>
                <span className="inline-flex rotate-[135deg]"><EndIcon /></span>
              </CallBtn>
            </div>
          ) : (
            <>
              <div className="flex w-full justify-around">
                <CallBtn label={v.muted ? "Mic off" : "Mute"} cls={v.muted ? "bg-[#1F2430] text-white" : "border-[1.5px] border-[#D5D9E0] text-[#1F2430]"} onClick={toggleMute}>
                  <MicIcon off={v.muted} />
                </CallBtn>
                <CallBtn label="Speaker" cls={v.speaker ? "bg-[#1F2430] text-white" : "border-[1.5px] border-[#D5D9E0] text-[#1F2430]"} onClick={toggleSpeaker}>
                  <SpeakerIcon />
                </CallBtn>
              </div>
              <button
                type="button"
                onClick={() => void hangUp()}
                className="flex h-[54px] w-[200px] items-center justify-center gap-2 rounded-full bg-[#EF4444] text-[15px] font-bold text-white shadow-[0_6px_16px_rgba(239,68,68,.35)] active:scale-95"
              >
                <EndIcon /> End call
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

const MicIcon = ({ off = false }: { off?: boolean }) => (
  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <rect x="9" y="3" width="6" height="11" rx="3" />
    <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
    {off && <path d="M4 4l16 16" />}
  </svg>
);
const SpeakerIcon = () => (
  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M4 9v6h4l5 4V5L8 9H4z" />
    <path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" />
  </svg>
);
const EndIcon = () => (
  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M3 14.5c5-5 13-5 18 0l-2.2 2.2a1.2 1.2 0 0 1-1.6.1l-2.3-1.7a1.2 1.2 0 0 1-.4-1.3l.4-1.4a11 11 0 0 0-5.8 0l.4 1.4a1.2 1.2 0 0 1-.4 1.3l-2.3 1.7a1.2 1.2 0 0 1-1.6-.1L3 14.5z" />
  </svg>
);

function CallBtn({ label, cls, onClick, children }: { label: string; cls: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="flex flex-col items-center gap-2 text-[13px] font-semibold text-[#4B5263]">
      <span className={`flex h-[66px] w-[66px] items-center justify-center rounded-full transition active:scale-95 ${cls}`}>{children}</span>
      {label}
    </button>
  );
}

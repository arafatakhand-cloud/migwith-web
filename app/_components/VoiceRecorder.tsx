"use client";

import { BAR_BTN, MIC_BG, MIC_REC_BG, MicGlyph, SEND_VOICE_BG, SendGlyph } from "./ChatBar";
import { NightIcon } from "./night/parts";
import { useEffect, useRef, useState } from "react";

// 🎤 Voice message recorder: tap to record up to 60 s (same as the app),
// then send or cancel the clip. The parent uploads the recording.

export const MAX_VOICE_MS = 60_000;

// Formats the browser can record, best match for the app (audio/mp4) first.
const TYPES = ["audio/mp4", "audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus"];

function pickType(): string {
  if (typeof MediaRecorder === "undefined") return "";
  return TYPES.find((t) => MediaRecorder.isTypeSupported(t)) || "";
}

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

// Heights of the little bars drawn for a recording waiting to be sent.
const WAVE = [0.35, 0.6, 0.9, 0.5, 0.75, 1, 0.55, 0.8, 0.4, 0.7, 0.95, 0.5, 0.65, 0.3];

export function VoiceRecorder({
  disabled,
  onSend,
  onError,
  onActive,
  size,
}: {
  disabled: boolean;
  /** Bigger buttons and bar: "md" for the room bar, "night" inside the private chat box. */
  size?: "md" | "night";
  /** True while recording or while a clip waits, so the parent hides the text box. */
  onActive?: (active: boolean) => void;
  onSend: (audio: Blob, seconds: number) => Promise<void>;
  onError: (message: string) => void;
}) {
  // Like the app: TAP 🎤 to start recording (no popup), tap ■ to stop. The
  // clip then waits in the chat box with ✕ (cancel) and ➤ (send); nothing is
  // sent by itself.
  const [state, setState] = useState<"idle" | "recording" | "review" | "sending">("idle");
  const [seconds, setSeconds] = useState(0);
  const [blob, setBlob] = useState<Blob | null>(null);

  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const stopAt = useRef<ReturnType<typeof setTimeout> | null>(null);
  const starting = useRef(false);
  const began = useRef(0);
  const discard = useRef(false);

  const cleanupStream = () => {
    if (timer.current) clearInterval(timer.current);
    if (stopAt.current) clearTimeout(stopAt.current);
    timer.current = null;
    stopAt.current = null;
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
  };

  // Stop the mic if the page closes mid-recording; an unsent clip is dropped.
  useEffect(
    () => () => {
      discard.current = true;
      if (recorder.current?.state === "recording") recorder.current.stop();
      cleanupStream();
    },
    []
  );

  useEffect(() => {
    onActive?.(state !== "idle");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  const start = async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      onError("Voice recording is not supported in this browser.");
      return;
    }
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.current = s;
      const type = pickType();
      const r = new MediaRecorder(s, type ? { mimeType: type } : undefined);
      const chunks: Blob[] = [];
      r.ondataavailable = (e) => e.data.size > 0 && chunks.push(e.data);
      r.onstop = () => {
        cleanupStream();
        const secs = Math.min(MAX_VOICE_MS / 1000, Math.max(1, Math.round((Date.now() - began.current) / 1000)));
        const b = new Blob(chunks, { type: (r.mimeType || type || "audio/webm").split(";")[0] });
        if (discard.current || b.size === 0) {
          if (!discard.current) onError("The recording is empty, so nothing was sent.");
          discard.current = false;
          setState("idle");
          return;
        }
        setSeconds(secs);
        setBlob(b);
        setState("review");
      };
      recorder.current = r;
      discard.current = false;
      r.start();
      began.current = Date.now();
      setSeconds(0);
      setState("recording");
      timer.current = setInterval(() => setSeconds(Math.floor((Date.now() - began.current) / 1000)), 250);
      // Still recording at 60 s: stops by itself and waits in the box.
      stopAt.current = setTimeout(() => r.state === "recording" && r.stop(), MAX_VOICE_MS);
    } catch (err: any) {
      cleanupStream();
      onError(
        err?.name === "NotAllowedError"
          ? "Microphone permission was denied. Allow it in your browser to send voice messages."
          : "Could not start the microphone."
      );
    } finally {
      starting.current = false;
    }
  };

  // Tap 🎤: start. Tap ■ while recording: stop, the clip waits in the box.
  const onTap = () => {
    if (disabled && state !== "recording") return;
    if (state === "recording") {
      if (recorder.current?.state === "recording") recorder.current.stop();
      return;
    }
    if (state === "review" || state === "sending") {
      onError("Send or cancel the recording first.");
      return;
    }
    if (starting.current) return;
    starting.current = true;
    start();
  };

  const reset = () => {
    setBlob(null);
    setSeconds(0);
    setState("idle");
  };

  const send = async () => {
    if (!blob) return;
    setState("sending");
    try {
      await onSend(blob, seconds);
      reset();
    } catch (err: any) {
      onError(err?.message || "Voice message could not be sent.");
      setState("review");
    }
  };

  // 🌙 inside the Night message box: the bar first, its button on the right
  if (size === "night") {
    const round = "flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full disabled:opacity-40";
    if (state === "idle")
      return (
        <button type="button" onClick={onTap} disabled={disabled} aria-label="Record a voice message" title="Record a voice message" className={`${round} text-[var(--nt-soft)]`}>
          <NightIcon name="mic" size={21} />
        </button>
      );
    if (state === "recording")
      return (
        <>
          <div className="flex h-[38px] min-w-0 flex-1 items-center gap-[9px] pl-4 pr-2">
            <span className="h-2.5 w-2.5 shrink-0 animate-pulse rounded-full bg-[var(--nt-error)]" />
            <span className={`text-[14.5px] font-semibold ${seconds >= MAX_VOICE_MS / 1000 - 10 ? "text-[#FF7A1A]" : "text-[var(--nt-ink)]"}`}>
              {clock(seconds)} / {clock(MAX_VOICE_MS / 1000)}
            </span>
            <span className="ml-auto truncate text-[12.5px] text-[var(--nt-muted)]">Tap to stop</span>
          </div>
          <button type="button" onClick={onTap} aria-label="Stop recording" title="Stop recording" className={`${round} bg-[var(--nt-error)]`}>
            <span className="block h-3 w-3 rounded-[3px] bg-white" />
          </button>
        </>
      );
    return (
      <>
        <button type="button" onClick={reset} disabled={state === "sending"} aria-label="Cancel recording" className={`${round} text-[var(--nt-error)]`}>
          <NightIcon name="trash" size={19} />
        </button>
        <div className="flex h-[38px] min-w-0 flex-1 items-center gap-0.5 overflow-hidden">
          {[...WAVE, ...WAVE].map((h, i) => (
            <span key={i} className="w-[2.5px] shrink-0 rounded-sm bg-[var(--nt-link)]" style={{ height: `${h * 20}px` }} />
          ))}
        </div>
        <span className="pr-2.5 text-[13px] font-semibold text-[var(--nt-soft)]">{seconds}s</span>
        <button type="button" onClick={send} disabled={state === "sending"} aria-label="Send voice message" className={`${round} bg-gradient-to-br from-[#3D7BFF] to-[#8B5CFF] text-white`}>
          {state === "sending" ? "…" : <NightIcon name="send" size={18} />}
        </button>
      </>
    );
  }

  const btn = size === "md" ? "flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full" : BAR_BTN;
  const barH = size === "md" ? "h-[40px]" : "h-9";

  const mic = (
    <button
      type="button"
      onClick={onTap}
      disabled={disabled && state !== "recording"}
      title={state === "recording" ? "Stop recording" : "Record a voice message"}
      className={`${btn} select-none disabled:opacity-40 ${state === "recording" ? "chat-mic-rec border-2" : "glass-shine"}`}
      style={state === "recording" ? MIC_REC_BG : MIC_BG}
    >
      {state === "recording" ? <span className="block h-[11px] w-[11px] rounded-[2.5px] bg-white" /> : <MicGlyph />}
    </button>
  );

  if (state === "idle") return mic;

  return (
    <>
      {mic}
      {state === "recording" ? (
        <div className={`flex ${barH} min-w-0 flex-1 items-center gap-2 rounded-full border-[1.5px] border-red-300 bg-white px-3`}>
          <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-red-500" />
          <span className={`text-sm font-bold ${seconds >= MAX_VOICE_MS / 1000 - 10 ? "text-amber-600" : "text-[#0B2A5B]"}`}>
            {clock(seconds)} / {clock(MAX_VOICE_MS / 1000)}
          </span>
          <span className="ml-auto truncate text-xs text-[#7A8599]">Tap ■ to stop</span>
        </div>
      ) : (
        <>
          {/* The finished clip waits right in the chat box. */}
          <div className={`flex ${barH} min-w-0 flex-1 items-center rounded-full border border-[#E2B93B]/45 bg-gradient-to-r from-[#0B2A5B] to-[#1E6FD9] pl-1 pr-3`}>
            <button
              type="button"
              onClick={reset}
              disabled={state === "sending"}
              aria-label="Cancel recording"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-red-500/90 text-sm font-bold text-white disabled:opacity-40"
            >
              ✕
            </button>
            <span className="ml-2 text-[13px]">🎤</span>
            <div className="ml-1.5 flex min-w-0 flex-1 items-center gap-0.5 overflow-hidden">
              {WAVE.map((h, i) => (
                <span key={i} className="w-0.5 shrink-0 rounded-sm bg-[#E2B93B]/80" style={{ height: `${h * 18}px` }} />
              ))}
            </div>
            <span className="text-xs font-bold text-white">{seconds}s</span>
          </div>
          <button
            type="button"
            onClick={send}
            disabled={state === "sending"}
            aria-label="Send voice message"
            className={`${btn} disabled:opacity-50`}
            style={SEND_VOICE_BG}
          >
            {state === "sending" ? "⏳" : <SendGlyph />}
          </button>
        </>
      )}
    </>
  );
}

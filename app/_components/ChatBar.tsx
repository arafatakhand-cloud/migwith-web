"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { EmoteEditor, type EmoteEditorHandle } from "./EmoteEditor";
import { EmojiPicker } from "./EmojiPicker";
import { withEmotes } from "./Emote";
import { MediaChooser } from "./MediaChooser";
import { NightIcon } from "./night/parts";

// 🌙 The room's text bar, like the app's NightRoomBar: a round ⋮ (and Luxury Bet's ▶),
// then one box with photo, the words, 🎉, 🙂 and send / mic inside.

export function ChatBar({
  text,
  setText,
  inputRef,
  onSend,
  canSend,
  placeholder,
  maxLength,
  disabled,
  onGift,
  giftDisabled,
  onMore,
  photo,
  voice,
  voiceActive,
  extra,
  reply,
  onSticker,
  attachment,
  wish,
}: {
  text: string;
  setText: (v: string) => void;
  inputRef: React.RefObject<EmoteEditorHandle | null>;
  onSend: () => void;
  canSend: boolean;
  placeholder: string;
  maxLength: number;
  disabled?: boolean;
  onGift?: () => void;
  /** ⋮ opens the caller's own menu (the room menu) instead of the small gift menu. */
  /** ⋮ tapped — gets the button's spot on screen, so the menu can open right above it. */
  onMore?: (anchor?: DOMRect) => void;
  giftDisabled?: boolean;
  photo: { onFile: (f: File | undefined) => void; disabled: boolean; uploading: boolean; title: string; accept?: string };
  /** The <VoiceRecorder>; while it records it takes over the row. */
  voice: React.ReactNode;
  voiceActive: boolean;
  /** Extra round buttons after ⋮ (Luxury Bet's ▶), hidden while recording. */
  extra?: React.ReactNode;
  /** Replying to someone (swipe right on their message): shown above the bar. */
  reply?: { sender: string; snippet: string; color?: string; onCancel: () => void } | null;
  /** 🎨 send a sticker (the emoji panel gets a Stickers tab) */
  onSticker?: (s: import("../../lib/stickers").PickedSticker) => void;
  /** 🖼 a picked photo waiting above the bar (C2): sent with the text on ➤ */
  attachment?: { src: string; onRemove: () => void; onEdit?: () => void } | null;
  /** 🎉 the Wishes button, next to 🙂 */
  wish?: React.ReactNode;
}) {
  const [moreOpen, setMoreOpen] = useState(false);
  const [mediaOpen, setMediaOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);
  // The message box grows with the text, up to 4 lines.
  useLayoutEffect(() => {
    const el = inputRef.current?.el();
    if (!el) return;
    // Empty: one line, whatever the hint text does in a narrow box.
    if (!text) {
      el.style.height = "";
      return;
    }
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 80)}px`;
  }, [text, voiceActive, inputRef]);
  // 😊 emotes open here, under the bar (like the app's emoji box)
  const [emoteSlot, setEmoteSlot] = useState<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!moreOpen) return;
    const close = (e: PointerEvent) => {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) setMoreOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [moreOpen]);

  return (
    <div data-chatbar="">
      <div data-nodark="" className="nt">
        {/* 🖼 the waiting photo: the pencil edits it, ✕ removes it */}
        {attachment && (
          <div className="mx-3 mt-1.5 flex items-center rounded-[18px] border border-[var(--nt-line)] bg-[var(--nt-surface)] p-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={attachment.src} alt="Photo to send" className="h-[54px] w-[54px] shrink-0 rounded-[13px] object-cover" />
            <div className="min-w-0 flex-1 px-3">
              <p className="text-[14.5px] font-semibold">1 photo</p>
              <p className="truncate text-[12.5px] text-[var(--nt-muted)]">Add a few words if you like</p>
            </div>
            {attachment.onEdit && (
              <button type="button" onClick={attachment.onEdit} aria-label="Edit photo" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--nt-link)]">
                <NightIcon name="edit" size={19} />
              </button>
            )}
            <button type="button" onClick={attachment.onRemove} aria-label="Remove photo" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--nt-soft)]">
              <NightIcon name="close" size={18} />
            </button>
          </div>
        )}
        {reply && <ReplyCard reply={reply} />}
        <div className="flex items-end gap-2 px-3 py-[7px]">
          {/* ⋮ more */}
          <div ref={moreRef} className="relative mb-0.5 shrink-0">
            <button
              type="button"
              onClick={(e) => (onMore ? onMore(e.currentTarget.getBoundingClientRect()) : setMoreOpen((v) => !v))}
              aria-label="More"
              aria-expanded={moreOpen}
              className="flex h-[42px] w-[42px] items-center justify-center rounded-full border border-[var(--nt-line)] bg-[var(--nt-surface)] transition active:scale-95"
            >
              <NightIcon name="moreV" size={20} />
            </button>
            {moreOpen && (
              <div className="absolute bottom-full left-0 z-40 mb-2 w-[200px] rounded-[22px] border border-[var(--nt-line)] bg-[var(--nt-surface)] p-1.5 shadow-2xl">
                {onGift && (
                  <button
                    type="button"
                    disabled={giftDisabled}
                    onClick={() => {
                      setMoreOpen(false);
                      onGift();
                    }}
                    className="flex w-full items-center gap-[13px] rounded-[14px] px-3 py-[11px] text-left text-[14.5px] font-medium disabled:opacity-40"
                  >
                    <NightIcon name="gift" size={19} className="text-[var(--nt-soft)]" />
                    Send a gift
                  </button>
                )}
              </div>
            )}
          </div>

          {!voiceActive && extra && <div className="mb-0.5 flex shrink-0 items-center">{extra}</div>}

          {/* While recording (or a clip waits) the recorder takes over the box. It
              always stays in the same slot below, so it keeps its state. */}
          <div
            className={`flex min-h-[46px] min-w-0 flex-1 items-center rounded-[23px] border bg-[var(--nt-surface)] px-[5px] ${voiceActive ? "border-[var(--nt-error)]" : "border-[var(--nt-line)]"}`}
          >
            {!voiceActive && (
              <>
                {/* 📷 Camera · 🎥 Record · 🖼 Gallery (MediaChooser) */}
                <span className="flex h-[44px] shrink-0 items-center self-end">
                  <button
                    type="button"
                    title={photo.title}
                    aria-label={photo.title}
                    onClick={() => setMediaOpen(true)}
                    className={`flex h-[34px] w-[34px] items-center justify-center rounded-full text-[var(--nt-soft)] ${photo.disabled || photo.uploading ? "pointer-events-none opacity-40" : ""}`}
                  >
                    {photo.uploading ? "…" : <NightIcon name="photo" size={20} />}
                  </button>
                </span>
                {/* 🙂 the box shows emotes as pictures (EmoteEditor); Enter sends. */}
                <EmoteEditor
                  ref={inputRef}
                  value={text}
                  onChange={(v) => setText(v.replace(/\u200B/g, "").replace(/\r/g, "").slice(0, maxLength))}
                  newLineOnEnter
                  // 🖼 a GIF / sticker from the keyboard (or a pasted picture) → the same as 📷
                  onImage={photo.disabled ? undefined : (f) => photo.onFile(f)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      if (canSend) onSend();
                    }
                  }}
                  disabled={disabled}
                  placeholder={placeholder}
                  className="my-3 h-5 min-w-0 flex-1 resize-none overflow-y-auto bg-transparent pl-1 pr-1 text-[15px] leading-5 outline-none"
                />
                <span className="flex h-[44px] shrink-0 items-center self-end">
                  {wish && <span className="flex items-center">{wish}</span>}
                  <EmojiPicker
                    inputRef={inputRef}
                    value={text}
                    onChange={(v) => setText(v.slice(0, maxLength))}
                    disabled={disabled}
                    inline
                    night
                    dockTo={emoteSlot}
                    onSticker={onSticker}
                  />
                </span>
              </>
            )}
            <span className={voiceActive ? "flex min-w-0 flex-1 items-center" : "flex h-[44px] shrink-0 items-center self-end pl-[3px]"}>
              {(text.trim() || attachment) && !voiceActive ? (
                // ➤ send (also for a waiting photo with nothing written — it goes alone)
                <button
                  type="button"
                  // Like the app: tapping ➤ never takes the focus off the message box,
                  // so the keyboard stays open for the next line.
                  onPointerDown={(e) => e.preventDefault()}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={onSend}
                  disabled={!canSend}
                  aria-label="Send"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#3D7BFF] to-[#8B5CFF] text-white active:scale-95 disabled:opacity-50"
                >
                  <NightIcon name="send" size={17} />
                </button>
              ) : (
                // 🎤 when the box is empty
                voice
              )}
            </span>
          </div>
        </div>
      </div>
      <MediaChooser
        open={mediaOpen}
        onClose={() => setMediaOpen(false)}
        onFile={photo.onFile}
        accept={photo.accept || "image/*"}
        allowPhoto={(photo.accept || "image/*").includes("image")}
        allowVideo={(photo.accept || "").includes("video")}
      />
      {/* only the phone's real safe area (iPhone home bar) — no extra strip
          between the bar and the keyboard / Android buttons */}
      <div style={{ height: "env(safe-area-inset-bottom)" }} />
      <div ref={setEmoteSlot} />
    </div>
  );
}

/** 💬 2026-12-03 (miglife picked C, like the app): a floating reply card — the person's
 *  letter and name in their own colour, the line with emote pictures, ✕; it slides up when
 *  it opens and pulling it DOWN cancels the reply (the typed words stay). */
function ReplyCard({ reply }: { reply: { sender: string; snippet: string; color?: string; onCancel: () => void } }) {
  const [dy, setDy] = useState(0);
  const start = useRef<number | null>(null);
  const color = reply.color || "#2F80ED";
  const end = () => {
    if (dy > 56) reply.onCancel();
    setDy(0);
    start.current = null;
  };
  return (
    <div
      key={reply.sender + "|" + reply.snippet}
      className="reply-card mx-3 mb-0.5 mt-1 flex touch-none items-center gap-2 rounded-[18px] border border-[var(--nt-line)] bg-[var(--nt-surface)] py-[7px] pl-2.5 pr-1.5"
      style={{ transform: dy ? `translateY(${dy}px)` : undefined, opacity: dy ? Math.max(0, 1 - dy / 90) : undefined }}
      onPointerDown={(e) => {
        start.current = e.clientY;
        (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (start.current == null) return;
        setDy(Math.max(0, e.clientY - start.current));
      }}
      onPointerUp={end}
      onPointerCancel={end}
    >
      <span className="h-[34px] w-1 shrink-0 rounded" style={{ background: color }} />
      <span
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[14px] font-black text-white"
        style={{ background: `linear-gradient(135deg, ${color}BF, ${color})` }}
      >
        {reply.sender.trim().slice(0, 1).toUpperCase()}
      </span>
      <div className="min-w-0 flex-1">
        <p data-notranslate className="truncate text-[13px] font-bold" style={{ color }}>
          ↩ {reply.sender}
        </p>
        <p data-notranslate className="truncate text-[13px] text-[var(--nt-soft)]">
          {withEmotes(reply.snippet, 13)}
        </p>
      </div>
      <button
        type="button"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={reply.onCancel}
        aria-label="Cancel reply"
        className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-full text-[var(--nt-muted)]"
      >
        <NightIcon name="close" size={16} />
      </button>
    </div>
  );
}

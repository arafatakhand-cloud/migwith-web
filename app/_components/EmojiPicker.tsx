"use client";

import { useEffect, useRef, useState } from "react";
import type { EmoteEditorHandle } from "./EmoteEditor";
import { createPortal } from "react-dom";
import { NightIcon } from "./night/parts";
import { EmotePanel } from "./Emote";
import { StickerPanel } from "./StickerPanel";
import type { PickedSticker } from "../../lib/stickers";
import { removeLastEmoteOrChar } from "../../lib/emotes";

// 🙂 button (⌨️ while open, like the app) that opens the miglife emote panel (the app's emoji panel); a tap
// adds that emote's code (":c12", ";a3" …) at the cursor. With `dockTo` the
// panel opens UNDER the chat bar, in the keyboard's place, like the app.

export function EmojiPicker({
  inputRef,
  value,
  onChange,
  disabled,
  inline = false,
  night = false,
  dockTo,
  onSticker,
}: {
  inputRef: React.RefObject<EmoteEditorHandle | null>;
  value: string;
  onChange: (next: string) => void;
  disabled?: boolean;
  /** Borderless 😊 sitting inside the text box (the popup opens to the left). */
  inline?: boolean;
  /** 🌙 the Night message box: a line icon instead of the emoji. */
  night?: boolean;
  /** Element under the chat bar the panel opens in (the app's place for it). */
  dockTo?: HTMLElement | null;
  /** 🎨 With this, the panel gets "Emoji | Stickers" tabs; a sticker tap sends it. */
  onSticker?: (s: PickedSticker) => void;
}) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"emoji" | "stickers">("emoji");
  const boxRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  // where the next emote goes while the docked panel is open (the text box is
  // not focused then, so it has no caret of its own)
  const caretRef = useRef<number | null>(null);

  // ⌨️ one at a time, like the app: tapping the text box (the phone keyboard
  // comes up) closes the emote panel
  useEffect(() => {
    if (!open || !dockTo) return;
    const el = inputRef.current?.el();
    if (!el) return;
    const onFocus = () => setOpen(false);
    el.addEventListener("focus", onFocus);
    return () => el.removeEventListener("focus", onFocus);
  }, [open, dockTo, inputRef]);

  // Close when tapping anywhere else (the text box too: the keyboard takes its place).
  // On "click", not "pointerdown": closing on the press moved the chat bar down
  // before the finger came up, so ➤ Send needed a second tap. Now the tap sends
  // first (one tap, like the app) and the panel closes after it.
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      const t = e.target as Node;
      if (boxRef.current?.contains(t) || panelRef.current?.contains(t)) return;
      setOpen(false);
    };
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, [open]);

  // Like the app: the code goes in with a space after it, at the cursor.
  const insert = (code: string) => {
    const el = inputRef.current;
    const docked = !!dockTo;
    const start = Math.min(value.length, docked ? (caretRef.current ?? value.length) : (el?.getCaret() ?? value.length));
    const end = start;
    const before = value.slice(0, start);
    const piece = (before && !/\s$/.test(before) ? " " : "") + code + " ";
    const next = (before + piece + value.slice(end)).slice(0, 1000);
    onChange(next);
    const caret = Math.min(start + piece.length, next.length);
    if (docked) {
      // the keyboard stays away: just remember the spot for the next emote
      caretRef.current = caret;
      return;
    }
    requestAnimationFrame(() => {
      el?.setCaret(caret);
    });
  };

  // 🎨 a sticker goes straight out, and the panel closes (like the video)
  const pickSticker = (st: PickedSticker) => {
    setOpen(false);
    onSticker?.(st);
  };
  const tabs = onSticker ? (
    <div className="flex gap-1.5 bg-white px-2 pb-1 pt-2">
      {(["emoji", "stickers"] as const).map((t) => (
        <button
          key={t}
          type="button"
          onClick={() => setTab(t)}
          className={`flex-1 rounded-full py-1.5 text-[13px] font-bold ${tab === t ? "bg-[#1565D8] text-white" : "bg-[#EEF3FB] text-[#1565D8]"}`}
        >
          {t === "emoji" ? "😊 Emoji" : "🎨 Stickers"}
        </button>
      ))}
    </div>
  ) : null;

  return (
    <div ref={boxRef} className="relative flex">
      <button
        type="button"
        onClick={() => {
          if (open) {
            // ⌨️ like the app: emotes away, the keyboard comes back.
            setOpen(false);
            // the caret goes back where the emotes were being added
            const pos = caretRef.current ?? value.length;
            requestAnimationFrame(() => inputRef.current?.setCaret(pos));
            return;
          }
          // Docked like the app: the phone keyboard goes away while the emotes show.
          if (dockTo) {
            const el = inputRef.current;
            const box = el?.el();
            caretRef.current = box && document.activeElement === box ? el!.getCaret() : value.length;
            el?.blur();
          }
          setOpen(true);
        }}
        disabled={disabled}
        title={open ? "Keyboard" : "Emoji"}
        aria-label={open ? "Keyboard" : "Emoji"}
        aria-expanded={open}
        className={
          night
            ? "flex h-9 w-9 items-center justify-center rounded-full text-[var(--nt-soft)] disabled:opacity-40"
            : inline
            ? "flex h-8 w-8 items-center justify-center rounded-full text-xl disabled:opacity-40"
            : `rounded-xl border px-2.5 text-lg sm:px-3 disabled:opacity-40 ${
                open ? "border-[#2F80ED] bg-[#DCEBFB]" : "border-[#D5E3F5] bg-[#F4F9FF] hover:bg-[#EAF4FE]"
              }`
        }
      >
        {night ? <NightIcon name={open ? "keyboard" : "smile"} size={21} /> : open ? "⌨️" : "🙂"}
      </button>
      {open &&
        dockTo &&
        createPortal(
          <div ref={panelRef}>
            {tabs}
            {tab === "stickers" && onSticker ? (
              <StickerPanel docked onPick={pickSticker} />
            ) : (
              <EmotePanel docked onPick={insert} onBackspace={() => onChange(removeLastEmoteOrChar(value))} />
            )}
          </div>,
          dockTo
        )}
      {open && !dockTo && (
        <div ref={panelRef} className={`absolute bottom-full ${inline ? "right-0" : "left-0"} z-40 mb-3 w-[min(360px,calc(100vw-16px))]`}>
          {tabs}
          {tab === "stickers" && onSticker ? (
            <StickerPanel onPick={pickSticker} />
          ) : (
            <EmotePanel onPick={insert} onBackspace={() => onChange(removeLastEmoteOrChar(value))} />
          )}
        </div>
      )}
    </div>
  );
}

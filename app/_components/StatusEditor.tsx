"use client";

import { useEffect, useState } from "react";

/* ✨ The status editor: a card, a rounded writing box with a live
   word bar, one-tap ready statuses and emojis, big gradient buttons — like the app. */
const QUICK_STATUSES = ["😊 Available", "💬 Free to chat", "🎮 Playing games", "🎵 Listening to music", "📚 Studying", "💼 At work", "😴 Sleeping", "📵 Busy"];
const QUICK_EMOJIS = ["😀", "😍", "😎", "🥰", "🔥", "✨", "💯", "❤️", "🙏", "🌙"];
const BRAND = "linear-gradient(135deg, #1565D8, #3B7BF0, #7B5CF0)";
const wordCount = (t: string) => t.trim().split(/\s+/).filter(Boolean).length;
const limitWords = (t: string) => {
  const words = t.trim().split(/\s+/).filter(Boolean);
  if (words.length <= 120) return t;
  return words.slice(0, 120).join(" ");
};

export function StatusEditor({ value, onChange, onCancel, onSave }: { value: string; onChange: (v: string) => void; onCancel: () => void; onSave: () => void | Promise<void> }) {
  const [saving, setSaving] = useState(false);
  const words = wordCount(value);
  const near = words >= 110;
  // ⌨️ The phone keyboard: the sheet sits in the part of the screen you can
  // still see (above the keyboard) and scrolls inside when it doesn't fit —
  // the title and the box were pushed off the top before.
  const [vv, setVv] = useState<{ top: number; h: number } | null>(null);
  useEffect(() => {
    const v = window.visualViewport;
    if (!v) return;
    const upd = () => setVv({ top: v.offsetTop, h: v.height });
    upd();
    v.addEventListener("resize", upd);
    v.addEventListener("scroll", upd);
    return () => {
      v.removeEventListener("resize", upd);
      v.removeEventListener("scroll", upd);
    };
  }, []);
  const save = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await onSave();
    } finally {
      setSaving(false);
    }
  };
  return (
    <div
      className="fixed inset-x-0 top-0 z-50 flex h-[100dvh] items-end justify-center bg-[#0B1F3A]/[0.12] p-3 pb-safe sm:items-center"
      style={vv ? { top: vv.top, height: vv.h } : undefined}
      onClick={() => !saving && onCancel()}
    >
      <div
        className="max-h-full w-full max-w-md overflow-y-auto overscroll-contain rounded-[28px] border-[1.5px] border-white/[0.92] p-[18px] shadow-[inset_0_1px_1px_#fff,0_10px_30px_rgba(40,80,140,.22)]"
        style={{
          // a solid white card (the clear glass let the page show through)
          background: "linear-gradient(180deg, #ffffff, #f7faff)",
          backdropFilter: "blur(14px) saturate(1.4)",
          WebkitBackdropFilter: "blur(14px) saturate(1.4)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-[1.5px] border-white/85 text-xl shadow-[0_4px_10px_rgba(59,123,240,.45)]" style={{ background: BRAND }}>
            💬
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[19px] font-extrabold leading-6 text-[#0B2A5B]">Edit Status</p>
            <p className="text-xs text-[#5B6B8C]">Let your friends know what&apos;s on your mind</p>
          </div>
          <button type="button" onClick={onCancel} disabled={saving} aria-label="Close" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#D5E3F5] bg-[#F2F6FC] text-sm font-bold text-[#5B6B8C]">
            ✕
          </button>
        </div>

        <div className="relative mt-4">
          <textarea
            autoFocus
            value={value}
            onChange={(e) => onChange(limitWords(e.target.value))}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                save();
              }
            }}
            rows={4}
            placeholder="What are you thinking?"
            className="block min-h-[104px] w-full resize-none rounded-[18px] border-[1.5px] border-[#D5E3F5] bg-[#F5F9FF] px-3.5 pb-7 pt-3 text-base leading-[22px] text-[#0B2A5B] outline-none transition focus:border-[#3B7BF0] focus:shadow-[0_0_0_3px_rgba(59,123,240,.15)]"
          />
          {value && (
            <button type="button" onClick={() => onChange("")} className="absolute bottom-2 right-3 rounded-lg px-1 text-xs font-bold text-[#3B7BF0]">
              Clear
            </button>
          )}
        </div>

        <div className="mt-2 flex items-center gap-2.5">
          <div className="h-[5px] flex-1 overflow-hidden rounded-full bg-[#E3ECF7]">
            <div
              className="h-full rounded-full transition-[width]"
              style={{ width: `${Math.min(100, (words / 120) * 100)}%`, background: near ? "linear-gradient(90deg, #FF8A3D, #E5484D)" : BRAND }}
            />
          </div>
          <span className={`text-[11px] font-semibold ${near ? "text-[#E5484D]" : "text-[#5B6B8C]"}`}>{words}/120 words</span>
        </div>

        <p className="mt-3.5 text-xs font-bold text-[#0B2A5B]">✨ Quick status</p>
        <div className="no-scrollbar mt-1.5 flex gap-1.5 overflow-x-auto pb-0.5">
          {QUICK_STATUSES.map((q) => {
            const picked = value.trim() === q;
            return (
              <button
                key={q}
                type="button"
                onClick={() => onChange(q)}
                className={`shrink-0 whitespace-nowrap rounded-2xl border px-3 py-[7px] text-[13px] font-semibold ${picked ? "border-white/80 text-white" : "border-[#D5E3F5] text-[#0B2A5B]"}`}
                style={{ background: picked ? BRAND : "linear-gradient(180deg, #ffffff, #f2f6fc)" }}
              >
                {q}
              </button>
            );
          })}
        </div>

        <div className="no-scrollbar mt-2.5 flex gap-1 overflow-x-auto">
          {QUICK_EMOJIS.map((e) => (
            <button
              key={e}
              type="button"
              onClick={() => onChange(limitWords(value.trimEnd() + (value.trim() ? " " : "") + e))}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#D5E3F5] bg-[#F5F9FF] text-[19px]"
            >
              {e}
            </button>
          ))}
        </div>

        <div className="mt-[18px] flex gap-2.5">
          <button type="button" onClick={onCancel} disabled={saving} className="h-12 flex-1 rounded-3xl border-[1.5px] border-[#D5E3F5] bg-[#F2F6FC] text-[15px] font-bold text-[#5B6B8C]">
            Cancel
          </button>
          <button
            type="button"
            onClick={save}
            disabled={saving}
            className="h-12 flex-[1.4] rounded-3xl border-[1.5px] border-white/60 text-[15px] font-extrabold text-white shadow-[0_6px_14px_rgba(59,123,240,.4)] disabled:opacity-70"
            // a solid blue (no "linear-gradient" in the style), so the glass theme's white rule cannot turn it white
            style={{ background: "#3B7BF0" }}
          >
            {saving ? "Saving…" : "✓  Save status"}
          </button>
        </div>
      </div>
    </div>
  );
}

"use client";

import { useState } from "react";
import { WINNER_COLORS_MAX } from "../../../lib/winnerMarks";
import { WinnerNamePreview } from "../../_components/RainbowName";

// 🎄 The winners' name: 1 colour (a light runs along it) up to 5 (the name moves through
// them), moving or still. Same as the app (WinnerColorEdit).
const RAINBOW_FIVE = ["#E22636", "#EA7A0C", "#16A34A", "#1565D8", "#8B2BE2"];
const HEX = /^#?[0-9A-Fa-f]{6}$/;
const full = (h: string) => "#" + h.trim().replace(/^#/, "").toUpperCase();

export function WinnerColorEdit({
  swatches,
  saved,
  savedStill,
  busy,
  onSave,
}: {
  swatches: string[];
  saved: string[];
  savedStill: boolean;
  busy: boolean;
  onSave: (own: string[], still: boolean) => void;
}) {
  const [own, setOwn] = useState<string[]>(saved.length ? saved.map(full) : ["#E22636"]);
  const [slot, setSlot] = useState(0);
  const [still, setStill] = useState(savedStill);
  const at = Math.min(slot, own.length - 1);
  const good = own.filter((h) => HEX.test(h.trim())).map(full);
  const pick = (h: string) => setOwn(own.map((old, i) => (i === at ? h : old)));
  const rainbow = own.join() === RAINBOW_FIVE.join();

  return (
    <div className="mt-2.5 space-y-2.5">
      <div className="rounded-xl bg-[#F6F7FC] py-3 text-center text-[20px]">
        <WinnerNamePreview name="Contest Winner" own={good} still={still} />
      </div>

      {/* how it looks: moving or still · 🌈 fills the 5 places with the rainbow */}
      <div className="flex gap-1.5">
        {["Moving", "Still", "🌈 Rainbow"].map((label, i) => {
          const on = i === 2 ? rainbow : still === (i === 1);
          return (
            <button
              key={label}
              type="button"
              onClick={() => (i === 2 ? (setOwn(RAINBOW_FIVE), setSlot(0)) : setStill(i === 1))}
              className={`flex-1 rounded-full py-2 text-[13px] font-extrabold ${on ? "bg-[#1E3A8A] text-white" : "bg-[#EEF0FF] text-[#1E3A8A]"}`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {/* the 5 places: tap one to change it, + adds the next */}
      <div className="flex gap-1.5">
        {Array.from({ length: WINNER_COLORS_MAX }, (_, i) => {
          const filled = i < own.length;
          const next = i === own.length;
          return (
            <button
              key={i}
              type="button"
              aria-label={`Colour ${i + 1}`}
              disabled={!filled && !next}
              onClick={() => {
                if (next) setOwn([...own, [...swatches].reverse().find((s) => !own.some((h) => full(h) === s)) || "#CA8A04"]);
                setSlot(i);
              }}
              className={`flex h-11 flex-1 items-center justify-center rounded-xl ${i === at ? "border-2 border-[#1E3A8A]" : "border border-[#D9DDEA]"}`}
            >
              {filled ? (
                <span className="h-6 w-6 rounded-full" style={{ background: HEX.test(own[i].trim()) ? full(own[i]) : "#D9DDEA" }} />
              ) : (
                <span className={`text-[20px] font-bold ${next ? "text-[#1E3A8A]" : "text-[#C9CEDD]"}`}>+</span>
              )}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {swatches.map((s) => (
          <button
            key={s}
            type="button"
            aria-label={s}
            onClick={() => pick(s)}
            className="h-7 w-7 rounded-full"
            style={{ background: s, outline: full(own[at]) === s ? "3px solid #111" : undefined, outlineOffset: 2 }}
          />
        ))}
      </div>

      <div className="flex gap-1.5">
        <input
          value={own[at]}
          onChange={(e) => pick(e.target.value.slice(0, 7))}
          aria-label={`Colour ${at + 1}`}
          className="min-w-0 flex-1 rounded-lg border border-[#CCD3E0] px-2 py-1.5 text-[13px]"
        />
        <button
          type="button"
          disabled={own.length < 2}
          onClick={() => (setOwn(own.filter((_, i) => i !== at)), setSlot(Math.max(0, at - 1)))}
          className="rounded-lg border border-[#CCD3E0] px-2.5 py-1.5 text-[13px] disabled:opacity-40"
        >
          Remove
        </button>
      </div>

      <div className="flex gap-1.5">
        <button type="button" disabled={busy || !saved.length} onClick={() => onSave([], false)} className="flex-1 rounded-lg border border-[#CCD3E0] py-2 text-[13px] disabled:opacity-40">
          Reset
        </button>
        <button type="button" disabled={busy || good.length !== own.length} onClick={() => onSave(good, still)} className="flex-1 rounded-lg bg-[#1E3A8A] py-2 text-[13px] font-extrabold text-white disabled:opacity-50">
          Save
        </button>
      </div>
    </div>
  );
}

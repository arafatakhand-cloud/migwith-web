"use client";

import { useState } from "react";
import { lookColors, presetOf, type RainbowForm } from "../../lib/festivalRainbow";
import { SPECIAL_COLOR_STYLE_NAMES } from "../../lib/specialColor";
import { RainbowName, WinnerNamePreview } from "../_components/RainbowName";

// 🌈 Festival controls → Prizes → Rainbow ID colour (the app's FestivalRainbowBox).

const DAY_STEPS = [1, 3, 7, 10, 15, 20, 30, 45, 60, 90, 120, 180, 270, 365];
const OWN_START = "ff1744.ffc400.00c853.2979ff.d500f9";
const SWATCHES = ["ff1744", "e91e63", "d500f9", "7c3aed", "2979ff", "00b8d4", "00c853", "7cb342", "ffc400", "ff9100", "ff3d00", "b8860b", "111111", "ffffff"];
const PRESET_INK = [
  "#F0345B,#F28C00,#1FAE4B,#1793E6,#8A4DF0",
  "#FF3D81,#8A4DF0,#00B8D9",
  "#00C853,#00B0FF,#D500F9",
  "#F06292,#7986CB,#4DB6AC",
  "#FF3D00,#FF9100,#2979FF",
  "#B8860B,#E6A800,#8D6E1F",
];
const MEDAL = ["🥇", "🥈", "🥉"];
const place = (i: number) => (i === 0 ? "1st" : i === 1 ? "2nd" : i === 2 ? "3rd" : `${i + 1}th`);
const lookName = (look: string) => {
  const p = presetOf(look);
  return p === null ? "✏️ My own" : SPECIAL_COLOR_STYLE_NAMES[p];
};

function LookPreview({ look, className }: { look: string; className: string }) {
  const p = presetOf(look);
  return p === null ? (
    <WinnerNamePreview name="miGlife" className={className} own={lookColors(look)} still={look.endsWith("~")} />
  ) : (
    <RainbowName name="miGlife" style={p} className={className} />
  );
}

function Step({ children, disabled, onClick, label }: { children: string; disabled: boolean; onClick: () => void; label: string }) {
  return (
    <button type="button" aria-label={label} disabled={disabled} onClick={onClick} className="h-[30px] w-[30px] shrink-0 rounded-full bg-[#13204A] text-[17px] font-black text-white disabled:bg-[#C9D2E0]">
      {children}
    </button>
  );
}

function StepRow({ label, value, canLess, canMore, less, more }: { label: string; value: string; canLess: boolean; canMore: boolean; less: () => void; more: () => void }) {
  return (
    <div className="flex items-center gap-2">
      <span className="flex-1 text-[12.5px] font-bold">{label}</span>
      <Step label="Less" disabled={!canLess} onClick={less}>−</Step>
      <span className="w-[78px] rounded-[9px] border border-[#D5E3F5] bg-[#F7F9FC] py-1.5 text-center text-[13px] font-extrabold">{value}</span>
      <Step label="More" disabled={!canMore} onClick={more}>+</Step>
    </div>
  );
}

function TwoWay({ a, b, second, onPick }: { a: string; b: string; second: boolean; onPick: (second: boolean) => void }) {
  return (
    <div className="grid grid-cols-2 rounded-[10px] bg-[#F0F3F8] p-[3px]">
      {[a, b].map((label, i) => (
        <button key={label} type="button" onClick={() => onPick(i === 1)} className={`rounded-lg py-1.5 text-[11.5px] font-extrabold ${(i === 1) === second ? "bg-[#7B5CF0] text-white" : "text-[#6B7A99]"}`}>
          {label}
        </button>
      ))}
    </div>
  );
}

/** The six ready animations + "Make my own" (2 to 5 colours, moving or still). */
function LookPicker({ look, onPick }: { look: string; onPick: (look: string) => void }) {
  const preset = presetOf(look);
  const [slot, setSlot] = useState(0);
  const still = look.endsWith("~");
  const colors = look.replace(/~$/, "").split(".");
  const at = Math.min(slot, colors.length - 1);
  const send = (list: string[], stay = still) => onPick(list.join(".") + (stay ? "~" : ""));
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-[7px]">
        {PRESET_INK.map((ink, st) => (
          <button key={st} type="button" onClick={() => onPick(`r${st}`)} className={`rounded-full py-1.5 ${preset === st ? "border-2 border-[#7B5CF0] bg-[#F1EDFF]" : "border border-[#D5E3F5] bg-white"}`}>
            <span className="bg-clip-text text-[11.5px] font-extrabold text-transparent" style={{ backgroundImage: `linear-gradient(90deg, ${ink})` }}>
              {SPECIAL_COLOR_STYLE_NAMES[st]}
            </span>
          </button>
        ))}
      </div>
      <button type="button" onClick={() => preset !== null && onPick(OWN_START)} className={`w-full rounded-full py-2 text-[12px] font-extrabold ${preset === null ? "bg-[#13204A] text-white" : "bg-[#F0F3F8] text-[#13204A]"}`}>
        ✏️ Make my own
      </button>
      {preset === null && (
        <div className="space-y-2 rounded-xl bg-[#F7F6FD] p-2.5">
          <div className="flex items-center gap-[7px]">
            {colors.map((h, i) => (
              <button key={i} type="button" aria-label={`Colour ${i + 1}`} onClick={() => setSlot(i)} className={`h-8 w-8 rounded-full ${i === at ? "ring-[3px] ring-[#13204A]" : "ring-1 ring-[#CFD3E6]"} border-2 border-white`} style={{ background: `#${h}` }} />
            ))}
            <span className="flex-1" />
            <Step label="Remove colour" disabled={colors.length <= 2} onClick={() => { setSlot(Math.max(0, at - 1)); send(colors.filter((_, i) => i !== at)); }}>−</Step>
            <Step label="Add colour" disabled={colors.length >= 5} onClick={() => { setSlot(colors.length); send([...colors, SWATCHES.find((s) => !colors.includes(s)) || "ff1744"]); }}>+</Step>
          </div>
          <div className="flex gap-1.5 overflow-x-auto py-1">
            {SWATCHES.map((s) => (
              <button key={s} type="button" aria-label={`#${s}`} onClick={() => send(colors.map((old, i) => (i === at ? s : old)))} className={`h-7 w-7 shrink-0 rounded-full ${colors[at] === s ? "border-[3px] border-[#13204A]" : "border border-[#CFD3E6]"}`} style={{ background: `#${s}` }} />
            ))}
          </div>
          <p className="text-[10.5px] text-[#6B7A99]">Tap a dot, then tap its new colour · 2 to 5 colours</p>
          <TwoWay a="▶ Moving" b="❚❚ Still" second={still} onPick={(stay) => send(colors, stay)} />
        </div>
      )}
    </div>
  );
}

export function RainbowBox({ form, busy, onSwitch, onChange }: { form: RainbowForm; busy: boolean; onSwitch: () => void; onChange: (next: RainbowForm) => void }) {
  const [open, setOpen] = useState(0); // which place's colours are open
  const set = (patch: Partial<RainbowForm>) => onChange({ ...form, ...patch });
  const setLook = (i: number, look: string) => set({ looks: form.looks.map((l, j) => (j === i ? look : l)) });
  return (
    <div className="rounded-2xl p-[2px]" style={{ background: "linear-gradient(90deg,#ff4d6d,#ffb02e,#48d86b,#31b8ff,#9b6bff,#ff4dc4)" }}>
      <div className="space-y-2 rounded-[14px] bg-white p-[11px]">
        <div className="flex items-center gap-2">
          <span className="flex-1 text-[13.5px] font-extrabold">🌈 Rainbow ID colour</span>
          <button type="button" disabled={busy} onClick={onSwitch} aria-label="Rainbow colour on / off" className={`relative h-[19px] w-[34px] shrink-0 rounded-full ${form.on ? "bg-[#34C77B]" : "bg-[#C9D2E0]"}`}>
            <span className={`absolute top-[2px] h-[15px] w-[15px] rounded-full bg-white shadow transition-all ${form.on ? "left-[17px]" : "left-[2px]"}`} />
          </button>
        </div>
        <p className="text-[11px] text-[#6B7A99]">{form.on ? "Turns on by itself 10 minutes after the festival ends." : "OFF — nobody gets a colour."}</p>
        {form.on && (
          <>
            <StepRow label="🏆 Winners who get it" value={`Top ${form.top}`} canLess={form.top > 1} canMore={form.top < 25} less={() => set({ top: form.top - 1 })} more={() => set({ top: form.top + 1 })} />
            <StepRow
              label="📅 Colour stays"
              value={form.days === 0 ? "Always" : form.days === 1 ? "1 day" : `${form.days} days`}
              canLess={form.days > 1}
              canMore={form.days >= 1 && form.days < 365}
              less={() => set({ days: [...DAY_STEPS].reverse().find((d) => d < form.days) || 1 })}
              more={() => set({ days: DAY_STEPS.find((d) => d > form.days) || 365 })}
            />
            <label className="flex items-center gap-2 text-[11.5px] font-bold text-[#6B7A99]">
              <input type="checkbox" className="h-4 w-4 accent-[#13204A]" checked={form.days === 0} onChange={(e) => set({ days: e.target.checked ? 0 : 30 })} />
              Always (never ends)
            </label>
            <div className="border-t border-[#EEF2F7] pt-2 text-[12.5px] font-extrabold">🎨 Animation colour</div>
            <TwoWay a="Same for all" b="Different for each place" second={!form.same} onPick={(different) => set({ same: !different })} />
            {form.same ? (
              <>
                <LookPicker look={form.looks[0]} onPick={(look) => setLook(0, look)} />
                <div className="rounded-xl border border-[#D5E3F5] py-2 text-center">
                  <LookPreview look={form.looks[0]} className="text-[26px]" />
                  <p className="text-[10px] text-[#9AA2BF]">preview · how the ID looks</p>
                </div>
              </>
            ) : (
              form.looks.slice(0, form.top).map((look, i) => (
                <div key={i} className={`rounded-xl border ${open === i ? "border-[#7B5CF0]" : "border-[#D5E3F5]"}`}>
                  <button type="button" onClick={() => setOpen(open === i ? -1 : i)} aria-expanded={open === i} className="flex w-full items-center gap-2 px-2.5 py-2 text-left">
                    <span className="w-[30px] shrink-0 text-center text-[14px] font-black text-[#6B7A99]">{MEDAL[i] || `#${i + 1}`}</span>
                    <span className="w-9 shrink-0 text-[12px] font-extrabold">{place(i)}</span>
                    <LookPreview look={look} className="text-[16px]" />
                    <span className="ml-auto truncate text-[10.5px] font-bold text-[#6B7A99]">
                      {lookName(look)} {open === i ? "▴" : "▾"}
                    </span>
                  </button>
                  {open === i && (
                    <div className="px-2 pb-2.5">
                      <LookPicker look={look} onPick={(l) => setLook(i, l)} />
                    </div>
                  )}
                </div>
              ))
            )}
            <p className="text-[10.5px] text-[#6B7A99]">It shows above mentor, merchant and Style Studio colours. Press Save.</p>
          </>
        )}
      </div>
    </div>
  );
}

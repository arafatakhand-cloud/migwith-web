"use client";

import { useState } from "react";

// 🧾 Coin History (miglife 2026-12-15): 📅 own dates + the 💸 Spent box.
// Days are Bangladesh days ("yyyy-mm-dd"); the server counts both whole days,
// at most 60 days at a time. Same as the app (CoinHistDates.kt).

export type Range = { from: string; to: string };
export type Totals = {
  in: number;
  out: number;
  gifts: number;
  gift?: number;
  combo?: number;
  games?: number;
  spent?: number;
  net?: number;
  capped?: boolean;
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const pad = (n: number) => String(n).padStart(2, "0");
const keyOf = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;
const parts = (k: string) => k.split("-").map(Number);
const fmt = (n: number) => Math.abs(n).toLocaleString("en-US");

export function todayKey(): string {
  return new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 10);
}
const dayIdx = (k: string) => {
  const [y, m, d] = parts(k);
  return Date.UTC(y, m - 1, d) / 86400000;
};
const shift = (k: string, days: number) => {
  const [y, m, d] = parts(k);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
};
const shortDay = (k: string) => {
  const [, m, d] = parts(k);
  return `${d} ${MONTHS[m - 1]}`;
};
const longDay = (k: string) => {
  const [y, m, d] = parts(k);
  return `${d} ${MONTHS[m - 1]} ${y}`;
};
export const rangeLabel = (r: Range) => (r.from === r.to ? `📅 ${shortDay(r.from)}` : `📅 ${shortDay(r.from)} – ${shortDay(r.to)}`);

export function rangeText(fromMs?: number, toMs?: number): string {
  if (!fromMs) return "";
  const f = (ms: number) =>
    new Date(ms).toLocaleString("en-GB", { timeZone: "Asia/Dhaka", day: "2-digit", month: "short", hour: "numeric", minute: "2-digit", hour12: true });
  return `${f(fromMs)} → ${f(toMs || Date.now())} (Bangladesh time)`;
}

/** In · Out · 💸 Spent (🎁 🔥 🎮) · Net */
export function CoinSummary({ t, range }: { t: Totals; range: string }) {
  const hasNew = typeof t.spent === "number";
  const gift = hasNew ? t.gift || 0 : -t.gifts;
  const combo = t.combo || 0;
  const games = t.games || 0;
  const spent = hasNew ? t.spent || 0 : gift;
  const net = hasNew ? t.net || 0 : t.in + t.out;
  return (
    <div className="mt-2 space-y-1.5 text-center">
      <div className="flex gap-1.5">
        <div className="flex-1 rounded-[10px] bg-[#E9F7EF] p-1.5">
          <div className="text-[10.5px] text-[#2E7D32]">In</div>
          <b className="text-[#2E7D32]">+{fmt(t.in)}</b>
        </div>
        <div className="flex-1 rounded-[10px] bg-[#FDECEC] p-1.5">
          <div className="text-[10.5px] text-[#C62828]">Out</div>
          <b className="text-[#C62828]">−{fmt(t.out)}</b>
        </div>
      </div>
      <div className="rounded-[10px] bg-[#FFF3E0] p-1.5">
        <div className="text-[10.5px] text-[#B45309]">💸 Spent (Gifts + Combo + Games)</div>
        <b className="text-[#B45309]">{fmt(spent)}</b>
        <div className="mt-0.5 flex justify-center gap-3 text-[11px] font-bold text-[#7C4A03]">
          <span>🎁 {fmt(gift)}</span>
          <span>🔥 {fmt(combo)}</span>
          <span>🎮 {fmt(games)}</span>
        </div>
      </div>
      <div className="rounded-[10px] bg-[#EEF2FF] p-1.5">
        <div className="text-[10.5px] text-[#1E3A8A]">Net (In − Out)</div>
        <b className="text-[#1E3A8A]">
          {net > 0 ? "+" : net < 0 ? "−" : ""}
          {fmt(net)}
        </b>
      </div>
      {range && <p className="text-left text-[11px] text-[#5B6475]">{range}</p>}
      {t.capped && <p className="text-left text-[11px] text-[#B45309]">⚠️ Very many lines — the totals count the first 20,000. Pick fewer days.</p>}
    </div>
  );
}

/** 📅 Choose dates: tap the From day, then the To day. Up to 60 days, no future days. */
export function DateDialog({ initial, onClose, onPick }: { initial: Range | null; onClose: () => void; onPick: (r: Range) => void }) {
  const today = todayKey();
  const [from, setFrom] = useState(initial?.from || today);
  const [to, setTo] = useState(initial?.to || today);
  const [pickTo, setPickTo] = useState(false);
  const [ym, setYm] = useState(() => {
    const [y, m] = parts(initial?.to || today);
    return { y, m: m - 1 };
  });
  const span = dayIdx(to) - dayIdx(from) + 1;
  const tooLong = span > 60;
  const lead = new Date(Date.UTC(ym.y, ym.m, 1)).getUTCDay();
  const inMonth = new Date(Date.UTC(ym.y, ym.m + 1, 0)).getUTCDate();
  const canNext = keyOf(ym.y, ym.m, 1) < `${today.slice(0, 8)}01`;
  const move = (n: number) => setYm(({ y, m }) => ({ y: m + n < 0 ? y - 1 : m + n > 11 ? y + 1 : y, m: (m + n + 12) % 12 }));
  const [ty, tm] = parts(today);
  const lastY = tm === 1 ? ty - 1 : ty;
  const lastM = tm === 1 ? 11 : tm - 2;
  const lastDays = new Date(Date.UTC(lastY, lastM + 1, 0)).getUTCDate();
  const quick: [string, Range][] = [
    ["Yesterday", { from: shift(today, -1), to: shift(today, -1) }],
    ["This month", { from: keyOf(ty, tm - 1, 1), to: today }],
    ["Last month", { from: keyOf(lastY, lastM, 1), to: keyOf(lastY, lastM, lastDays) }],
  ];
  const cells: (number | null)[] = [...Array(lead).fill(null), ...Array.from({ length: inMonth }, (_, i) => i + 1)];
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center" onClick={onClose}>
      <div className="w-full max-w-[420px] space-y-2.5 rounded-t-[20px] bg-white p-3.5 sm:rounded-[20px]" onClick={(e) => e.stopPropagation()}>
        <b className="block text-[16px] text-[#111827]">📅 Choose dates</b>
        <div className="flex gap-2">
          {(
            [
              [false, "From", from],
              [true, "To", to],
            ] as const
          ).map(([isTo, l, v]) => (
            <button
              key={l}
              type="button"
              onClick={() => setPickTo(isTo)}
              className={`flex-1 rounded-[10px] border-[1.5px] px-2.5 py-1.5 text-left ${pickTo === isTo ? "border-[#2563EB] bg-[#EFF6FF]" : "border-[#CBD5E1] bg-white"}`}
            >
              <span className="block text-[11px] text-[#64748B]">{l}</span>
              <b className="text-[14px] text-[#111]">{longDay(v)}</b>
            </button>
          ))}
        </div>
        <div className="flex items-center">
          <button type="button" onClick={() => move(-1)} className="px-3.5 text-[22px] font-bold text-[#2563EB]">
            ‹
          </button>
          <b className="flex-1 text-center text-[14px]">
            {MONTHS_LONG[ym.m]} {ym.y}
          </b>
          <button type="button" disabled={!canNext} onClick={() => move(1)} className="px-3.5 text-[22px] font-bold text-[#2563EB] disabled:text-[#CBD5E1]">
            ›
          </button>
        </div>
        <div className="grid grid-cols-7 gap-[3px] text-center text-[12.5px]">
          {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
            <span key={`h${i}`} className="text-[12px] font-bold text-[#94A3B8]">
              {d}
            </span>
          ))}
          {cells.map((d, i) => {
            if (!d) return <span key={`e${i}`} />;
            const k = keyOf(ym.y, ym.m, d);
            const future = k > today;
            const edge = k === from || k === to;
            const inside = k > from && k < to;
            return (
              <button
                key={k}
                type="button"
                disabled={future}
                onClick={() => {
                  if (!pickTo || k < from) {
                    setFrom(k);
                    setTo(k);
                    setPickTo(true);
                  } else {
                    setTo(k);
                    setPickTo(false);
                  }
                }}
                className={`rounded-[8px] py-1.5 ${edge ? "bg-[#2563EB] font-bold text-white" : inside ? "bg-[#DBEAFE]" : ""} ${future ? "text-[#CBD5E1]" : ""}`}
              >
                {d}
              </button>
            );
          })}
        </div>
        <div className="flex gap-1.5">
          {quick.map(([l, r]) => (
            <button
              key={l}
              type="button"
              onClick={() => {
                setFrom(r.from);
                setTo(r.to);
                setPickTo(false);
                const [y, m] = parts(r.to);
                setYm({ y, m: m - 1 });
              }}
              className="rounded-[12px] bg-[#F1F5F9] px-2.5 py-1 text-[12px] font-semibold text-[#334155]"
            >
              {l}
            </button>
          ))}
        </div>
        {tooLong && <p className="text-[12px] text-[#DC2626]">Up to 60 days at a time — this is {span} days.</p>}
        <button
          type="button"
          disabled={tooLong}
          onClick={() => onPick({ from, to })}
          className="w-full rounded-[12px] bg-[#2563EB] py-2.5 text-[14px] font-bold text-white disabled:bg-[#93C5FD]"
        >
          Show
        </button>
        <p className="text-center text-[11px] text-[#94A3B8]">Up to 60 days at a time · Bangladesh time</p>
      </div>
    </div>
  );
}

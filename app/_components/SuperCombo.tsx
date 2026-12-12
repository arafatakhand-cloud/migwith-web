"use client";

import { useEffect, useRef, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { db, functions } from "../../lib/firebase";
import type { SessionMessage } from "../../lib/roomSession";

// 🔥 SUPER COMBO (2026-12-10, miglife's own design): the room card for a combo,
// the count-up animation when a new combo arrives, and the LEGEND banner.
type Combo = NonNullable<SessionMessage["combo"]>;

export const COMBO_TIERS: Record<string, { label: string; border: string; ink: string }> = {
  bronze: { label: "BRONZE", border: "linear-gradient(135deg,#F3C9A0,#B0703A)", ink: "#8A4B1C" },
  silver: { label: "SILVER", border: "linear-gradient(135deg,#F4F6F8,#9AA6B2)", ink: "#4B5563" },
  gold: { label: "GOLD", border: "linear-gradient(135deg,#FFE08A,#E9A21A,#F2711C)", ink: "#B45309" },
  legend: { label: "LEGEND", border: "linear-gradient(135deg,#C084FC,#EC4899,#F59E0B,#22D3EE)", ink: "#7C3AED" },
};
const joinCall = httpsCallable<{ roomId: string; comboId: string; count: number }, { ok: boolean; count: number }>(functions, "joinCombo");

function GiftPic({ c, size }: { c: Combo; size: number }) {
  // eslint-disable-next-line @next/next/no-img-element
  return c.imageUrl ? <img src={c.imageUrl} alt="" style={{ width: size * 0.78, height: size * 0.78, objectFit: "contain" }} /> : <span style={{ fontSize: size * 0.58 }}>{c.icon}</span>;
}

export function ComboCard({ c, roomName, myName, time }: { c: Combo; roomName: string; myName: string; time: string }) {
  const t = COMBO_TIERS[c.tier] || COMBO_TIERS.bronze;
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  // 🙏 one thanks per combo (2026-12-10, miglife): once sent, the button goes away (kept in this browser)
  const thanksKey = `migwith.comboThanks.${c.id}`;
  const [thanked, setThanked] = useState(false);
  useEffect(() => {
    try {
      setThanked(localStorage.getItem(thanksKey) === "1");
    } catch {
      /* storage blocked */
    }
  }, [thanksKey]);
  const open = c.joinUntil > now;
  useEffect(() => {
    if (!open) return;
    const id = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [open]);
  const me = myName.toLowerCase();
  const isReceiver = me === c.to.toLowerCase();
  const left = Math.max(0, Math.ceil((c.joinUntil - now) / 1000));
  const join = async () => {
    if (busy) return;
    setBusy(true);
    setErr("");
    try {
      await joinCall({ roomId: roomName, comboId: c.id, count: 10 });
    } catch (e) {
      setErr((e as Error)?.message || "Could not join.");
    } finally {
      setBusy(false);
    }
  };
  const thanks = () => {
    if (thanked) return;
    setThanked(true);
    try {
      localStorage.setItem(thanksKey, "1");
    } catch {
      /* storage blocked */
    }
    window.dispatchEvent(new CustomEvent("migwith:combo-thanks", { detail: { to: c.from, gift: c.giftName, count: c.count } }));
  };
  const team = c.joiners.length;
  // 🍀 lucky draw: needs 2 joiners besides the starter
  const others = new Set(c.joiners.map((j) => j.toLowerCase()).filter((j) => j !== c.from.toLowerCase())).size;
  const people = others + 1;
  return (
    <div className="my-1 rounded-[18px] p-[2px]" style={{ background: t.border }}>
      <div className="rounded-[16px] px-3 py-2" style={{ background: "#FFFBF5" }}>
        <div className="flex items-center gap-2.5">
          <span className="flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-[13px] bg-white shadow-[0_2px_8px_-3px_rgba(0,0,0,.25)]"><GiftPic c={c} size={46} /></span>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-black tracking-[0.12em]" style={{ color: t.ink }}>🔥 {t.label} COMBO</p>
            <p className="truncate text-[14px] font-black text-[#2B1406]" data-notranslate>
              {c.from}{team ? ` + ${team}` : ""} <span className="text-[#8A5A38]">→</span> @{c.to}
            </p>
            <p className="truncate text-[11px] text-[#8A5A38]">{c.giftName}{time ? ` · ${time}` : ""}</p>
          </div>
          <span className="flex shrink-0 flex-col items-end gap-0.5">
            {/* 🪙 B (2026-12-12): what this combo cost in all — price × count */}
            {(c.unitPrice || 0) > 0 && (
              <span className="rounded-[10px] px-2 py-0.5 text-center leading-tight text-white" style={{ background: t.ink }}>
                <span className="block text-[12px] font-black">🪙 {((c.unitPrice || 0) * c.count).toLocaleString("en-US")}</span>
                <span className="block text-[9.5px] font-bold opacity-85">
                  {(c.unitPrice || 0).toLocaleString("en-US")} × {c.count}
                </span>
              </span>
            )}
            <span className="text-[24px] font-black" style={{ color: t.ink }}>×{c.count}</span>
          </span>
        </div>
        {open && !isReceiver && (
          <div className="mt-2">
            <div className="h-1.5 overflow-hidden rounded-full bg-[#F6E3D3]">
              <div className="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-500 transition-all" style={{ width: `${Math.min(100, (left / 15) * 100)}%` }} />
            </div>
            <div className="mt-1.5 flex items-center gap-2">
              <span className="flex-1 text-[11.5px] text-[#8A5A38]">⏳ {left} s left to join</span>
              <button type="button" disabled={busy} onClick={join} className="rounded-full bg-gradient-to-r from-amber-400 to-orange-500 px-3 py-1.5 text-[12.5px] font-black text-white disabled:opacity-60">
                {busy ? "…" : `➕ Join ×10${(c.unitPrice || 0) > 0 ? ` · 🪙 ${((c.unitPrice || 0) * 10).toLocaleString("en-US")}` : ""}`}
              </button>
            </div>
            {err && <p className="mt-1 text-[11px] font-bold text-[#D32F2F]">{err}</p>}
          </div>
        )}
        {/* 🍀 the combo lucky draw */}
        {c.luckyDone && c.luckyWinner ? (
          <div className="mt-2 flex items-center gap-2.5 rounded-xl bg-gradient-to-r from-[#16A34A] to-[#65A30D] px-3 py-2 text-white">
            <span className="text-[22px]">🍀</span>
            <div className="min-w-0 flex-1">
              <p className="text-[10.5px] font-bold uppercase tracking-wider text-white/85">Lucky draw winner</p>
              <p className="truncate text-[14px] font-black" data-notranslate>{c.luckyWinner} won {(c.luckyAmount || 0).toLocaleString("en-US")} coins 🎉</p>
            </div>
          </div>
        ) : !c.luckyDone && open ? (
          others >= 2 ? (
            <div className="mt-2 flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#DCFCE7] to-[#FEF9C3] px-2.5 py-1.5">
              <span className="text-[17px]">🍀</span>
              <p className="flex-1 text-[11.5px] font-bold text-[#166534]">Lucky draw is ON · {people} in the draw · picked when the time ends</p>
            </div>
          ) : (
            <div className="mt-2 flex items-center gap-2 rounded-xl border border-dashed border-[#86EFAC] bg-[#F0FDF4] px-2.5 py-1.5">
              <span className="text-[17px]">🍀</span>
              <p className="flex-1 text-[11.5px] font-bold text-[#166534]">{2 - others} more join{2 - others > 1 ? "s" : ""} → lucky draw! One person wins up to <b>5,000</b> coins</p>
            </div>
          )
        ) : null}
        {isReceiver && !thanked && (
          <div className="mt-2 flex justify-end">
            <button type="button" onClick={thanks} className="rounded-full bg-[#E7F8EF] px-3 py-1 text-[12px] font-extrabold text-[#0F8A55]">🙏 Say thanks</button>
          </div>
        )}
      </div>
    </div>
  );
}

/** The count-up show for a NEW combo (×1 → ×N in ~2.6 s, flying gifts). Tap to skip. */
export function ComboShow({ messages }: { messages: SessionMessage[] }) {
  const seen = useRef<Set<string> | null>(null);
  const [show, setShow] = useState<Combo | null>(null);
  const [n, setN] = useState(1);
  useEffect(() => {
    const combos = messages.filter((m) => m.type === "combo" && m.combo);
    if (seen.current === null) {
      seen.current = new Set(combos.map((m) => m.id));   // the old ones never play
      return;
    }
    for (const m of combos) {
      if (seen.current.has(m.id)) continue;
      seen.current.add(m.id);
      if (Date.now() - m.createdAtMs < 20_000 && m.combo) setShow(m.combo);
    }
  }, [messages]);
  // 📳 GOLD / LEGEND: the phone buzzes (no sound) — where the browser can vibrate
  useEffect(() => {
    if (!show) return;
    try {
      if (show.tier === "legend") navigator.vibrate?.([350, 120, 350, 120, 350]);
      else if (show.tier === "gold") navigator.vibrate?.([120, 90, 120]);
    } catch {
      /* not supported */
    }
  }, [show]);
  useEffect(() => {
    if (!show) return;
    const start = Date.now();
    const dur = show.count >= 500 ? 3600 : 2600;
    let raf = 0;
    const tick = () => {
      const p = Math.min(1, (Date.now() - start) / dur);
      setN(Math.max(1, Math.round(show.count * (1 - Math.pow(1 - p, 2)))));
      if (p < 1) raf = requestAnimationFrame(tick);
      else window.setTimeout(() => setShow(null), 900);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [show]);
  if (!show) return null;
  const t = COMBO_TIERS[show.tier] || COMBO_TIERS.bronze;
  // ✨ GOLD / LEGEND: a bigger show — a coloured glow and many more gifts flying
  const big = show.tier === "gold" || show.tier === "legend";
  const glow =
    show.tier === "legend"
      ? "radial-gradient(circle at 50% 42%,rgba(255,90,40,.55),rgba(182,32,224,.35) 50%,rgba(43,20,6,.6) 80%)"
      : show.tier === "gold"
        ? "radial-gradient(circle at 50% 42%,rgba(245,197,66,.65),rgba(43,20,6,.55) 72%)"
        : "radial-gradient(circle at 50% 42%,rgba(255,214,120,.5),rgba(43,20,6,.55) 70%)";
  const flyCount = show.tier === "legend" ? 26 : big ? 16 : 8;
  return (
    <div className="combo-show fixed inset-0 z-[60] flex flex-col items-center justify-center" onClick={() => setShow(null)}
      style={{ background: glow }}>
      {big && Array.from({ length: flyCount }, (_, i) => (
        <span key={`b${i}`} className="combo-fly absolute" style={{ left: `${(i * 37) % 92 + 2}%`, top: `${(i * 53) % 80 + 5}%`, animationDelay: `${(i % 9) * 0.1}s`, fontSize: 18 + ((i * 7) % 18) }}>{show.icon}</span>
      ))}
      {Array.from({ length: 8 }, (_, i) => (
        <span key={i} className="combo-fly absolute" style={{ left: `${8 + i * 11}%`, top: `${15 + (i % 4) * 16}%`, animationDelay: `${i * 0.12}s`, fontSize: 26 + (i % 3) * 8 }}>{show.icon}</span>
      ))}
      <div className="flex h-[170px] w-[170px] flex-col items-center justify-center rounded-full" style={{ border: "6px solid transparent", background: `linear-gradient(#FFF8EC,#FFF8EC) padding-box, ${t.border} border-box`, boxShadow: "0 0 40px rgba(245,158,11,.8)" }}>
        <GiftPic c={show} size={56} />
        <span className="text-[46px] font-black leading-none" style={{ color: t.ink }}>×{n}</span>
      </div>
      <p className="mt-3 text-[16px] font-black text-white" style={{ textShadow: "0 2px 6px rgba(0,0,0,.5)" }}>🔥 {t.label} COMBO</p>
      <p className="text-[13px] font-extrabold text-[#FFE08A]" style={{ textShadow: "0 2px 6px rgba(0,0,0,.5)" }}>{show.from} → @{show.to}</p>
    </div>
  );
}

/** 🚀 LEGEND ×500 anywhere: a banner at the top of every room for 8 s. */
export function LegendComboBanner() {
  const [b, setB] = useState<{ text: string; at: number } | null>(null);
  useEffect(() => onSnapshot(doc(db, "app_settings", "combo_banner"), (s) => {
    const at = Number(s.get("at") || 0);
    if (at && Date.now() - at < 30_000) setB({ text: String(s.get("text") || ""), at });
  }, () => {}), []);
  useEffect(() => {
    if (!b) return;
    const id = window.setTimeout(() => setB(null), 8000);
    return () => window.clearTimeout(id);
  }, [b]);
  if (!b) return null;
  return (
    <div className="pointer-events-none fixed left-1/2 top-[70px] z-[55] w-[min(92vw,460px)] -translate-x-1/2 rounded-2xl px-4 py-2.5 text-center text-[13px] font-black text-white shadow-xl"
      style={{ background: "linear-gradient(135deg,#7C3AED,#EC4899,#F59E0B)" }}>
      {b.text}
    </div>
  );
}

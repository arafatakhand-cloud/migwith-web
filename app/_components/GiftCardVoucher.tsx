"use client";

import { useEffect, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { auth, db, functions } from "../../lib/firebase";

// 🎁 GIFT CARD voucher (miglife 2026-12-12, light design): the voucher drop line is a card
// with 3 Magic Boxes. Tap one (one try) = join the draw; each box hides a different prize
// (50–60). When the time ends ONE person is picked at random and gets the coins of the box
// they chose; then every box's prize is shown. Same as the app (GiftCardVoucher.kt).

type Result = { won: boolean; amount: number; boxes: number[]; box: number; people: number };
const pickVoucher = httpsCallable<{ roomId: string; code: string; v: number; box: number }, { joined?: boolean; endsInSec?: number; box?: number }>(functions, "pickVoucher");
// kept for the page's life, so scrolling away and back keeps my box / the result
const myBoxes = new Map<string, number>();
const results = new Map<string, Result>();

// 🌙 2026-12-13 (miglife chose C · Midnight gold): soft-black card, gold edge. Same as the app.
const LOOKS = [
  { light: "#93C5FD", dark: "#3B82F6", ribbon: "#FBBF24", chipBg: "#DBEAFE", chipInk: "#1D4ED8" },
  { light: "#D8B4FE", dark: "#A855F7", ribbon: "#FBBF24", chipBg: "#F3E8FF", chipInk: "#7E22CE" },
  { light: "#FDE68A", dark: "#F59E0B", ribbon: "#EA580C", chipBg: "#FEF3C7", chipInk: "#B45309" },
];

function Box({ i, open }: { i: number; open: boolean }) {
  const l = LOOKS[i];
  return (
    <svg width="64" height="64" viewBox="0 0 74 74" aria-hidden>
      <defs>
        <linearGradient id={`gcb${i}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={l.light} />
          <stop offset="1" stopColor={l.dark} />
        </linearGradient>
      </defs>
      <ellipse cx="37" cy="66" rx="26" ry="5" fill={l.dark} opacity=".22" />
      <rect x="12" y="31" width="50" height="34" rx="5" fill={`url(#gcb${i})`} />
      <rect x="33" y="31" width="8" height="34" fill={l.ribbon} />
      {open ? (
        <>
          <path d="M6 26 L60 10 L63 21 L9 37 Z" fill={`url(#gcb${i})`} />
          <circle cx="22" cy="10" r="4" fill="#FBBF24" />
          <circle cx="40" cy="4" r="3.5" fill="#FDE68A" />
          <circle cx="54" cy="24" r="4" fill="#F59E0B" />
        </>
      ) : (
        <>
          <rect x="8" y="21" width="58" height="13" rx="4" fill={`url(#gcb${i})`} stroke="#ffffff99" />
          <rect x="33" y="21" width="8" height="13" fill={l.ribbon} />
          <path d="M37 21 C28 8 20 12 26 20 Z M37 21 C46 8 54 12 48 20 Z" fill={l.ribbon} />
        </>
      )}
      <polygon points="37,42 39.5,48 46,48 41,52 43,58 37,54 31,58 33,52 28,48 34.5,48" fill="#FFF7D1" />
    </svg>
  );
}

export function GiftCardVoucher({ roomId, code, text, createdAtMs }: { roomId: string; code: string; text: string; createdAtMs: number }) {
  const windowSec = Number(/within (\d+) seconds/.exec(text)?.[1] || 15);
  const range = (/(\d+)\s*[–-]\s*(\d+) coins/.exec(text) || []).slice(1, 3).join("–") || /wins (\d+) coins/.exec(text)?.[1] || "50–60";
  const [firstSeen] = useState(() => Date.now());
  const endsAt = (createdAtMs > 0 ? createdAtMs : firstSeen) + windowSec * 1000;
  const [now, setNow] = useState(() => Date.now());
  const [mine, setMine] = useState<number | null>(() => myBoxes.get(code) ?? null);
  const [result, setResult] = useState<Result | null>(() => results.get(code) ?? null);
  const [err, setErr] = useState("");
  useEffect(() => {
    if (Date.now() > endsAt + 4000) return;
    const id = window.setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (t >= endsAt + 4000) window.clearInterval(id);
    }, 250);
    return () => window.clearInterval(id);
  }, [endsAt]);
  // my result, once I joined
  useEffect(() => {
    const uid = auth.currentUser?.uid;
    if (mine === null || result || !uid) return;
    return onSnapshot(
      doc(db, "voucher_results", uid),
      (snap) => {
        const r = snap.data();
        if (!r || r.roomId !== roomId || r.code !== code) return;
        const res: Result = {
          won: r.won === true,
          amount: Number(r.amount || 0),
          boxes: Array.isArray(r.boxes) ? r.boxes.map(Number) : [],
          box: Number.isInteger(r.box) ? r.box : mine,
          people: Number(r.people || 0),
        };
        results.set(code, res);
        setResult(res);
      },
      () => {}
    );
  }, [mine, result, roomId, code]);
  const open = now < endsAt;
  const left = Math.max(0, Math.ceil((endsAt - now) / 1000));
  const tap = async (i: number) => {
    if (!open || mine !== null || result) return;
    myBoxes.set(code, i);
    setMine(i);
    setErr("");
    try {
      const r = await pickVoucher({ roomId, code, v: 2, box: i });
      // 🎁 one box per person: the server keeps the FIRST box chosen (e.g. on another phone)
      const kept = Number(r.data?.box);
      if (Number.isInteger(kept) && kept >= 0 && kept <= 2 && kept !== i) {
        myBoxes.set(code, kept);
        setMine(kept);
      }
    } catch (e) {
      myBoxes.delete(code);
      setMine(null);
      setErr((e as Error)?.message || "Could not join this draw.");
    }
  };
  const chosen = result ? result.box : mine;
  // Swipe speed: a finished draw you did not join becomes one small line.
  if (!open && now >= endsAt + 4000 && mine === null && !result) {
    return (
      <div className="my-1 rounded-xl border border-[#F59E0B66] bg-[#252030] px-3 py-1.5 text-[12px] font-bold text-[#D6C3A3]">
        🎁 Gift Card · {range} coins · closed
      </div>
    );
  }
  return (
    <div className="my-1 rounded-[20px] p-[2px]" style={{ background: "linear-gradient(135deg,#F59E0B,#FDE68A,#F59E0B)" }}>
      <div className="rounded-[18px] px-3 py-2.5 text-[#FFF7E6]" style={{ background: "linear-gradient(180deg,#252030,#1A1622)" }}>
        <div className="flex items-center gap-2">
          <span className="rounded-[10px] border border-[#F59E0B] px-2 py-1 text-center leading-tight text-[#4A2A00]" style={{ background: "linear-gradient(135deg,#FDE68A,#F59E0B)" }}>
            <span className="block text-[12px] font-black">👑 {range}</span>
            <span className="block text-[9px] font-bold">COINS</span>
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[16px] font-black">
              🎁 GIFT <span className="text-[#F59E0B]">CARD</span>
            </span>
            <span className="block text-[10px] font-bold tracking-[0.15em] text-[#D6C3A3]">
              {result ? "THE BOXES ARE OPEN" : mine !== null ? "YOU ARE IN THE DRAW" : open ? "EACH BOX HIDES A PRIZE" : "THIS DRAW IS CLOSED"}
            </span>
          </span>
          {!result && open && <span className="text-[12px] font-extrabold text-[#F59E0B]">⏱ {mine === null ? `one try · ${left}s` : `${left}s`}</span>}
        </div>
        <div className="mt-2 flex items-end justify-around">
          {LOOKS.map((l, i) => {
            const isMine = chosen === i;
            const dim = (mine !== null || !!result) && !isMine;
            const prize = result?.boxes[i];
            return (
              <button
                key={i}
                type="button"
                disabled={!open || mine !== null || !!result}
                onClick={() => tap(i)}
                className="flex flex-col items-center rounded-[14px] p-1 transition"
                style={{ opacity: dim ? 0.35 : 1, transform: isMine ? "scale(1.12)" : undefined }}
              >
                <Box i={i} open={!!result && isMine} />
                <span
                  className="rounded-full px-2.5 py-0.5 text-[11.5px] font-extrabold"
                  style={{ background: isMine && result ? l.dark : "rgba(245,158,11,.15)", color: isMine && result ? "#fff" : "#FDE68A" }}
                >
                  {prize != null ? `Box ${i + 1} · ${prize}${isMine ? " ✓" : ""}` : isMine ? "✓ Your box" : `Box ${i + 1} · ?`}
                </span>
              </button>
            );
          })}
        </div>
        {!result && open && (
          <div className="mt-2 h-[5px] overflow-hidden rounded bg-[#FDE68A26]">
            <div className="h-full" style={{ width: `${Math.min(100, Math.max(0, ((endsAt - now) / (windowSec * 1000)) * 100))}%`, background: "linear-gradient(90deg,#FCD34D,#F472B6)" }} />
          </div>
        )}
        {/* 🍀 2026-12-15 (miglife, design A): not won → a pink "Better luck next time!" box */}
        {result && !result.won ? (
          <div className="mt-2.5 rounded-xl border border-[#F472B6] bg-[#F472B626] px-2.5 py-2 text-center">
            <p className="text-[15px] font-black text-[#F9A8D4]">🍀 Better luck next time!</p>
            <p className="mt-0.5 text-[11px] text-[#D6C3A3]">{result.people} joined · the next Gift Card comes in about 20 min</p>
          </div>
        ) : (
        <p className={`mt-1.5 text-center ${result?.won ? "text-[13px] font-black text-[#4ADE80]" : "text-[11px] text-[#D6C3A3]"}`}>
          {result?.won
            ? `🎉 You won ${result.amount} coins from Box ${result.box + 1}!`
            : result
              ? `Not this time — ${result.people} joined. Next Gift Card in about 20 min 🍀`
              : mine !== null
                ? open
                  ? "You're in! One lucky person is picked when the time ends."
                  : "Picking the winner…"
                : open
                  ? "Tap one box · one lucky person wins · picked at random"
                  : "⏰ Closed — the next Gift Card comes in about 20 minutes."}
        </p>
        )}
        {err && <p className="mt-1 text-center text-[11px] font-bold text-[#F87171]">{err}</p>}
      </div>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import { collection, deleteField, doc, getDocs, setDoc, Timestamp } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { db, functions } from "../../lib/firebase";

// 🎁 Gift Contest settings (miglife 2026-12-16, design 1: white + pink). Same as the
// app (GiftContestAdmin.kt): 🔍 gift search (hidden gifts too), 1–10 winners with a
// prize each and the total, quick start buttons, duration chips, "Ends: …" live,
// and an optional "fill the PRIZE text from these". Saves the owner-only doc (the
// server pays from it) AND a public copy, so everyone sees the room, time and prizes.

export type ContestValues = {
  name: string;
  startDate: string;
  hour: number;
  minute: number;
  hours: number;
  room: string;
  gift: string;
  prizes: number[];
};
type Gift = { name: string; price: number; active: boolean; pic: string; icon: string };

const INK = "#1F1630";
const ACCENT = "#B0127A";
const FIELD = "#F6EEF6";
const LINE = "#E8D6E8";
const SUB = "#7A6A86";
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const pad = (n: number) => String(n).padStart(2, "0");
const fmt = (n: number) => n.toLocaleString("en-US");

export const placeLabel = (i: number) => (["🥇 1st", "🥈 2nd", "🥉 3rd"][i] ?? `${i + 1}th`);
/** "🥇 50,000 · 🥈 30,000 · 🥉 20,000 · 4th 10,000 coins" */
export function prizeText(prizes: number[]): string {
  const t = prizes
    .map((p, i) => (p > 0 ? `${i < 3 ? placeLabel(i).split(" ")[0] : placeLabel(i)} ${fmt(p)}` : ""))
    .filter(Boolean)
    .join(" · ");
  return t ? `${t} coins` : "";
}
/** "prizes" (or "placePrizes" on the public doc), else the old first/second/third. */
export function prizesOf(get: (k: string) => unknown, listField = "prizes"): number[] {
  const list = get(listField);
  if (Array.isArray(list) && list.length) return list.slice(0, 10).map((v) => Math.max(0, Math.floor(Number(v) || 0)));
  return [Number(get("firstPrize") || 0), Number(get("secondPrize") || 0), Number(get("thirdPrize") || 0)];
}

const dhakaNow = () => new Date(Date.now() + 6 * 3600000); // read with getUTC*
const keyOf = (d: Date) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
export function endText(date: string, hour: number, minute: number, hours: number): string {
  const [y, m, d] = date.split("-").map(Number);
  if (!y || !m || !d) return "—";
  const e = new Date(Date.UTC(y, m - 1, d, hour, minute) + hours * 3600000);
  const h = e.getUTCHours();
  return `${e.getUTCDate()} ${MON[e.getUTCMonth()]} ${e.getUTCFullYear()}, ${h % 12 || 12}:${pad(e.getUTCMinutes())} ${h < 12 ? "AM" : "PM"}`;
}

function Label({ children }: { children: string }) {
  return <p className="mb-1.5 mt-3 text-[11px] font-extrabold tracking-[0.06em]" style={{ color: ACCENT }}>{children}</p>;
}
function Chip({ on, children, onClick }: { on?: boolean; children: React.ReactNode; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="shrink-0 rounded-full px-3 py-1.5 text-[12.5px] font-bold" style={on ? { background: "#FF5CC8", color: "#fff" } : { background: FIELD, color: INK }}>
      {children}
    </button>
  );
}
const fieldStyle = { background: FIELD, border: `1px solid ${LINE}`, color: INK } as const;

function Sheet({ onClose, children }: { onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3" onClick={onClose}>
      <div
        className="max-h-[92dvh] w-full max-w-[440px] overflow-y-auto rounded-[22px] p-4"
        style={{ background: "linear-gradient(180deg,#ffffff,#fff5fb)", color: INK }}
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}
function Buttons({ saving, onCancel, onSave }: { saving: boolean; onCancel: () => void; onSave: () => void }) {
  return (
    <div className="mt-4 flex gap-2.5">
      <button type="button" disabled={saving} onClick={onCancel} className="flex-1 rounded-[14px] py-3 font-extrabold" style={{ background: FIELD }}>
        Cancel
      </button>
      <button type="button" disabled={saving} onClick={onSave} className="flex-1 rounded-[14px] bg-[#FF5CC8] py-3 font-extrabold text-white disabled:opacity-50">
        {saving ? "Saving…" : "Save"}
      </button>
    </div>
  );
}

export function ContestAdminDialog({
  initial,
  rooms,
  rulesText,
  user,
  onClose,
}: {
  initial: ContestValues;
  rooms: string[];
  rulesText: string;
  user: string;
  onClose: () => void;
}) {
  const [name, setName] = useState(initial.name);
  const [date, setDate] = useState(initial.startDate);
  const [hour, setHour] = useState(initial.hour);
  const [minute, setMinute] = useState(initial.minute);
  const [hours, setHours] = useState(initial.hours || 24);
  const [room, setRoom] = useState(initial.room);
  const [gift, setGift] = useState(initial.gift);
  const [q, setQ] = useState("");
  const [prizes, setPrizes] = useState<string[]>((initial.prizes.length ? initial.prizes : [0, 0, 0]).map((p) => (p > 0 ? String(p) : "")));
  const [fill, setFill] = useState(false);
  const [err, setErr] = useState("");
  const [saving, setSaving] = useState(false);
  const [catalog, setCatalog] = useState<Gift[]>([]);
  useEffect(() => {
    getDocs(collection(db, "gift_catalog"))
      .then((s) =>
        setCatalog(
          s.docs
            .map((d) => ({
              name: String(d.get("name") || "").trim(),
              price: Number(d.get("price_coins") || 0),
              active: d.get("active") === true,
              pic: String(d.get("imageUrl") || ""),
              icon: String(d.get("icon") || "🎁"),
            }))
            .filter((g) => g.name)
        )
      )
      .catch(() => setCatalog([]));
  }, []);
  const setCount = (n: number) => {
    const k = Math.min(10, Math.max(1, n));
    setPrizes((p) => (p.length < k ? [...p, ...Array(k - p.length).fill("")] : p.slice(0, k)));
  };
  const total = prizes.reduce((t, v) => t + (Number(v) || 0), 0);
  const needle = q.trim().toLowerCase();
  const found = needle
    ? catalog
        .filter((g) => g.name.toLowerCase().includes(needle))
        .sort((a, b) => Number(b.active) - Number(a.active))
        .slice(0, 25)
    : [];

  const save = async () => {
    if (!room) return setErr("Pick a room.");
    if (!date) return setErr("Pick a start date.");
    setErr("");
    setSaving(true);
    const list = prizes.map((v) => Math.max(0, Math.floor(Number(v) || 0)));
    const shared = { contestName: name.trim(), startDate: date, startHour: hour, startMinute: minute, durationHours: hours, roomName: room, giftName: gift };
    try {
      await setDoc(
        doc(db, "app_settings", "gift_contest_admin"),
        {
          ...shared,
          prizes: list,
          firstPrize: list[0] || 0,
          secondPrize: list[1] || 0,
          thirdPrize: list[2] || 0,
          prizesDistributed: false,
          payoutProblem: deleteField(),
          paidWinners: deleteField(),
          paidTotal: deleteField(),
          updatedBy: user,
          updatedAt: Timestamp.now(),
        },
        { merge: true }
      );
      await setDoc(
        doc(db, "app_settings", "gift_contest"),
        { ...shared, placePrizes: list, active: true, rulesText, paid: false, paidWinners: deleteField(), ...(fill ? { prizeDescription: prizeText(list) } : {}), updatedBy: user, updatedAt: Timestamp.now() },
        { merge: true }
      );
      onClose();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not save. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet onClose={() => !saving && onClose()}>
      <b className="block text-[18px]">👑 Contest Settings</b>

      <Label>CONTEST NAME</Label>
      <input value={name} onChange={(e) => setName(e.target.value.slice(0, 60))} placeholder="Victory Day Gift Bash" className="w-full rounded-xl px-3 py-2.5 text-[14px] outline-none" style={fieldStyle} />

      <Label>START (Bangladesh time)</Label>
      <div className="flex gap-2">
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="min-w-0 flex-[1.3] rounded-xl px-3 py-2.5 text-[14px] outline-none" style={fieldStyle} />
        <input
          type="time"
          value={`${pad(hour)}:${pad(minute)}`}
          onChange={(e) => {
            const [h, m] = e.target.value.split(":").map(Number);
            setHour(h || 0);
            setMinute(m || 0);
          }}
          className="min-w-0 flex-1 rounded-xl px-3 py-2.5 text-[14px] outline-none"
          style={fieldStyle}
        />
      </div>
      <div className="mt-1.5 flex gap-1.5 overflow-x-auto">
        <Chip
          onClick={() => {
            const n = dhakaNow();
            setDate(keyOf(n));
            setHour(n.getUTCHours());
            setMinute(n.getUTCMinutes());
          }}
        >
          Start now
        </Chip>
        <Chip onClick={() => (setDate(keyOf(dhakaNow())), setHour(20), setMinute(0))}>Today 8 PM</Chip>
        <Chip onClick={() => (setDate(keyOf(new Date(dhakaNow().getTime() + 86400000))), setHour(20), setMinute(0))}>Tomorrow 8 PM</Chip>
      </div>

      <Label>HOW LONG</Label>
      <div className="flex gap-1.5 overflow-x-auto">
        {[1, 2, 3, 6, 12, 24, 48, 72].map((h) => (
          <Chip key={h} on={hours === h} onClick={() => setHours(h)}>
            {h}h
          </Chip>
        ))}
      </div>
      <p className="mt-1.5 text-[12px]" style={{ color: SUB }}>
        Ends: {endText(date, hour, minute, hours)}
      </p>

      <Label>ROOM</Label>
      <select value={room} onChange={(e) => setRoom(e.target.value)} className="w-full rounded-xl px-3 py-2.5 text-[14px] outline-none" style={fieldStyle}>
        <option value="">🏠 Select a room</option>
        {rooms.map((r) => (
          <option key={r} value={r}>
            {r}
          </option>
        ))}
      </select>

      <Label>GIFT</Label>
      {gift && (
        <div className="mb-1.5 flex items-center rounded-xl px-3 py-2" style={{ background: "#FF5CC82E" }}>
          <b className="flex-1 text-[14px]">🎁 {gift} only</b>
          <button type="button" onClick={() => setGift("")} className="text-[12px] font-bold" style={{ color: ACCENT }}>
            ✕ Any gift
          </button>
        </div>
      )}
      <input
        value={q}
        onChange={(e) => setQ(e.target.value.slice(0, 40))}
        placeholder={gift ? "🔍 Search another gift" : "🔍 Search a gift (empty = Any gift)"}
        className="w-full rounded-xl bg-white px-3 py-2.5 text-[14px] outline-none"
        style={{ border: `1px solid ${LINE}`, color: INK }}
      />
      {needle && (
        <div className="mt-1.5 overflow-hidden rounded-xl" style={{ background: FIELD }}>
          {found.length === 0 && <p className="p-3 text-[13px]" style={{ color: SUB }}>No gift called “{q}”.</p>}
          {found.map((g) => (
            <button
              key={g.name}
              type="button"
              onClick={() => (setGift(g.name), setQ(""))}
              className="flex w-full items-center gap-2.5 px-2.5 py-2 text-left"
              style={g.name === gift ? { background: "#FF5CC833" } : undefined}
            >
              <span className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-lg bg-white text-[17px]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {g.pic ? <img src={g.pic} alt="" className="h-7 w-7 object-contain" /> : g.icon}
              </span>
              <b className="min-w-0 truncate text-[13.5px]">{g.name}</b>
              {!g.active && <span className="rounded-md bg-[#E57373] px-1.5 text-[9.5px] font-extrabold text-white">HIDDEN</span>}
              <span className="ml-auto whitespace-nowrap text-[12px] font-bold" style={{ color: ACCENT }}>
                {fmt(g.price)} 🪙
              </span>
            </button>
          ))}
        </div>
      )}

      <Label>HOW MANY WINNERS?</Label>
      <div className="flex items-center gap-1.5 overflow-x-auto">
        {[3, 5, 7, 10].map((n) => (
          <Chip key={n} on={prizes.length === n} onClick={() => setCount(n)}>
            {n}
          </Chip>
        ))}
        <Chip onClick={() => setCount(prizes.length - 1)}>－</Chip>
        <b className="px-1 text-[15px]">{prizes.length}</b>
        <Chip onClick={() => setCount(prizes.length + 1)}>＋</Chip>
      </div>
      <Label>PRIZES (coins)</Label>
      {prizes.map((v, i) => (
        <div key={i} className="mb-1.5 flex items-center gap-2">
          <b className="w-[62px] shrink-0 text-[13px]">{placeLabel(i)}</b>
          <input
            inputMode="numeric"
            value={v}
            placeholder="0"
            onChange={(e) => {
              const s = e.target.value.replace(/\D/g, "").slice(0, 9);
              setPrizes((p) => p.map((x, k) => (k === i ? s : x)));
            }}
            className="min-w-0 flex-1 rounded-xl px-3 py-2 text-[14px] outline-none"
            style={fieldStyle}
          />
        </div>
      ))}
      <div className="flex justify-between rounded-xl px-3 py-2 font-extrabold" style={{ background: "#FFF1D6", border: "1px solid #F2D48A" }}>
        <span>Total prize</span>
        <span>{fmt(total)} 🪙</span>
      </div>
      <label className="mt-2.5 flex items-center gap-2 text-[13px] font-semibold">
        <input type="checkbox" checked={fill} onChange={(e) => setFill(e.target.checked)} /> ✍️ Fill the PRIZE text from these
      </label>
      <p className="mt-1 text-[11.5px]" style={{ color: SUB }}>
        Paid automatically from miGlife when the contest ends.
      </p>
      {err && <p className="mt-2 text-[13px] font-bold text-[#DC2626]">{err}</p>}
      <Buttons saving={saving} onCancel={onClose} onSave={save} />
    </Sheet>
  );
}

/** ✏️ Prize & rules (the public text). */
export function RulesDialog({ active, prize, rules, user, onClose }: { active: boolean; prize: string; rules: string; user: string; onClose: () => void }) {
  const [on, setOn] = useState(active);
  const [p, setP] = useState(prize);
  const [r, setR] = useState(rules);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");
  const save = async () => {
    setSaving(true);
    try {
      await setDoc(doc(db, "app_settings", "gift_contest"), { active: on, prizeDescription: p.trim(), rulesText: r.trim(), updatedBy: user, updatedAt: Timestamp.now() }, { merge: true });
      onClose();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not save.");
    } finally {
      setSaving(false);
    }
  };
  return (
    <Sheet onClose={() => !saving && onClose()}>
      <b className="block text-[18px]">✏️ Prize &amp; rules</b>
      <label className="mt-2 flex items-center gap-2 text-[14px] font-semibold">
        <input type="checkbox" checked={on} onChange={(e) => setOn(e.target.checked)} /> {on ? "Contest is shown to everyone" : "Contest is hidden"}
      </label>
      <Label>PRIZE</Label>
      <textarea value={p} onChange={(e) => setP(e.target.value.slice(0, 500))} rows={2} placeholder="🥇 50,000 · 🥈 30,000 · 🥉 20,000 coins" className="w-full rounded-xl px-3 py-2.5 text-[14px] outline-none" style={fieldStyle} />
      <Label>RULES</Label>
      <textarea value={r} onChange={(e) => setR(e.target.value.slice(0, 1500))} rows={4} placeholder="Send the most gifts in the room to win." className="w-full rounded-xl px-3 py-2.5 text-[14px] outline-none" style={fieldStyle} />
      {err && <p className="mt-2 text-[13px] font-bold text-[#DC2626]">{err}</p>}
      <Buttons saving={saving} onCancel={onClose} onSave={save} />
    </Sheet>
  );
}

/** 🏆 Prize places on the contest page: place · who holds it now · prize. */
export function PrizePlaces({ prizes, leaders }: { prizes: number[]; leaders: string[] }) {
  const list = prizes.map((p, i) => [i, p] as const).filter(([, p]) => p > 0);
  if (!list.length) return null;
  return (
    <div className="mt-2.5 space-y-1.5 rounded-[18px] border border-[#E9C46A59] bg-white/[.08] p-3">
      <div className="flex justify-between">
        <p className="text-[12px] font-black tracking-wider text-[#E9C46A]">🏆 PRIZES BY PLACE</p>
        <p className="text-[11.5px] font-bold text-white/80">Total {fmt(list.reduce((t, [, p]) => t + p, 0))}</p>
      </div>
      {list.map(([i, p]) => (
        <div key={i} className="flex items-center gap-2 rounded-xl bg-white/[.07] px-2.5 py-1.5">
          <b className="w-[62px] shrink-0 text-[13px]">{placeLabel(i)}</b>
          <b data-notranslate className={`min-w-0 flex-1 truncate text-[13.5px] ${leaders[i] ? "" : "text-white/50"}`}>
            {leaders[i] || "—"}
          </b>
          <span className="rounded-lg bg-[#2EE59D26] px-2 py-0.5 text-[11.5px] font-extrabold text-[#2EE59D]">wins {fmt(p)}</span>
        </div>
      ))}
    </div>
  );
}

const payGiftContest = httpsCallable<Record<string, never>, { ok: boolean; total?: number }>(functions, "payGiftContest");

/** 💰 Pay winners (miGlife only): after the contest ends, one tap pays every winner from
 *  the house (server: payGiftContest). Paid once — after that it only shows "✅ Paid". */
export function PayButton({ paid, paidTotal, ended, preview }: { paid: boolean; paidTotal: number; ended: boolean; preview: [string, number][] }) {
  const [ask, setAsk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const total = preview.reduce((t, [, p]) => t + p, 0);
  const [label, color, enabled] = paid
    ? [`✅ Prizes paid · ${fmt(paidTotal)} coins`, "#2EE59D", false]
    : !ended
      ? ["💰 Pay winners — after the contest ends", "rgba(255,255,255,.55)", false]
      : [`💰 Pay winners · ${fmt(total)} coins`, "#FFD36E", true];
  const pay = async () => {
    setBusy(true);
    try {
      const r = await payGiftContest({});
      setMsg(`✅ Paid ${fmt(r.data.total ?? total)} coins to the winners.`);
    } catch (e) {
      setMsg(`❌ ${e instanceof Error ? e.message : "Could not pay."}`);
    } finally {
      setBusy(false);
      setAsk(false);
    }
  };
  return (
    <div className="mt-2.5">
      <button
        type="button"
        disabled={!enabled || busy || preview.length === 0}
        onClick={() => (setAsk(true), setMsg(""))}
        className="w-full rounded-2xl border py-3 text-[14px] font-extrabold"
        style={{ color, borderColor: color, background: "rgba(255,255,255,.06)" }}
      >
        {label}
      </button>
      {enabled && preview.length === 0 && <p className="mt-1.5 text-[12px] text-white/70">No winners — nobody sent a gift in the contest.</p>}
      {msg && <p className={`mt-1.5 text-[13px] font-bold ${msg.startsWith("✅") ? "text-[#2EE59D]" : "text-[#FFB4B4]"}`}>{msg}</p>}
      {ask && (
        <Sheet onClose={() => !busy && setAsk(false)}>
          <b className="block text-[18px]">💰 Pay the winners?</b>
          <p className="mb-2 mt-1 text-[12.5px]" style={{ color: SUB }}>From the house. This can be done only once.</p>
          {preview.map(([name, prize], i) => (
            <div key={name} className="my-1 flex items-center rounded-[10px] px-2.5 py-1.5" style={{ background: FIELD }}>
              <b className="w-[62px] shrink-0 text-[13px]">{placeLabel(i)}</b>
              <b data-notranslate className="min-w-0 flex-1 truncate text-[13.5px]">{name}</b>
              <b className="text-[13px]" style={{ color: ACCENT }}>{fmt(prize)} 🪙</b>
            </div>
          ))}
          <div className="mt-1.5 flex justify-between font-extrabold">
            <span>Total</span>
            <span>{fmt(total)} 🪙</span>
          </div>
          <div className="mt-4 flex gap-2.5">
            <button type="button" disabled={busy} onClick={() => setAsk(false)} className="flex-1 rounded-[14px] py-3 font-extrabold" style={{ background: FIELD }}>
              Cancel
            </button>
            <button type="button" disabled={busy} onClick={pay} className="flex-1 rounded-[14px] bg-[#FF5CC8] py-3 font-extrabold text-white disabled:opacity-50">
              {busy ? "Paying…" : "Pay now"}
            </button>
          </div>
        </Sheet>
      )}
    </div>
  );
}

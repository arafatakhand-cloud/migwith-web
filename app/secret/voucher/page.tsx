"use client";

import { useEffect, useState } from "react";
import { httpsCallable } from "../../../lib/functions";
import { functions } from "../../../lib/firebase";
import { useFounderPerms } from "../../../lib/founder";
import { FounderShell, card } from "../_Shell";

// 🎁 miGlife secret → Voucher (2026-12-16): coins in each Magic Box, winners per room,
// how often a voucher comes, and the older rules. Server: founderVoucherSettings
// (miGlife only). The next drop uses the new settings. Same as the app (VoucherSettingsTool).

type Cfg = {
  minCoins: number;
  maxCoins: number;
  winners: number;
  everyMin: number;
  windowSec: number;
  maxPerDay: number;
  minLevel: number;
  minAgeDays: number;
  presenceMin: number;
  rooms: string[];
  nextDropMs: number;
};
const call = httpsCallable<Record<string, unknown>, Cfg>(functions, "founderVoucherSettings");
const fmt = (n: number) => n.toLocaleString("en-US");
const MORE: [keyof Cfg, string][] = [
  ["windowSec", "Join time (sec)"],
  ["maxPerDay", "Wins a day (per ID)"],
  ["minLevel", "Min level"],
  ["minAgeDays", "ID age (days)"],
  ["presenceMin", "In room before (min)"],
];

export default function VoucherSettingsPage() {
  const f = useFounderPerms();
  const [cfg, setCfg] = useState<Cfg | null>(null);
  const [form, setForm] = useState<Record<string, string>>({});
  const [winners, setWinners] = useState(1);
  const [every, setEvery] = useState(20);
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [now, setNow] = useState(() => Date.now());

  const apply = (c: Cfg) => {
    setCfg(c);
    setWinners(c.winners);
    setEvery(c.everyMin);
    setForm(Object.fromEntries(["minCoins", "maxCoins", ...MORE.map(([k]) => k)].map((k) => [k, String(c[k as keyof Cfg] ?? "")])));
  };
  useEffect(() => {
    if (!f.isMigwith) return;
    call({ action: "get" })
      .then((r) => apply(r.data))
      .catch((e) => setMsg(`❌ ${e instanceof Error ? e.message : "Could not load."}`));
  }, [f.isMigwith]);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const lo = Number(form.minCoins) || 0;
  const hi = Number(form.maxCoins) || 0;
  const bad = lo < 1 || hi < 1 ? "Fill Min and Max." : hi < lo ? "Max can't be under Min." : hi > 5000 ? "Max is 5,000 at most." : "";
  const rooms = cfg?.rooms.length || 5;
  const perDay = rooms * winners * Math.floor(1440 / every) * hi;
  const left = cfg?.nextDropMs ? Math.max(0, Math.floor((cfg.nextDropMs - now) / 1000)) : 0;

  const save = async () => {
    setBusy(true);
    setMsg("");
    try {
      const r = await call({ action: "set", ...form, minCoins: lo, maxCoins: hi, winners, everyMin: every });
      apply(r.data);
      setMsg("✅ Saved — the next voucher uses it.");
    } catch (e) {
      setMsg(`❌ ${e instanceof Error ? e.message : "Could not save."}`);
    } finally {
      setBusy(false);
    }
  };
  const chip = (label: string, on: boolean, onClick: () => void) => (
    <button key={label} type="button" onClick={onClick} className={`shrink-0 rounded-full px-3 py-1.5 text-[13px] font-extrabold ${on ? "bg-[#2563EB] text-white" : "bg-[#EEF2FF] text-[#1E3A8A]"}`}>
      {label}
    </button>
  );
  const num = (k: string, label: string) => (
    <label key={k} className="block rounded-[10px] border-[1.5px] border-[#CBD5E1] px-2.5 py-1.5">
      <span className="block text-[10.5px] font-semibold text-[#64748B]">{label}</span>
      <input
        inputMode="numeric"
        value={form[k] ?? ""}
        onChange={(e) => setForm((p) => ({ ...p, [k]: e.target.value.replace(/\D/g, "").slice(0, 5) }))}
        className="w-full bg-transparent text-[15px] font-bold text-[#1E2633] outline-none"
      />
    </label>
  );

  return (
    <FounderShell title="🎁 Voucher (Gift Card)" allowed={f.isMigwith} loaded={f.loaded}>
      <div className="space-y-2.5">
        <p className="text-[12.5px] text-[#5B6475]">How many coins, how many winners, how often.</p>
        {!cfg ? (
          <p className="text-sm text-[#6B7280]">{msg || "Loading…"}</p>
        ) : (
          <>
            <div className="rounded-2xl border border-[#F8C9DD] p-3" style={{ background: "linear-gradient(135deg,#FFE4F1,#FFF6E0)" }}>
              <b className="text-[14px] text-[#1E2633]">
                🟢 Now: {fmt(cfg.minCoins)}–{fmt(cfg.maxCoins)} coins · {cfg.winners} winner{cfg.winners > 1 ? "s" : ""} · every {cfg.everyMin} min
              </b>
              <p className="mt-1 text-[12.5px] text-[#7A4A5C]">
                {cfg.nextDropMs ? `Next drop in ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")} · ` : ""}Rooms: {cfg.rooms.join(", ")}
              </p>
            </div>
            <div className={`${card} space-y-2`}>
              <b className="block text-[13.5px]">💰 Coins in each box</b>
              <div className="flex items-center gap-2">
                <div className="flex-1">{num("minCoins", "Min")}</div>–<div className="flex-1">{num("maxCoins", "Max")}</div>
              </div>
              <p className="text-[11.5px] text-[#6B7280]">3 Magic Boxes, each a different amount between these. Up to 5,000.</p>
            </div>
            <div className={`${card} space-y-2`}>
              <b className="block text-[13.5px]">👥 Winners in each room</b>
              <div className="flex gap-1.5">{[1, 2, 3, 5, 10].map((n) => chip(String(n), winners === n, () => setWinners(n)))}</div>
              <p className="text-[11.5px] text-[#6B7280]">Picked at random from everyone who joined.</p>
            </div>
            <div className={`${card} space-y-2`}>
              <b className="block text-[13.5px]">⏱ A new voucher every</b>
              <div className="flex flex-wrap gap-1.5">{[5, 10, 15, 20, 30, 60].map((m) => chip(`${m} min`, every === m, () => setEvery(m)))}</div>
            </div>
            <div className={`${card} space-y-2`}>
              <button type="button" onClick={() => setMore((v) => !v)} className="flex w-full justify-between text-[13.5px] font-extrabold">
                <span>⚙️ More rules</span>
                <span className="text-[#6B7280]">{more ? "▲" : "▼"}</span>
              </button>
              {more && (
                <>
                  <div className="grid grid-cols-2 gap-2">{MORE.map(([k, l]) => num(k, l))}</div>
                  <p className="text-[11.5px] text-[#6B7280]">One ID per phone / internet in each draw.</p>
                </>
              )}
            </div>
            <p className={`text-[12.5px] font-bold ${perDay > 500_000 ? "text-[#B45309]" : "text-[#6B7280]"}`}>
              📈 At most about {fmt(perDay)} coins a day ({rooms} rooms × {winners} × every {every} min × {fmt(hi)}).
            </p>
            {bad && <p className="text-[13px] font-bold text-[#DC2626]">{bad}</p>}
            <button type="button" disabled={busy || !!bad} onClick={save} className="w-full rounded-[14px] bg-[#2563EB] py-3 font-extrabold text-white disabled:opacity-45">
              {busy ? "Saving…" : "Save"}
            </button>
            {msg && <p className={`text-[13px] font-bold ${msg.startsWith("✅") ? "text-[#0E9F6E]" : "text-[#DC2626]"}`}>{msg}</p>}
          </>
        )}
      </div>
    </FounderShell>
  );
}

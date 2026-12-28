"use client";

import { useState } from "react";
import { httpsCallable } from "../../../lib/functions";
import { functions } from "../../../lib/firebase";
import { useFounderPerms } from "../../../lib/founder";
import { FounderShell, card } from "../_Shell";
import { CoinSummary, DateDialog, rangeLabel, rangeText, type Range, type Totals } from "./_CoinDates";

// 🧾 Coin History: every coin in and out of one ID — the wallet lines (games, wins,
// transfers, refunds …) AND the gifts / combos it sent (gifts have no wallet line).
// Server: coinHistory. Founders with Coin Control. Same as the app (CoinHistoryTool).

type Row = { at: number; kind: string; icon: string; title: string; room: string; amount: number; after: number | null };
type Res = { username: string; balance: number; level: number; rows: Row[]; next: number; totals: Totals; fromMs?: number; toMs?: number };
const coinHistory = httpsCallable<Record<string, unknown>, Res>(functions, "coinHistory");
const fmt = (n: number) => Math.abs(n).toLocaleString("en-US");
const FILTERS: [string, string][] = [
  ["all", "All"],
  ["gift", "🎁 Gifts"],
  ["combo", "🔥 Combo"],
  ["game", "🎮 Games"],
  ["transfer", "💸 Transfers"],
  ["other", "Other"],
];

export default function CoinHistoryPage() {
  const f = useFounderPerms();
  const [q, setQ] = useState("");
  const [days, setDays] = useState(1);
  const [filter, setFilter] = useState("all");
  const [res, setRes] = useState<Res | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [range, setRange] = useState<Range | null>(null); // 📅 own dates (null = the chips)
  const [pickDates, setPickDates] = useState(false);

  const load = async (more: boolean, d = days, nameArg?: string, rg: Range | null = range) => {
    const name = (more ? res?.username : nameArg ?? q.trim().replace(/^@/, "")) || "";
    if (!name || busy) return;
    setBusy(true);
    setMsg("");
    try {
      const r = await coinHistory({ username: name, days: d, ...(rg ? { from: rg.from, to: rg.to } : {}), ...(more && res?.next ? { before: res.next } : {}) });
      setRes(more && res ? { ...r.data, totals: res.totals, fromMs: res.fromMs, toMs: res.toMs } : r.data);
      setRows(more ? [...rows, ...r.data.rows] : r.data.rows);
      if (!more && r.data.rows.length === 0) setMsg("Nothing in this time.");
    } catch (e) {
      const t = e instanceof Error ? e.message : "";
      setMsg(t && !t.startsWith("internal") ? t : "Could not load. Please try again.");
    } finally {
      setBusy(false);
    }
  };
  const chip = (label: string, sel: boolean, onClick: () => void) => (
    <button key={label} type="button" onClick={onClick} className={`shrink-0 rounded-full px-3 py-1.5 text-[12px] font-extrabold ${sel ? "bg-[#2563EB] text-white" : "bg-[#F3EAE2] text-[#5B3A26]"}`}>
      {label}
    </button>
  );
  const shown = filter === "all" ? rows : rows.filter((r) => r.kind === filter);

  return (
    <FounderShell title="🧾 Coin History" allowed={f.can("coin_control")} loaded={f.loaded}>
      <div className={`${card} space-y-3`}>
        <p className="text-xs text-[#5B6B8C]">Every coin in and out of one ID — gifts, combos, games, transfers.</p>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            load(false);
          }}
        >
          <input value={q} onChange={(e) => setQ(e.target.value.slice(0, 40))} placeholder="MIG ID" className="flex-1 rounded-full bg-[#F2EDE8] px-4 py-2 font-semibold outline-none" />
          <button type="submit" disabled={!q.trim() || busy} className="rounded-full bg-[#2563EB] px-5 font-extrabold text-white disabled:opacity-50">
            {busy ? "…" : "Check"}
          </button>
        </form>
        <div className="flex gap-1.5 overflow-x-auto">
          {(
            [
              [1, "Today"],
              [7, "7 days"],
              [30, "30 days"],
            ] as const
          ).map(([d, l]) =>
            chip(l, !range && days === d, () => {
              if (days === d && !range) return;
              setDays(d);
              setRange(null);
              if (res) load(false, d, res.username, null);
            })
          )}
          {chip(range ? rangeLabel(range) : "📅 Pick date", !!range, () => setPickDates(true))}
        </div>
        {pickDates && (
          <DateDialog
            initial={range}
            onClose={() => setPickDates(false)}
            onPick={(r) => {
              setRange(r);
              setPickDates(false);
              const name = res?.username || q.trim().replace(/^@/, "");
              if (name) load(false, days, name, r);
            }}
          />
        )}
        {res && (
          <>
            <div className="rounded-[14px] border border-[#F0E2D6] bg-white p-3">
              <div className="flex items-center justify-between">
                <b>
                  👤 {res.username} · Lv {res.level}
                </b>
                <b className="text-[17px] text-[#1565C0]">🪙 {fmt(res.balance)}</b>
              </div>
              <CoinSummary t={res.totals} range={rangeText(res.fromMs, res.toMs)} />
            </div>
            <div className="flex gap-1.5 overflow-x-auto pb-1">{FILTERS.map(([k, l]) => chip(l, filter === k, () => setFilter(k)))}</div>
            {shown.length > 0 ? (
              <div className="overflow-hidden rounded-[16px] border border-[#F0E2D6] bg-white">
                {shown.map((r, i) => (
                  <div key={`${r.at}_${i}`} className={`flex items-center gap-2.5 px-3 py-2 ${i ? "border-t border-[#F4EAE1]" : ""}`}>
                    <span className="w-7 text-[18px]">{r.icon}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13px] font-bold text-[#2B1B12]">{r.title}</span>
                      <span className="block text-[11px] text-[#8A7A70]">
                        {[
                          r.at ? new Date(r.at).toLocaleString(undefined, { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "",
                          r.room,
                          r.after != null ? `after ${fmt(r.after)}` : "",
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </span>
                    <b className={`text-[13px] ${r.amount > 0 ? "text-[#2E7D32]" : "text-[#C62828]"}`}>
                      {r.amount > 0 ? "+" : "−"}
                      {fmt(r.amount)}
                    </b>
                  </div>
                ))}
              </div>
            ) : (
              rows.length > 0 && <p className="text-sm text-[#5B6B8C]">Nothing of this kind in the list.</p>
            )}
            {res.next > 0 && (
              <button type="button" disabled={busy} onClick={() => load(true)} className="w-full py-2 text-[13px] font-bold text-[#2563EB]">
                {busy ? "Loading…" : "Load more ↓"}
              </button>
            )}
          </>
        )}
        {msg && <p className="text-sm text-[#1F2A44]">{msg}</p>}
      </div>
    </FounderShell>
  );
}

"use client";

// 🔥👑 Combo King (miglife 2026-12-10) — from Discover → CONTESTS. Today's Super Combo board
// (Dhaka day), written by the server into combo_daily/{yyyy-MM-dd}.users.{name}:
//   { name, combos, gifts, biggest, biggestIcon }
// Combo King = most combos started today; Biggest combos = the largest single combo.

import { useEffect, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "../../lib/firebase";
import { useRequireLogin } from "../../lib/useRequireLogin";
import { PageShell } from "../_components/PageShell";
import { PeachHeader, peachColors } from "../_components/DiscoverPeach";
import { useDarkTheme } from "../_components/SideMenuQ";

type Row = { name: string; combos: number; gifts: number; biggest: number; biggestIcon: string };

const dhakaDay = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" });
const MEDAL = ["🥇", "🥈", "🥉"];
const TIERS = [
  { n: 10, label: "BRONZE", color: "#B5712F" },
  { n: 50, label: "SILVER", color: "#8A93A6" },
  { n: 100, label: "GOLD", color: "#D9A21B" },
  { n: 500, label: "LEGEND", color: "#E0452B" },
];
const tierOf = (n: number) => [...TIERS].reverse().find((t) => n >= t.n);

export default function ComboKingPage() {
  const ready = useRequireLogin();
  const c = peachColors(useDarkTheme());
  const [rows, setRows] = useState<Row[] | null>(null);
  const [tab, setTab] = useState<"king" | "big">("king");

  useEffect(() => {
    if (!ready) return;
    return onSnapshot(
      doc(db, "combo_daily", dhakaDay()),
      (snap) => {
        const users = (snap.exists() && (snap.get("users") as Record<string, Partial<Row>>)) || {};
        setRows(
          Object.values(users).map((u) => ({
            name: String(u.name || ""), combos: Number(u.combos || 0), gifts: Number(u.gifts || 0),
            biggest: Number(u.biggest || 0), biggestIcon: String(u.biggestIcon || "🎁"),
          })),
        );
      },
      () => setRows([]),
    );
  }, [ready]);

  const list = (rows || [])
    .filter((r) => (tab === "king" ? r.combos > 0 : r.biggest > 0))
    .sort((a, b) => (tab === "king" ? b.combos - a.combos || b.gifts - a.gifts : b.biggest - a.biggest))
    .slice(0, 50);
  const king = (rows || []).filter((r) => r.combos > 0).sort((a, b) => b.combos - a.combos || b.gifts - a.gifts)[0];

  return (
    <PageShell light>
      <div className="min-h-dvh pb-8" style={{ background: c.bg }}>
        <PeachHeader title="Combo King" subtitle="Today's Super Combo · resets at 12 AM" />
        <div className="mx-auto max-w-2xl px-4">
          {/* 👑 today's king */}
          <div className="mt-4 overflow-hidden rounded-2xl p-[2px]" style={{ background: "linear-gradient(135deg,#FFB020,#E0452B,#B620E0)" }}>
            <div className="flex items-center gap-3 rounded-[14px] p-4" style={{ background: c.card }}>
              <span className="text-[40px] leading-none">👑</span>
              <div className="min-w-0 flex-1">
                <p className="text-[12px] font-bold tracking-[1.5px]" style={{ color: "#E0452B" }}>TODAY&apos;S COMBO KING</p>
                <p className="truncate text-[20px] font-extrabold" style={{ color: c.ink }}>{king ? king.name : "No combo yet"}</p>
                <p className="text-[13px]" style={{ color: c.muted }}>
                  {king ? `${king.combos} combos · ${king.gifts.toLocaleString()} gifts` : "Send a Super Combo in any room to take the crown"}
                </p>
              </div>
            </div>
          </div>

          {/* tabs */}
          <div className="mt-4 flex gap-2">
            {([["king", "🔥 Most combos"], ["big", "🚀 Biggest combo"]] as const).map(([k, label]) => (
              <button key={k} onClick={() => setTab(k)} className="flex-1 rounded-full py-2 text-[14px] font-bold"
                style={tab === k ? { background: "#E0452B", color: "#fff" } : { background: c.card, color: c.ink, boxShadow: c.shadow }}>
                {label}
              </button>
            ))}
          </div>

          <div className="mt-3 overflow-hidden rounded-2xl" style={{ background: c.card, boxShadow: c.shadow }}>
            {rows === null ? (
              <p className="p-6 text-center text-[14px]" style={{ color: c.muted }}>Loading…</p>
            ) : list.length === 0 ? (
              <p className="p-6 text-center text-[14px]" style={{ color: c.muted }}>No combos today yet.</p>
            ) : (
              list.map((r, i) => {
                const t = tierOf(r.biggest);
                return (
                  <div key={r.name + i} className="flex items-center gap-3 border-b px-4 py-3 last:border-b-0" style={{ borderColor: "rgba(128,128,128,.15)" }}>
                    <span className="w-8 text-center text-[18px] font-extrabold" style={{ color: c.muted }}>{MEDAL[i] || i + 1}</span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] font-bold" style={{ color: c.ink }}>{r.name}</p>
                      <p className="text-[12px]" style={{ color: c.muted }}>{r.gifts.toLocaleString()} gifts in combos</p>
                    </div>
                    {tab === "king" ? (
                      <span className="text-[16px] font-extrabold" style={{ color: "#E0452B" }}>🔥 {r.combos}</span>
                    ) : (
                      <span className="flex items-center gap-1.5">
                        {t && <span className="rounded-md px-1.5 py-0.5 text-[10px] font-extrabold text-white" style={{ background: t.color }}>{t.label}</span>}
                        <span className="text-[16px] font-extrabold" style={{ color: c.ink }}>{r.biggestIcon} ×{r.biggest}</span>
                      </span>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* how it works */}
          <p className="pb-2 pl-1 pt-6 text-[13px] font-bold tracking-[1.5px]" style={{ color: c.muted }}>COMBO TIERS</p>
          <div className="grid grid-cols-2 gap-2">
            {TIERS.map((t) => (
              <div key={t.n} className="rounded-xl p-3" style={{ background: c.card, boxShadow: c.shadow, borderLeft: `4px solid ${t.color}` }}>
                <p className="text-[12px] font-extrabold" style={{ color: t.color }}>{t.label}</p>
                <p className="text-[18px] font-extrabold" style={{ color: c.ink }}>×{t.n}</p>
              </div>
            ))}
          </div>
          <p className="pb-2 pl-1 pt-6 text-[13px] font-bold tracking-[1.5px]" style={{ color: c.muted }}>BADGES</p>
          <div className="space-y-2 text-[14px]" style={{ color: c.text }}>
            <p className="rounded-xl p-3" style={{ background: c.card, boxShadow: c.shadow }}>🔥 <b>Combo Master</b> — start 10, then 100 combos</p>
            <p className="rounded-xl p-3" style={{ background: c.card, boxShadow: c.shadow }}>🚀 <b>Combo Legend</b> — one combo of ×100, then ×500</p>
            <p className="rounded-xl p-3" style={{ background: c.card, boxShadow: c.shadow }}>⏱️ Anyone in the room can <b>Join ×10</b> for 15 seconds after a combo starts. Every gift is full price.</p>
          </div>
        </div>
      </div>
    </PageShell>
  );
}

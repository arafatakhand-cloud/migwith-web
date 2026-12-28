"use client";

import { useEffect, useState } from "react";
import { httpsCallable } from "../../../lib/functions";
import { functions } from "../../../lib/firebase";
import { useFounderPerms } from "../../../lib/founder";
import { FounderShell, card } from "../_Shell";

// 🎉 Launch Bonus (miGlife only): one coin bonus per PERSON on launch day.
// The same phone, the same email or more than "Max per IP" IDs on one network
// are refused by the server (launchBonus). Same as the app (LaunchBonusTool).

type Stats = { claimed: number; coins: number; blockedPhone: number; blockedEmail: number; blockedIp: number };
type Cfg = { on: boolean; amount: number; day: string; minLevel: number; maxPerIp: number; today?: string; stats?: Stats };
const launchBonus = httpsCallable<Record<string, unknown>, Cfg>(functions, "launchBonus");
const fmt = (n?: number) => (n || 0).toLocaleString("en-US");

export default function LaunchBonusPage() {
  const f = useFounderPerms();
  const [cfg, setCfg] = useState<Cfg | null>(null);
  const [form, setForm] = useState({ on: false, amount: "", day: "2026-12-16", minLevel: "30", maxPerIp: "3" });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; error: boolean } | null>(null);

  const run = async (data: Record<string, unknown>, okText?: string) => {
    setBusy(true);
    setMsg(null);
    try {
      const r = await launchBonus(data);
      const c = r.data;
      setCfg(c);
      setForm({ on: c.on, amount: c.amount > 0 ? String(c.amount) : "", day: c.day, minLevel: String(c.minLevel), maxPerIp: String(c.maxPerIp) });
      if (okText) setMsg({ text: okText, error: false });
    } catch (e) {
      const t = e instanceof Error ? e.message : "";
      setMsg({ text: t && !t.startsWith("internal") ? t : "Could not load. Please try again.", error: true });
    } finally {
      setBusy(false);
    }
  };
  useEffect(() => {
    if (f.loaded && f.isMigwith) run({ action: "config" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [f.loaded, f.isMigwith]);

  const digits = (v: string) => v.replace(/\D/g, "").slice(0, 10);
  const field = (label: string, key: "amount" | "day" | "minLevel" | "maxPerIp", isNum: boolean) => (
    <label className="block">
      <span className="text-xs text-[#8A6A55]">{label}</span>
      <input
        value={form[key]}
        inputMode={isNum ? "numeric" : "text"}
        onChange={(e) => setForm({ ...form, [key]: isNum ? digits(e.target.value) : e.target.value.replace(/[^\d-]/g, "").slice(0, 10) })}
        className="mt-0.5 w-full rounded-[10px] border border-[#EAD7C6] px-3 py-2 font-semibold outline-none focus:border-[#FF7A59]"
      />
    </label>
  );
  const row = (a: string, b?: number) => (
    <div className="flex justify-between border-b border-[#F3E6DA] py-1.5 text-sm">
      <span className="text-[#7A5A44]">{a}</span>
      <b className="text-[#3B2A1E]">{fmt(b)}</b>
    </div>
  );

  return (
    <FounderShell title="🎉 App Launch & Victory Day Bonus" allowed={f.isMigwith} loaded={f.loaded}>
      <div className={`${card} space-y-3`}>
        <p className="text-xs text-[#5B6B8C]">
          App only (the website can&apos;t check the phone). Every ID at the minimum level can claim once on the claim day (Dhaka time). One per person: the same phone, the same email or more
          than &quot;Max per IP&quot; IDs on one network get no second bonus. Coins come from the house.
        </p>
        {!cfg ? (
          <p className="text-sm text-[#5B6B8C]">{busy ? "Loading…" : msg?.text || "Loading…"}</p>
        ) : (
          <>
            <div className="flex items-center justify-between rounded-xl bg-[#FFF4EC] px-4 py-3">
              <b className="text-sm text-[#3B2A1E]">Turned on</b>
              <button
                type="button"
                role="switch"
                aria-checked={form.on}
                onClick={() => setForm({ ...form, on: !form.on })}
                className={`relative h-[26px] w-[46px] rounded-full transition ${form.on ? "bg-[#22C55E]" : "bg-[#CBD5E1]"}`}
              >
                <span className={`absolute top-[3px] h-5 w-5 rounded-full bg-white shadow transition-all ${form.on ? "left-[23px]" : "left-[3px]"}`} />
              </button>
            </div>
            {field("Coins per person", "amount", true)}
            {field("Claim day (Dhaka) · yyyy-MM-dd", "day", false)}
            {field("Minimum level", "minLevel", true)}
            {field("Max per IP", "maxPerIp", true)}
            {cfg.today && (
              <p className="text-xs text-[#8A6A55]">
                Today in Dhaka: {cfg.today}
                {cfg.today === form.day ? " · ✅ claim day" : ""}
              </p>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                run(
                  {
                    action: "save",
                    on: form.on,
                    amount: Number(form.amount || 0),
                    day: form.day.trim(),
                    minLevel: Number(form.minLevel || 30),
                    maxPerIp: Number(form.maxPerIp || 3),
                  },
                  "✅ Saved",
                )
              }
              className="w-full rounded-xl bg-[#3B2A1E] py-2.5 font-bold text-white disabled:opacity-60"
            >
              {busy ? "Saving…" : "💾 Save"}
            </button>
            {msg && <p className={`text-sm ${msg.error ? "text-[#B91C1C]" : "text-[#2E7D32]"}`}>{msg.text}</p>}
            <div>
              <div className="flex items-center justify-between">
                <b className="text-sm">📊 Claims</b>
                <button type="button" disabled={busy} onClick={() => run({ action: "config" })} className="text-[13px] font-bold text-[#2563EB]">
                  ↻ Refresh
                </button>
              </div>
              {row("People claimed", cfg.stats?.claimed)}
              {row("Coins given", cfg.stats?.coins)}
              {row("Blocked (same phone)", cfg.stats?.blockedPhone)}
              {row("Blocked (same email)", cfg.stats?.blockedEmail)}
              {row("Blocked (IP limit)", cfg.stats?.blockedIp)}
            </div>
          </>
        )}
      </div>
    </FounderShell>
  );
}

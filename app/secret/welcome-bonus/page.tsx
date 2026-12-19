"use client";

import { useEffect, useState } from "react";
import { httpsCallable } from "firebase/functions";
import { functions } from "../../../lib/firebase";
import { useFounderPerms } from "../../../lib/founder";
import { FounderShell, card } from "../_Shell";

// 🎉 Welcome Bonus (miGlife only): how many coins every NEW ID starts with.
// Saved by the server (welcomeBonusConfig) in app_settings/welcome_bonus;
// createNormalUserId and ceoCreateUserId read it. Old IDs are not touched.

type Cfg = {
  coins: number;
  isDefault: boolean;
  defaultCoins: number;
  max: number;
  updatedBy: string | null;
  updatedAt: number | null;
};
const welcomeBonusConfig = httpsCallable<{ coins?: number }, Cfg>(functions, "welcomeBonusConfig");
const fmt = (n?: number) => (n || 0).toLocaleString("en-US");
const QUICK = [0, 100, 200, 500, 1000, 5000];

export default function WelcomeBonusPage() {
  const f = useFounderPerms();
  const [cfg, setCfg] = useState<Cfg | null>(null);
  const [coins, setCoins] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; error: boolean } | null>(null);

  const run = async (data: { coins?: number }, okText?: string) => {
    setBusy(true);
    setMsg(null);
    try {
      const r = await welcomeBonusConfig(data);
      setCfg(r.data);
      setCoins(String(r.data.coins));
      if (okText) setMsg({ text: okText, error: false });
    } catch (e) {
      const t = e instanceof Error ? e.message : "";
      setMsg({
        text: t && !t.startsWith("internal") ? t : "Could not load. Is welcomeBonusConfig deployed?",
        error: true,
      });
    } finally {
      setBusy(false);
    }
  };
  useEffect(() => {
    if (f.loaded && f.isMigwith) run({});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [f.loaded, f.isMigwith]);

  const n = Number(coins);
  const valid = coins !== "" && Number.isInteger(n) && n >= 0 && n <= (cfg?.max ?? 100000);
  const changed = cfg != null && valid && n !== cfg.coins;

  return (
    <FounderShell title="🎉 Welcome Bonus" allowed={f.isMigwith} loaded={f.loaded}>
      <div className={`${card} space-y-3`}>
        <p className="text-xs text-[#5B6B8C]">
          Every new ID (app and website) starts with this many coins. Old IDs keep their coins. Set 0 for no welcome
          bonus.
        </p>
        {!cfg ? (
          <p className="text-sm text-[#5B6B8C]">{busy ? "Loading…" : msg?.text || "Loading…"}</p>
        ) : (
          <>
            <div className="rounded-xl bg-[#FFF4EC] px-4 py-3 text-center">
              <div className="text-xs text-[#8A6A55]">New IDs get now</div>
              <div className="text-3xl font-extrabold text-[#3B2A1E]">🪙 {fmt(cfg.coins)}</div>
              <div className="mt-0.5 text-[11px] text-[#8A6A55]">
                {cfg.isDefault
                  ? `Default (${fmt(cfg.defaultCoins)}) — not changed yet`
                  : `Set by ${cfg.updatedBy || "miglife"}${cfg.updatedAt ? ` · ${new Date(cfg.updatedAt).toLocaleString("en-GB", { timeZone: "Asia/Dhaka" })}` : ""}`}
              </div>
            </div>
            <label className="block">
              <span className="text-xs text-[#8A6A55]">Coins for every new ID (0 – {fmt(cfg.max)})</span>
              <input
                value={coins}
                inputMode="numeric"
                onChange={(e) => setCoins(e.target.value.replace(/\D/g, "").slice(0, 6))}
                className="mt-0.5 w-full rounded-[10px] border border-[#EAD7C6] px-3 py-2 text-lg font-semibold outline-none focus:border-[#FF7A59]"
              />
            </label>
            <div className="flex flex-wrap gap-1.5">
              {QUICK.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => setCoins(String(q))}
                  className={`rounded-full border px-3 py-1 text-[13px] font-bold ${
                    String(q) === coins ? "border-[#FF7A59] bg-[#FF7A59] text-white" : "border-[#EAD7C6] text-[#7A5A44]"
                  }`}
                >
                  {fmt(q)}
                </button>
              ))}
            </div>
            {coins !== "" && !valid && <p className="text-sm text-[#B91C1C]">Enter 0 to {fmt(cfg.max)}.</p>}
            <button
              type="button"
              disabled={busy || !changed}
              onClick={() => {
                if (!confirm(`Every new ID will start with ${fmt(n)} coins. Save?`)) return;
                run({ coins: n }, `✅ Saved — new IDs now get ${fmt(n)} coins`);
              }}
              className="w-full rounded-xl bg-[#3B2A1E] py-2.5 font-bold text-white disabled:opacity-60"
            >
              {busy ? "Saving…" : "💾 Save"}
            </button>
            {msg && <p className={`text-sm ${msg.error ? "text-[#B91C1C]" : "text-[#2E7D32]"}`}>{msg.text}</p>}
          </>
        )}
      </div>
    </FounderShell>
  );
}

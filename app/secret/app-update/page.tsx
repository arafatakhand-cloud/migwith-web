"use client";

import { useEffect, useState } from "react";
import { httpsCallable } from "../../../lib/functions";
import { functions } from "../../../lib/firebase";
import { useFounderPerms } from "../../../lib/founder";
import { FounderShell, card } from "../_Shell";

// 📲 App Update (miglife only): the newest version + "must update below", for the Play
// Store build and the web APK (app_config/latest — what every phone reads).
// Server: appUpdateConfig. Same as the app (AppUpdateTool).

type One = { versionCode: number; versionName: string; notes: string; minVersionCode: number; apkUrl?: string };
type All = { play: One; apk: One };
const appUpdateConfig = httpsCallable<Record<string, unknown>, All>(functions, "appUpdateConfig");

export default function AppUpdatePage() {
  const f = useFounderPerms();
  const [track, setTrack] = useState<"play" | "apk">("play");
  const [all, setAll] = useState<All | null>(null);
  const [form, setForm] = useState({ code: "", name: "", notes: "", min: "", apkUrl: "" });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; error: boolean } | null>(null);

  const fill = (a: All, t: "play" | "apk") => {
    const o = a[t];
    setForm({ code: o.versionCode ? String(o.versionCode) : "", name: o.versionName, notes: o.notes, min: String(o.minVersionCode || 0), apkUrl: o.apkUrl || "" });
  };
  useEffect(() => {
    if (!f.loaded || !f.isMigwith) return;
    appUpdateConfig({ action: "get" })
      .then((r) => {
        setAll(r.data);
        fill(r.data, "play");
      })
      .catch((e) => setMsg({ text: e?.message || "Could not load.", error: true }));
  }, [f.loaded, f.isMigwith]);

  const save = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const r = await appUpdateConfig({
        action: "set",
        track,
        versionCode: Number(form.code || 0),
        versionName: form.name.trim(),
        notes: form.notes.trim(),
        minVersionCode: Number(form.min || 0),
        apkUrl: form.apkUrl.trim(),
      });
      setAll(r.data);
      fill(r.data, track);
      setMsg({ text: "✅ Saved — phones see it now.", error: false });
    } catch (e) {
      const t = e instanceof Error ? e.message : "";
      setMsg({ text: t && !t.startsWith("internal") ? t : "Could not save. Please try again.", error: true });
    } finally {
      setBusy(false);
    }
  };

  const digits = (v: string) => v.replace(/\D/g, "").slice(0, 6);
  const input = "mt-0.5 w-full rounded-[10px] border border-[#EAD7C6] px-3 py-2 font-semibold outline-none focus:border-[#0F9D58]";
  const label = "text-xs text-[#8A6A55]";
  const cur = all?.[track];
  const min = Number(form.min || 0);

  return (
    <FounderShell title="📲 App Update" allowed={f.isMigwith} loaded={f.loaded}>
      <div className={`${card} space-y-3`}>
        <p className="text-xs text-[#5B6B8C]">Phones read this at once. Play Store and the web APK each have their own numbers.</p>
        <div className="flex gap-1.5">
          {(
            [
              ["play", "🛒 Play Store"],
              ["apk", "📦 Web APK"],
            ] as const
          ).map(([k, l]) => (
            <button
              key={k}
              type="button"
              onClick={() => {
                if (k === track) return;
                setTrack(k);
                setMsg(null);
                if (all) fill(all, k);
              }}
              className={`flex-1 rounded-full py-2 text-[13px] font-extrabold ${k === track ? "bg-[#0F9D58] text-white" : "bg-[#F3EAE2] text-[#5B3A26]"}`}
            >
              {l}
            </button>
          ))}
        </div>
        {!all ? (
          <p className="text-sm text-[#5B6B8C]">{msg?.text || "Loading…"}</p>
        ) : (
          <>
            <p className="text-[11px] font-extrabold tracking-wide text-[#8A6A55]">NEWEST VERSION</p>
            <div className="flex gap-2">
              <label className="block flex-1">
                <span className={label}>Version code</span>
                <input value={form.code} inputMode="numeric" onChange={(e) => setForm({ ...form, code: digits(e.target.value) })} className={input} />
              </label>
              <label className="block flex-1">
                <span className={label}>Version name</span>
                <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value.slice(0, 20) })} className={input} />
              </label>
            </div>
            <label className="block">
              <span className={label}>What&apos;s new (shown in the popup)</span>
              <textarea value={form.notes} rows={2} onChange={(e) => setForm({ ...form, notes: e.target.value.slice(0, 300) })} className={input} />
            </label>
            {track === "apk" && (
              <label className="block">
                <span className={label}>APK link (https://…)</span>
                <input value={form.apkUrl} onChange={(e) => setForm({ ...form, apkUrl: e.target.value.trim().slice(0, 1000) })} className={input} />
              </label>
            )}
            <p className="text-[11px] font-extrabold tracking-wide text-[#8A6A55]">MUST UPDATE BELOW</p>
            <label className="block">
              <span className={label}>Minimum version code (0 = off)</span>
              <input value={form.min} inputMode="numeric" onChange={(e) => setForm({ ...form, min: digits(e.target.value) })} className={input} />
            </label>
            <p className="text-xs text-[#7A6A60]">{min > 0 ? `Phones below ${min} see a full screen they can't close until they update.` : "Off — nobody is forced to update."}</p>
            {track === "play" && (
              <p className="rounded-[10px] bg-[#FFF4E5] px-3 py-2 text-xs text-[#9A3412]">⚠️ Raise the minimum only after the build is LIVE on Play Store.</p>
            )}
            <button type="button" disabled={busy} onClick={save} className="w-full rounded-xl bg-[#3B2A1E] py-2.5 font-bold text-white disabled:opacity-60">
              {busy ? "Saving…" : "💾 Save"}
            </button>
            {msg && <p className={`text-sm ${msg.error ? "text-[#B91C1C]" : "text-[#2E7D32]"}`}>{msg.text}</p>}
            {cur && (
              <p className="text-xs text-[#7A6A60]">
                Now saved: newest {cur.versionCode} ({cur.versionName || "—"}) · minimum {cur.minVersionCode > 0 ? cur.minVersionCode : "0 (off)"}
              </p>
            )}
          </>
        )}
      </div>
    </FounderShell>
  );
}

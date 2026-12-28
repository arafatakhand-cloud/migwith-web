"use client";

// 🔌 VPS power through DigitalOcean (app/api/vps-power: on Vercel, so it works
// when the VPS and Firebase don't). Used by /vps-power and Secret → VPS Status.
// The password stays only in this box; the browser may offer to save it.
import { useState } from "react";

const GOOD = "#0F9D58", WARN = "#E08A00", BAD = "#D93025", INK = "#0B1F3A", SUB = "#5B6B8C";

type Info = { name: string; status: string; memoryMb: number; vcpus: number; last: { action: string; at: number } | null; sent?: string };

const ago = (ms: number) => {
  const s = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  return s < 60 ? `${s}s ago` : s < 3600 ? `${Math.floor(s / 60)} min ago` : s < 86400 ? `${Math.floor(s / 3600)} h ago` : `${Math.floor(s / 86400)} days ago`;
};

function Row({ k, v, color }: { k: string; v: string; color?: string }) {
  return (
    <div className="flex gap-2 py-0.5 text-[12.5px]">
      <span className="flex-1" style={{ color: SUB }}>{k}</span>
      <span data-notranslate className="text-right font-bold" style={{ color: color || INK }}>{v}</span>
    </div>
  );
}

export default function VpsPower() {
  const [password, setPassword] = useState("");
  const [info, setInfo] = useState<Info | null>(null);
  const [problem, setProblem] = useState("");
  const [done, setDone] = useState("");
  const [busy, setBusy] = useState("");
  const [armed, setArmed] = useState("");

  const call = async (action: "status" | "reboot" | "power_cycle") => {
    setBusy(action);
    setProblem("");
    setDone("");
    try {
      const r = await fetch("/api/vps-power", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password, action }),
        cache: "no-store",
      });
      const j = await r.json().catch(() => null);
      if (!r.ok || !j) throw new Error(j?.error || `Error ${r.status}. Try again.`);
      setInfo(j);
      if (j.sent) setDone(`✅ ${j.sent === "reboot" ? "Reboot" : j.sent === "power_cycle" ? "Power cycle" : "Power on"} sent to DigitalOcean. Back in ~1–2 min.`);
    } catch (e) {
      setProblem(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy("");
      setArmed("");
    }
  };

  const status = info?.status || "";
  const mem = info?.memoryMb || 0;
  return (
    <div className="rounded-2xl bg-white p-4 shadow-sm">
      <p className="mb-1.5 text-[14px] font-extrabold" style={{ color: INK }}>🔌 VPS power (DigitalOcean)</p>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (password && !busy) void call("status");
        }}
        className="flex gap-2"
      >
        <input type="text" name="username" autoComplete="username" value="vps-restart" readOnly hidden />
        <input
          type="password"
          name="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Restart password"
          className="min-w-0 flex-1 rounded-xl border border-[#D4DDEB] bg-white px-3 py-2.5 text-base outline-none focus:border-[#2F80ED]"
          style={{ color: INK }}
        />
        <button type="submit" disabled={!password || !!busy} className="rounded-xl bg-[#2563EB] px-4 text-[13.5px] font-extrabold text-white disabled:opacity-50">
          {busy === "status" ? "…" : "Check"}
        </button>
      </form>

      {info && (
        <div className="mt-2">
          <Row k="Machine" v={`${info.name} · ${info.vcpus} vCPU · ${mem >= 1024 ? `${Math.floor(mem / 1024)} GB` : `${mem} MB`}`} />
          <Row k="Power" v={status === "active" ? "🟢 on" : status === "off" ? "🔴 off" : `🟡 ${status}`} color={status === "active" ? GOOD : status === "off" ? BAD : WARN} />
          <Row k="Last restart" v={info.last ? `${ago(info.last.at)} · ${info.last.action}` : "never"} />
          <div className="mt-1.5 space-y-1.5">
            {(
              [["reboot", status === "off" ? "🔌 Power on VPS" : "🔄 Reboot VPS", false], ["power_cycle", "⚡ Power cycle (hard)", true]] as const
            )
              .filter(([, , hard]) => !(hard && status === "off"))
              .map(([key, label, hard]) => (
                <button
                  key={key}
                  type="button"
                  disabled={!!busy}
                  onClick={() => (armed === key ? void call(key) : (setArmed(key), setDone(""), setProblem("")))}
                  className={`w-full rounded-xl py-2.5 text-[13.5px] font-extrabold ${armed === key ? "bg-[#D93025] text-white" : hard ? "bg-[#3B0A0A] text-white" : "bg-[#E8EEF9] text-[#174EA6]"}`}
                >
                  {busy === key ? "…" : armed === key ? `⚠ Tap again: ${hard ? "power cycle" : status === "off" ? "power on" : "reboot"} the VPS` : label}
                </button>
              ))}
          </div>
        </div>
      )}

      {done && <p className="mt-1.5 rounded-lg bg-[#E8F7EE] p-2 text-[12.5px] font-bold" style={{ color: GOOD }}>{done}</p>}
      {problem && <p className="mt-1.5 rounded-lg bg-[#FFE9E7] p-2 text-[12.5px] font-bold" style={{ color: BAD }}>{problem}</p>}
      <p className="mt-1.5 text-[11.5px] leading-4" style={{ color: SUB }}>
        Works even when the VPS doesn&apos;t answer: web.miglife.app/vps-power needs no login. Reboot = clean restart (~1–2 min). Power cycle = like pulling the plug, only if reboot doesn&apos;t help. At most once per 10 min.
      </p>
    </div>
  );
}

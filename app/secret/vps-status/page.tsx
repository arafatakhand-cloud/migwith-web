"use client";

// 🖥 VPS Status (miGlife only) — the same as the app's VpsStatusTool: straight from the VPS
// (GET /admin/status), 🔁 Restart (POST /admin/restart) and 🔌 VPS power through DigitalOcean
// (founderVpsPower on FIREBASE itself, so it works when the VPS doesn't answer).
import { useCallback, useEffect, useState } from "react";
import { getFunctions, httpsCallable } from "firebase/functions";
import app, { API_VPS_URL, auth } from "../../../lib/firebase";
import { useFounderPerms } from "../../../lib/founder";
import { FounderShell, card } from "../_Shell";

/* eslint-disable @typescript-eslint/no-explicit-any */
const GOOD = "#0F9D58", WARN = "#E08A00", BAD = "#D93025", INK = "#0B1F3A", SUB = "#5B6B8C";
const ago = (ms: number, now: number) => {
  if (!ms) return "never";
  const s = Math.max(0, Math.floor((now - ms) / 1000));
  return s < 60 ? `${s}s ago` : s < 3600 ? `${Math.floor(s / 60)} min ago` : `${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} min ago`;
};
const dur = (s: number) => (s < 3600 ? `${Math.floor(s / 60)} min` : s < 86400 ? `${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} min` : `${Math.floor(s / 86400)} days ${Math.floor((s % 86400) / 3600)} h`);
const pct = (p: number, warn: number, bad: number) => (p >= bad ? BAD : p >= warn ? WARN : GOOD);
const sec = (ms: number) => `${(ms / 1000).toFixed(1)} s`;
const speed = (ms: number) => (ms < 1500 ? GOOD : ms < 3000 ? WARN : BAD);
const HEALTH: Record<string, string> = { app_start: "📱 App start", room_open: "💬 Room → first lines" };

function Box({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className={card}>
      <p className="mb-1.5 text-[14px] font-extrabold" style={{ color: INK }}>{title}</p>
      {children}
    </div>
  );
}
function Row({ k, v, color }: { k: string; v: string; color?: string }) {
  return (
    <div className="flex gap-2 py-0.5 text-[12.5px]">
      <span className="flex-1" style={{ color: SUB }}>{k}</span>
      <span data-notranslate className="text-right font-bold" style={{ color: color || INK }}>{v}</span>
    </div>
  );
}

async function adminCall(path: string, init?: RequestInit): Promise<{ ok: boolean; status: number; body: any }> {
  const token = await auth.currentUser?.getIdToken();
  if (!token) return { ok: false, status: 0, body: { error: { message: "Not logged in." } } };
  const r = await fetch(`${API_VPS_URL}${path}`, { ...init, headers: { ...(init?.headers || {}), Authorization: `Bearer ${token}` }, cache: "no-store" });
  return { ok: r.ok, status: r.status, body: await r.json().catch(() => ({})) };
}

export default function VpsStatusPage() {
  const f = useFounderPerms();
  const [state, setState] = useState<{ j?: any; took?: number; fail?: string } | null>(null);
  const [auto, setAuto] = useState(true);

  const load = useCallback(async () => {
    const t0 = Date.now();
    try {
      const r = await adminCall("/admin/status", { signal: AbortSignal.timeout(12_000) });
      if (r.ok) setState({ j: r.body, took: Date.now() - t0 });
      else setState({ fail: r.status === 404 ? "The VPS has the old api.js (no /admin/status yet)." : r.body?.error?.message || `The VPS answered with error ${r.status}.` });
    } catch {
      setState({ fail: "❌ The VPS did not answer. It may be down — Firebase takes over the bots by itself; check DigitalOcean → migbots." });
    }
  }, []);

  useEffect(() => {
    if (!f.isMigwith) return;
    void load();
    if (!auto) return;
    const t = setInterval(() => void load(), 15_000); // refreshes by itself while the page is open
    return () => clearInterval(t);
  }, [f.isMigwith, auto, load]);

  return (
    <FounderShell title="🖥 VPS Status" allowed={f.isMigwith} loaded={f.loaded}>
      <div className="space-y-2.5">
        <p className="text-xs" style={{ color: SUB }}>Read only — straight from the VPS. Only the Restart and VPS power buttons change anything.</p>
        <div className="flex gap-2">
          <button type="button" onClick={() => (setState(null), load())} className="rounded-[10px] bg-[#174EA6] px-3.5 py-2 text-[13px] font-bold text-white">↻ Refresh</button>
          <button type="button" onClick={() => setAuto((v) => !v)} className="rounded-[10px] bg-[#E8EEF9] px-3.5 py-2 text-[13px] font-bold" style={{ color: INK }}>
            {auto ? "⏱ Auto 15s: ON" : "⏱ Auto: OFF"}
          </button>
        </div>
        {!state ? (
          <p className="text-[13px]" style={{ color: SUB }}>Loading…</p>
        ) : state.fail ? (
          <Box title="⚠ Not available">
            <p className="text-[13px]" style={{ color: BAD }}>{state.fail}</p>
          </Box>
        ) : (
          <Body j={state.j} took={state.took || 0} />
        )}
        {state && <PowerCard />}
      </div>
    </FounderShell>
  );
}

function Body({ j, took }: { j: any; took: number }) {
  const now = Number(j?.now) || Date.now();
  const sv = j?.services || {};
  const cpu = j?.cpu || {}, mem = j?.memory || {}, disk = j?.disk, up = j?.uptime || {}, v = j?.versions || {}, live = j?.live || {}, tr = j?.triggers || {};
  const load: number[] = cpu.load || [];
  const loadPct = cpu.cores ? Math.floor(((load[0] || 0) / cpu.cores) * 100) : 0;
  return (
    <>
      <Box title="🟢 Services">
        {["migapi", "migbots"].map((s) => (
          <Row key={s} k={s} v={sv[s] === "active" ? "✅ running" : `❌ ${sv[s] || "unknown"}`} color={sv[s] === "active" ? GOOD : BAD} />
        ))}
        {(
          [["bots", "Bots heartbeat"], ["api", "API heartbeat"]] as const
        ).map(([k, label]) => {
          const at = Number(j?.beats?.[k]?.at || 0);
          const age = now - at;
          return <Row key={k} k={label} v={ago(at, now)} color={at && age < 90_000 ? GOOD : at && age < 180_000 ? WARN : BAD} />;
        })}
        <Row k="Answer time (browser → VPS)" v={`${took} ms`} color={took < 800 ? GOOD : took < 2500 ? WARN : BAD} />
      </Box>
      <Box title="💻 Server">
        <Row k={`CPU (${cpu.cores || 0} cores) — load 1 / 5 / 15 min`} v={load.map((x) => Number(x).toFixed(2)).join(" / ")} color={pct(loadPct, 70, 100)} />
        <Row k={`RAM (${mem.totalGb || 0} GB)`} v={`${mem.usedPct || 0}% used`} color={pct(mem.usedPct || 0, 75, 90)} />
        {disk && <Row k={`Disk (${disk.totalGb} GB)`} v={`${disk.usedPct}% used`} color={pct(disk.usedPct, 75, 90)} />}
        <Row k="Server running for" v={dur(up.serverSec || 0)} />
        <Row k="migapi running for" v={dur(up.apiSec || 0)} />
        <Row k="Node / kernel" v={`${v.node || ""} / ${v.kernel || ""}`} />
      </Box>
      <Box title="📡 Live">
        <Row k="Phones connected" v={String(live.clients || 0)} />
        <Row k="Rooms being watched" v={String(live.rooms || 0)} />
        <Row k="Online (heartbeats)" v={String(live.online || 0)} />
        <Row k="Calls now / served since start" v={`${j?.inFlight || 0} / ${j?.served || 0}`} />
        <Row k="Triggers queue / failed" v={`${tr.queue || 0} / ${tr.failed || 0}`} color={tr.failed > 0 ? WARN : GOOD} />
      </Box>
      <Health h={j?.appHealth} now={now} />
      <Box title="🐢 Slowest functions (since migapi started)">
        {!(j?.slow || []).length && <p className="text-xs" style={{ color: SUB }}>Not enough calls yet.</p>}
        {(j?.slow || []).map((x: any) => (
          <div key={x.name} data-notranslate className="flex gap-2 text-xs">
            <span className="flex-1" style={{ color: INK }}>{x.name}</span>
            <span style={{ color: SUB }}>{x.calls}×</span>
            <span className="font-bold" style={{ color: x.avgMs >= 3000 ? BAD : x.avgMs >= 800 ? WARN : GOOD }}>avg {x.avgMs} ms · max {x.maxMs}</span>
          </div>
        ))}
        <p className="mt-1 text-[11px]" style={{ color: SUB }}>Green under 0.8 s · orange under 3 s · red slower.</p>
      </Box>
      <Box title="📈 Most called">
        {(j?.busy || []).map((x: any) => (
          <Row key={x.name} k={x.name} v={`${x.calls}× · avg ${x.avgMs} ms`} />
        ))}
      </Box>
      <Box title="🧾 Last problems (24 h, newest first)">
        {!(j?.problems || []).length && <p className="text-[13px]" style={{ color: GOOD }}>✅ No problems.</p>}
        {(j?.problems || []).slice(0, 40).map((line: string, i: number) => (
          <p key={i} data-notranslate className="mb-1 whitespace-pre-wrap break-all rounded-lg bg-[#F6F8FC] p-1.5 font-mono text-[11px] leading-[14px]" style={{ color: line.includes("🐢") ? WARN : BAD }}>
            {line}
          </p>
        ))}
      </Box>
      <RestartCard j={j} now={now} />
    </>
  );
}

function Health({ h, now }: { h: any; now: number }) {
  const [open, setOpen] = useState("");
  const [copied, setCopied] = useState("");
  if (!h)
    return (
      <Box title="💥 App crashes · ⏱ App speed">
        <p className="text-xs" style={{ color: SUB }}>Nothing yet — the phones send these once they have the new app.</p>
      </Box>
    );
  return (
    <>
      <Box title="💥 App crashes (24 h)">
        <p className="text-[13px] font-bold" style={{ color: h.crashes24h ? BAD : GOOD }}>
          {h.crashes24h ? `${h.crashes24h} crashes · ${h.crashPeople24h} people` : "✅ No crashes."}
        </p>
        {(h.topCrashes || []).map((c: any) => (
          <div key={c.sig} data-notranslate className="mt-1.5 rounded-lg bg-[#F6F8FC] p-2">
            <button type="button" onClick={() => setOpen(open === c.sig ? "" : c.sig)} className="w-full text-left">
              <span className="block break-all text-[11.5px] font-bold leading-[14px]" style={{ color: BAD }}>{String(c.title).replace("com.migwith.app.", "")}</span>
              <span className="block text-[11px]" style={{ color: SUB }}>
                {c.count}× · {c.people} {c.people === 1 ? "person" : "people"} · v{c.v}
                {c.devices?.length ? ` · ${c.devices.join(", ")}` : ""} · {ago(c.lastAt, now)}
              </span>
            </button>
            {open === c.sig && (
              <>
                <pre className="mt-1 max-h-64 overflow-auto whitespace-pre-wrap break-all text-[10.5px]" style={{ color: INK }}>{c.stack}</pre>
                <button
                  type="button"
                  onClick={() => navigator.clipboard.writeText(`${c.title}\n\n${c.stack || ""}`).then(() => setCopied(c.sig))}
                  className="text-[12.5px] font-bold text-[#174EA6]"
                >
                  {copied === c.sig ? "✓ Copied" : "📋 Copy"}
                </button>
              </>
            )}
          </div>
        ))}
      </Box>
      <Box title="⏱ App speed">
        {!(h.speed || []).length ? (
          <p className="text-xs" style={{ color: SUB }}>Not enough data yet.</p>
        ) : (
          <table className="w-full text-[12.5px]">
            <thead style={{ color: SUB }}>
              <tr className="text-right text-[11px]"><th /><th>times</th><th>usual</th><th>slowest 10%</th></tr>
            </thead>
            <tbody>
              {h.speed.map((r: any) => (
                <tr key={r.name} className="text-right font-bold">
                  <td className="text-left font-normal" style={{ color: INK }}>{HEALTH[r.name] || r.name}</td>
                  <td style={{ color: INK }}>{Number(r.count).toLocaleString("en-US")}</td>
                  <td style={{ color: speed(r.p50Ms) }}>{sec(r.p50Ms)}</td>
                  <td style={{ color: speed(r.p90Ms) }}>{sec(r.p90Ms)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {!!(h.slowDevices || []).length && <p className="mt-2 text-[12.5px] font-extrabold" style={{ color: INK }}>🐢 Slowest phones</p>}
        {(h.slowDevices || []).map((d: any, i: number) => (
          <Row
            key={i}
            k={`${d.device}${d.ramMb ? ` (${Math.floor((d.ramMb + 512) / 1024)} GB)` : ""} · ${d.name === "app_start" ? "start" : "room"}`}
            v={`${sec(d.avgMs)} · ${d.count}×`}
            color={speed(d.avgMs)}
          />
        ))}
        <p className="mt-1 text-[11px]" style={{ color: SUB }}>Green under 1.5 s · orange under 3 s · red slower.</p>
      </Box>
    </>
  );
}

const RESTART: [string, string, string, string][] = [
  ["bots", "🤖 Restart bots (migbots)", "migbots", "bg-[#FFF4E0] text-[#8A4B00]"],
  ["api", "🌐 Restart API (migapi)", "migapi", "bg-[#FFE9E7] text-[#A61B12]"],
  ["both", "🔁 Restart both", "migapi + migbots", "bg-[#D93025] text-white"],
];

// 🔁 POST /admin/restart {which}. Tap twice; at most once per 2 minutes (the server checks).
function RestartCard({ j, now }: { j: any; now: number }) {
  const [armed, setArmed] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; msg: string; at: number } | null>(null);
  const sv = j?.services || {};
  const restart = async (which: string, name: string) => {
    setBusy(true);
    try {
      const r = await adminCall("/admin/restart", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ which }) });
      setResult(
        r.ok
          ? { ok: true, msg: `⏳ ${name} restarting… phones reconnect by themselves in ~10–20 s.`, at: Date.now() }
          : { ok: false, msg: r.body?.error?.message || `Error ${r.status}`, at: 0 }
      );
    } catch {
      setResult({ ok: false, msg: "The VPS did not answer.", at: 0 });
    } finally {
      setBusy(false);
      setArmed("");
    }
  };
  const back = !!result?.ok && Date.now() - result.at > 8_000 && sv.migapi === "active" && sv.migbots === "active";
  const last = j?.lastRestart;
  return (
    <Box title="🔁 Restart">
      <div className="space-y-1.5">
        {RESTART.map(([key, label, name, colors]) => (
          <button
            key={key}
            type="button"
            disabled={busy}
            onClick={() => (armed === key ? restart(key, name) : (setArmed(key), setResult(null)))}
            className={`w-full rounded-xl py-2.5 text-[13.5px] font-extrabold ${armed === key ? "bg-[#D93025] text-white" : colors}`}
          >
            {busy && armed === key ? "…" : armed === key ? `⚠ Tap again to restart ${name}` : label}
          </button>
        ))}
      </div>
      {result && (
        <p className="mt-1.5 rounded-lg p-2 text-[12.5px] font-bold" style={{ color: !result.ok ? BAD : back ? GOOD : WARN, background: result.ok ? "#E8F7EE" : "#FFE9E7" }}>
          {back ? "✅ Restarted — running again." : result.msg}
        </p>
      )}
      {!!last?.at && <Row k="Last restart" v={`${ago(last.at, now)} · ${last.which} · by ${last.by}`} />}
      <p className="mt-1.5 text-[11.5px] leading-4" style={{ color: SUB }}>
        Tap twice to confirm. Phones reconnect by themselves in ~10–20 s. Coins are safe — a round or bet in the middle is finished or refunded as usual. At most once every 2 minutes. miglife gets an alert each time.
      </p>
    </Box>
  );
}

// 🔌 founderVpsPower on FIREBASE itself (never through the VPS). Tap twice; once per 10 minutes.
function PowerCard() {
  const [info, setInfo] = useState<any>(null);
  const [problem, setProblem] = useState("");
  const [done, setDone] = useState("");
  const [busy, setBusy] = useState(false);
  const [armed, setArmed] = useState("");

  const call = useCallback(async (action: string) => {
    setBusy(true);
    try {
      // a full URL gives a separate client that never follows the site's "use VPS" switch
      const direct = getFunctions(app, `https://asia-south1-${app.options.projectId}.cloudfunctions.net`);
      const { data } = await httpsCallable<{ action: string }, any>(direct, "founderVpsPower")({ action });
      setInfo(data);
      setProblem("");
      if (data?.sent) setDone(`✅ ${data.sent === "reboot" ? "Reboot" : data.sent === "power_cycle" ? "Power cycle" : "Power on"} sent to DigitalOcean — back in ~1–2 min.`);
    } catch (e: any) {
      setProblem(e?.message || "Something went wrong.");
    } finally {
      setBusy(false);
      setArmed("");
    }
  }, []);
  useEffect(() => {
    void call("status");
  }, [call]);

  const status = String(info?.status || "");
  const mem = Number(info?.memoryMb || 0);
  const lastAt = Number(info?.last?.at || 0);
  return (
    <Box title="🔌 VPS power (DigitalOcean)">
      {!info ? (
        <>
          <p className="text-[12.5px] font-bold" style={{ color: problem ? WARN : SUB }}>{problem || "Loading…"}</p>
          {problem && (
            <button type="button" disabled={busy} onClick={() => (setProblem(""), call("status"))} className="py-1 text-[12.5px] font-bold text-[#174EA6]">↻ Try again</button>
          )}
        </>
      ) : (
        <>
          <Row k="Machine" v={`${info.name} · ${info.vcpus} vCPU · ${mem >= 1024 ? `${Math.floor(mem / 1024)} GB` : `${mem} MB`}`} />
          <Row k="Power" v={status === "active" ? "🟢 on" : status === "off" ? "🔴 off" : `🟡 ${status}`} color={status === "active" ? GOOD : status === "off" ? BAD : WARN} />
          <Row k="Last" v={lastAt ? `${ago(lastAt, Date.now())} · ${info.last?.action}` : "never"} />
          <div className="mt-1.5 space-y-1.5">
            {(
              [["reboot", status === "off" ? "🔌 Power on VPS" : "🔄 Reboot VPS", false], ["power_cycle", "⚡ Power cycle (hard)", true]] as const
            )
              .filter(([, , hard]) => !(hard && status === "off"))
              .map(([key, label, hard]) => (
                <button
                  key={key}
                  type="button"
                  disabled={busy}
                  onClick={() => (armed === key ? call(key) : (setArmed(key), setDone(""), setProblem("")))}
                  className={`w-full rounded-xl py-2.5 text-[13.5px] font-extrabold ${armed === key ? "bg-[#D93025] text-white" : hard ? "bg-[#3B0A0A] text-white" : "bg-[#E8EEF9] text-[#174EA6]"}`}
                >
                  {busy && armed === key ? "…" : armed === key ? `⚠ Tap again: ${hard ? "power cycle" : status === "off" ? "power on" : "reboot"} the VPS` : label}
                </button>
              ))}
          </div>
          {done && <p className="mt-1.5 rounded-lg bg-[#E8F7EE] p-2 text-[12.5px] font-bold" style={{ color: GOOD }}>{done}</p>}
          {problem && <p className="mt-1.5 rounded-lg bg-[#FFE9E7] p-2 text-[12.5px] font-bold" style={{ color: BAD }}>{problem}</p>}
          <p className="mt-1.5 text-[11.5px] leading-4" style={{ color: SUB }}>
            Works even when the VPS doesn&apos;t answer at all — it goes through Firebase → DigitalOcean. Try 🔁 Restart first. Reboot = clean restart (~1–2 min). Power cycle = like pulling the plug, only if reboot doesn&apos;t help. Tap twice · at most once per 10 min · miglife gets an alert.
          </p>
        </>
      )}
    </Box>
  );
}

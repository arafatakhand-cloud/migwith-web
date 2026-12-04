"use client";

import { useEffect, useState } from "react";
import { API_VPS_URL, apiFlags, auth } from "./firebase";

// =============================================================================
// 🟢 LIVE ONLINE (miglife 2026-12-04): "Online / Last seen" from miGlife's server.
// The heartbeat used to be a Firestore write every 40 s (plus a trigger run and a
// read for every friend watching). With app_settings/api.liveOnline on it goes to
//   POST api.miglife.app/live/beat           — kept in the server's memory
//   GET  api.miglife.app/live/online?rooms=[names] — SSE {at} for each name
// and Firestore's lastActiveAt is written by the server at most every 5 minutes.
// Off (or the server unreachable) → Firestore exactly as before.
// =============================================================================

export const liveOnlineOn = () => apiFlags.useVps && apiFlags.liveOnline;

/** One heartbeat to the server. false = not sent (off / failed) → write Firestore instead. */
export async function postBeat(off = false): Promise<boolean> {
  if (!liveOnlineOn()) return false;
  try {
    const token = await auth.currentUser?.getIdToken();
    if (!token) return false;
    const r = await fetch(`${API_VPS_URL}/live/beat${off ? "?off=1" : ""}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      keepalive: off,
    });
    return r.ok;
  } catch {
    return false;
  }
}

/** Online = a heartbeat within 90 s (the same rule everywhere). */
export const freshBeat = (ms: number) => ms > 0 && Date.now() - ms < 90_000;

/**
 * The last heartbeat (ms) of each name (lowercase keys) from the server, while
 * liveOnline is on; {} otherwise. Use Math.max(this, Firestore's lastActiveAt).
 * Re-renders every 30 s so "Online" turns into "Offline" by itself.
 */
export function useLiveOnline(names: string[]): Record<string, number> {
  const key = Array.from(new Set(names.map((n) => n.trim().toLowerCase()).filter(Boolean))).sort().join("|");
  const [at, setAt] = useState<Record<string, number>>({});
  const [, setTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTick((x) => x + 1), 30_000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (!key || !liveOnlineOn()) return;
    const list = key.split("|").slice(0, 600);
    let stopped = false;
    let ctrl: AbortController | null = null;
    (async () => {
      let failures = 0;
      while (!stopped && failures < 3) {
        let got = false;
        try {
          const token = await auth.currentUser?.getIdToken();
          if (!token) return;
          ctrl = new AbortController();
          const r = await fetch(`${API_VPS_URL}/live/online?rooms=${encodeURIComponent(JSON.stringify(list))}`, {
            headers: { Authorization: `Bearer ${token}`, Accept: "text/event-stream" },
            signal: ctrl.signal,
            cache: "no-store",
          });
          if (!r.ok || !r.body) throw new Error(`HTTP ${r.status}`);
          const reader = r.body.getReader();
          const dec = new TextDecoder();
          let buf = "";
          for (;;) {
            const { value, done } = await reader.read();
            if (done) break;
            buf += dec.decode(value, { stream: true }).replace(/\r/g, "");
            let i: number;
            while ((i = buf.indexOf("\n\n")) >= 0) {
              const block = buf.slice(0, i);
              buf = buf.slice(i + 2);
              let ev = "";
              let data = "";
              for (const line of block.split("\n")) {
                if (line.startsWith("event:")) ev = line.slice(6).trim();
                else if (line.startsWith("data:")) data += line.slice(5).trim();
              }
              if (!data) continue;
              got = true;
              try {
                const o = JSON.parse(data) as { room?: string; docs?: { d?: { at?: number } }[]; d?: { at?: number } };
                const room = String(o.room || "");
                if (!room) continue;
                const v = ev === "snap" ? Number(o.docs?.[0]?.d?.at || 0) : ev === "up" ? Number(o.d?.at || 0) : ev === "rm" ? 0 : -1;
                if (v >= 0) setAt((m) => ({ ...m, [room]: v }));
              } catch {
                /* a bad line — skip it */
              }
            }
          }
        } catch {
          /* reconnect below */
        }
        if (stopped) return;
        failures = got ? 0 : failures + 1;
        await new Promise((res) => setTimeout(res, 1000 + 2000 * failures));
      }
    })();
    return () => {
      stopped = true;
      ctrl?.abort();
    };
  }, [key]);
  return at;
}

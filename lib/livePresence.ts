"use client";

import { collection, onSnapshot, Timestamp } from "firebase/firestore";
import { API_VPS_URL, apiFlags, auth, db } from "./firebase";

// =============================================================================
// 📡 LIVE PRESENCE (2026-12-01, leaving Firebase billing — step 2a)
// "Who is in this room" used to be a Firestore listener in every browser: each
// heartbeat in a 50-person room was read 50 times. Now miGlife's own server
// (api.miglife.app/live/presence) keeps ONE listener per room and streams the
// changes. Same data and shape as Firestore's docs, so the room page is unchanged.
// On when app_settings/api has useVps AND livePresence; if the server can't be
// reached (3 tries) this browser goes back to Firestore until it reloads.
// =============================================================================

export type PresenceDoc = {
  id: string;
  get(field: string, options?: unknown): unknown;
  metadata: { hasPendingWrites: boolean };
};

let liveBroken = false;

function decode(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(decode);
  if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    const keys = Object.keys(o);
    if (keys.length === 1 && keys[0] === "__ts") return Timestamp.fromMillis(Number(o.__ts) || 0);
    const out: Record<string, unknown> = {};
    for (const k of keys) out[k] = decode(o[k]);
    return out;
  }
  return v;
}

function liveDoc(id: string, d: Record<string, unknown>): PresenceDoc {
  return { id, get: (field: string) => d[field], metadata: { hasPendingWrites: false } };
}

/** Listen to one room's presence (live server when on, else Firestore). Returns the stop function. */
export function listenPresence(room: string, cb: (docs: PresenceDoc[]) => void): () => void {
  const firestore = () => onSnapshot(collection(db, "room_presence", room, "users"), (s) => cb(s.docs), (e) => console.error("presence listener failed", e));
  if (!apiFlags.livePresence || liveBroken) return firestore();

  let stopped = false;
  let fs: (() => void) | null = null;
  let ctrl: AbortController | null = null;
  let failures = 0;
  const docs = new Map<string, Record<string, unknown>>();
  const emit = () => cb([...docs].map(([id, d]) => liveDoc(id, d)));
  const fallBack = () => {
    if (stopped || fs) return;
    ctrl?.abort();
    fs = firestore();
  };
  const handle = (ev: string, o: Record<string, unknown>) => {
    if (o.room !== room) return;
    if (ev === "snap") {
      docs.clear();
      for (const x of (o.docs as { id: string; d: Record<string, unknown> }[]) || []) docs.set(String(x.id), decode(x.d) as Record<string, unknown>);
      emit();
    } else if (ev === "up") {
      docs.set(String(o.id), decode(o.d) as Record<string, unknown>);
      emit();
    } else if (ev === "rm") {
      docs.delete(String(o.id));
      emit();
    } else if (ev === "err") {
      fallBack();
    }
  };

  (async () => {
    while (!stopped && !fs) {
      let got = false;
      try {
        const token = await auth.currentUser?.getIdToken();
        if (!token) throw new Error("not logged in");
        ctrl = new AbortController();
        const r = await fetch(`${API_VPS_URL}/live/presence?rooms=${encodeURIComponent(JSON.stringify([room]))}`, {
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
              handle(ev, JSON.parse(data));
            } catch {
              /* a bad line — skip it */
            }
          }
        }
      } catch {
        /* reconnect below */
      }
      if (stopped || fs) return;
      failures = got ? 0 : failures + 1;
      if (failures >= 3) {
        liveBroken = true;
        fallBack();
        return;
      }
      await new Promise((res) => setTimeout(res, 1000 + 2000 * failures));
    }
  })();

  return () => {
    stopped = true;
    ctrl?.abort();
    fs?.();
  };
}

"use client";

import { collection, limitToLast, onSnapshot, orderBy, query, Timestamp, where } from "firebase/firestore";
import { API_VPS_URL, apiFlags, auth, db } from "./firebase";

// =============================================================================
// 💬 + LIVE CHAT (step 2b): a room's chat (newest 200 lines) comes the same way
// from api.miglife.app/live/chat when app_settings/api.liveChat is on. Sending a
// line still writes to Firestore; my OWN lines are also watched in Firestore (a
// tiny listener), so a line I send shows at once, before the server has it.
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

function liveDoc(id: string, d: Record<string, unknown>): LiveDoc {
  return { id, get: (field: string) => d[field], metadata: { hasPendingWrites: false } };
}

/** Listen to one room's presence (live server when on, else Firestore). Returns the stop function. */
export function listenPresence(room: string, cb: (docs: PresenceDoc[]) => void): () => void {
  const firestore = () => onSnapshot(collection(db, "room_presence", room, "users"), (s) => cb(s.docs), (e) => console.error("presence listener failed", e));
  if (!apiFlags.livePresence || liveBroken) return firestore();
  return listenLive("presence", room, cb, firestore);
}

export type LiveDoc = PresenceDoc;
const CHAT_LIMIT = 200;
const LB_ROOM = "🎰 Luxury Bet";

/**
 * 🗄️ (2026-12-17) Luxury Bet on the VPS database: one feed document — the game
 * ("room_game:🎰 Luxury Bet") or my bets ("lb_my:<uid>", doc "my") — from the live server
 * ONLY. Never Firestore: if the server can't be reached it keeps trying.
 */
export function listenLbFeed(name: string, cb: (doc: LiveDoc | null) => void, onConn?: (up: boolean) => void): () => void {
  return listenLive("feed", name, (docs) => cb(docs[0] || null), () => () => {}, true, onConn);
}

function createdMs(d: LiveDoc): number {
  const v = d.get("createdAt", { serverTimestamps: "estimate" }) as { toMillis?: () => number } | null;
  return v && typeof v.toMillis === "function" ? v.toMillis() : 0;
}

/**
 * A room's chat, oldest first (live server when on, else Firestore's newest [max]).
 * [onError] gets Firestore errors (e.g. permission-denied a moment before my spot is written).
 */
export function listenRoomChat(room: string, max: number, cb: (docs: LiveDoc[]) => void, onError: (e: unknown) => void): () => void {
  const msgs = collection(db, "room_messages", room, "messages");
  const firestore = () => onSnapshot(query(msgs, orderBy("createdAt", "asc"), limitToLast(max)), (s) => cb(s.docs), onError);
  const uid = auth.currentUser?.uid;
  // 🗄️ Luxury Bet on the VPS database: its bot lines are only on the live server
  const keep = room === LB_ROOM && apiFlags.lbOnVps;
  if (((!apiFlags.liveChat || liveBroken) && !keep) || !uid) return firestore();

  let live: LiveDoc[] | null = null;
  let own: LiveDoc[] = [];
  let stopped = false;
  const emit = () => {
    if (stopped) return;
    if (!live) {
      const pending = own.filter((d) => d.metadata.hasPendingWrites);
      if (pending.length) cb(pending);
      return;
    }
    const byId = new Map<string, LiveDoc>();
    live.forEach((d) => byId.set(d.id, d));
    const full = live.length >= CHAT_LIMIT;
    const oldest = live.reduce((m, d) => Math.min(m, createdMs(d) || Infinity), Infinity);
    for (const d of own) {
      const inWindow = !full || byId.has(d.id) || d.metadata.hasPendingWrites || createdMs(d) >= oldest;
      // my copy wins while it is still being sent (so it shows at once)
      if (inWindow && (d.metadata.hasPendingWrites || !byId.has(d.id))) byId.set(d.id, d);
    }
    // pending lines have no server time yet: they go last, like Firestore's estimate
    const all = [...byId.values()].sort((a, b) => (createdMs(a) || Date.now()) - (createdMs(b) || Date.now()));
    cb(all.slice(-max));
  };
  // my own lines, straight from Firestore (a few reads: only lines I sent)
  let offOwn: (() => void) | null = onSnapshot(
    query(msgs, where("senderUid", "==", uid)),
    (s) => {
      own = s.docs;
      emit();
    },
    onError
  );
  const offLive = listenLive(
    "chat",
    room,
    (docs) => {
      live = docs;
      emit();
    },
    () => {
      // the server failed for this room → plain Firestore from now on
      stopped = true;
      offOwn?.();
      offOwn = null;
      return firestore();
    },
    keep
  );
  return () => {
    stopped = true;
    offOwn?.();
    offOwn = null;
    offLive();
  };
}

/** The newest line of a room (for the tab light): rides the chat feed when it's live. */
export function listenRoomNewest(room: string, cb: (newest: LiveDoc | null) => void, onError: (e: unknown) => void, firestore: () => () => void): () => void {
  if (!apiFlags.liveChat || liveBroken) return firestore();
  return listenLive(
    "chat",
    room,
    (docs) => cb(docs.reduce<LiveDoc | null>((best, d) => (!best || createdMs(d) > createdMs(best) ? d : best), null)),
    firestore
  );
}

/**
 * One live feed (one SSE stream) for one room; [fallback] starts the Firestore listener instead.
 * [keep]: never fall back — keep reconnecting (Luxury Bet on the VPS database).
 */
function listenLive(
  kind: "presence" | "chat" | "feed",
  room: string,
  cb: (docs: LiveDoc[]) => void,
  fallback: () => () => void,
  keep = false,
  onConn?: (up: boolean) => void // 🔄 true on each fresh copy, false when the stream is lost
): () => void {
  const firestore = fallback;

  let stopped = false;
  let fs: (() => void) | null = null;
  let ctrl: AbortController | null = null;
  let failures = 0;
  const docs = new Map<string, Record<string, unknown>>();
  const emit = () => cb([...docs].map(([id, d]) => liveDoc(id, d)));
  const fallBack = () => {
    if (keep) {
      ctrl?.abort(); // ask again (below), never Firestore
      return;
    }
    if (stopped || fs) return;
    ctrl?.abort();
    fs = firestore();
  };
  const handle = (ev: string, o: Record<string, unknown>) => {
    if (o.room !== room) return;
    if (ev === "snap") {
      onConn?.(true);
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
        const r = await fetch(`${API_VPS_URL}/live/${kind}?rooms=${encodeURIComponent(JSON.stringify([room]))}`, {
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
      onConn?.(false);
      failures = got ? 0 : failures + 1;
      if (failures >= 3 && !keep) {
        liveBroken = true;
        fallBack();
        return;
      }
      await new Promise((res) => setTimeout(res, Math.min(15000, 1000 + 2000 * failures)));
    }
  })();

  return () => {
    stopped = true;
    ctrl?.abort();
    fs?.();
  };
}

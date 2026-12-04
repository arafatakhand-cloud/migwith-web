"use client";

import { useEffect } from "react";
import { deleteField, doc, onSnapshot, serverTimestamp, updateDoc } from "firebase/firestore";
import { db } from "./firebase";
import { canBeInvisible } from "./invisible";
import { leaveRoomInBackground, readOpenRooms } from "./openRooms";
import { liveOnlineOn, postBeat } from "./liveOnline";

// 🟢 One heartbeat (pages and rooms both call it; at most one per 30 s): to miGlife's
// server while liveOnline is on (Firestore then gets it at most every 5 min), else —
// or when the server can't be reached — to Firestore as before.
let lastBeatAt = 0;
export function beatOnline(uid: string) {
  const now = Date.now();
  if (now - lastBeatAt < 30_000) return;
  lastBeatAt = now;
  postBeat().then((ok) => {
    if (!ok) updateDoc(doc(db, "users", uid), { lastActiveAt: serverTimestamp() }).catch(() => {});
  });
}

// Online heartbeat, like the app: users/{uid}.lastActiveAt is refreshed every
// 30 s while this tab is open and visible, so friends and profiles show
// "Online" (fresh within 90 s) on every page, not only inside a room.
// Nothing is written for an invisible account (users/{uid}.isInvisible).
export function useOnlineHeartbeat(uid: string | undefined) {
  useEffect(() => {
    if (!uid) return;
    const ref = doc(db, "users", uid);
    let invisible = true; // until the profile says otherwise
    let timer: ReturnType<typeof setInterval> | null = null;
    const beat = () => {
      if (invisible || document.visibilityState !== "visible") return;
      beatOnline(uid);
    };
    const off = onSnapshot(
      ref,
      (snap) => {
        const was = invisible;
        if (snap.get("isInvisible") !== true) {
          invisible = false;
          if (was) beat();
          return;
        }
        // 🫥 Only the Founder, official Admins and Staff are really invisible.
        canBeInvisible(uid, snap.get("username"), snap.get("role")).then((can) => {
          invisible = can;
          if (was && !invisible) beat();
        });
      },
      () => {}
    );
    timer = setInterval(beat, 40_000); // 💰 40 s (online = within 90 s)
    const onVisible = () => {
      if (document.visibilityState === "visible") beat();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      off();
      if (timer) clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [uid]);
}

/**
 * Online = a fresh heartbeat (lastActiveAt within 90 s), like the app's friend list.
 * [relaxed]: for a one-time list with no live heartbeats — with liveOnline on, Firestore's
 * lastActiveAt only moves every 5 minutes, so 6 minutes counts there.
 */
export function isOnlineNow(data: { lastActiveAt?: unknown } | undefined, relaxed = false): boolean {
  const v = data?.lastActiveAt as { toMillis?: () => number } | number | undefined;
  const ms = typeof v === "number" ? v : typeof v?.toMillis === "function" ? v.toMillis() : 0;
  return ms > 0 && Date.now() - ms < (relaxed && liveOnlineOn() ? 6 * 60_000 : 90_000);
}

/** Logout: offline at once for friends (like the app). Never touches the app's fcmToken. */
export async function markOfflineForLogout(uid: string | undefined) {
  if (!uid) return;
  // 🚪 Logging out leaves every open room (a parked ID too), like the app.
  for (const name of readOpenRooms(uid)) {
    await leaveRoomInBackground(uid, name).catch(() => {});
  }
  await postBeat(true); // 🟢 offline at once in the server's memory too
  lastBeatAt = 0;
  await updateDoc(doc(db, "users", uid), { lastActiveAt: deleteField(), presenceStatus: "OFFLINE" }).catch(() => {});
}

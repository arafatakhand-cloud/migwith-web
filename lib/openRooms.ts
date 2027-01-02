"use client";

import { useEffect, useState } from "react";
import {
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  serverTimestamp,
  setDoc,
  updateDoc,
  type DocumentReference,
} from "./cloud";
import { httpsCallable } from "./functions";
import { db, functions } from "./firebase";
import { LUXURY_BOT_REMOVED_ROOM, leaveDocId, presenceLine, presenceBadgesForDoc } from "./rooms";
import { dropRoomSession } from "./roomSession";
import { serverNow } from "./serverTime";

// Rooms you are in, shown as tabs in the top bar like the app. Moving between
// tabs keeps you in the room (no "has left"); only closing a tab (✕) or
// logging out leaves it. Kept per account in this browser.

const MAX_OPEN = 8;
const EVENT = "migwith-open-rooms";
const key = (uid: string) => `migwith.openRooms.${uid}`;

export function readOpenRooms(uid: string): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(key(uid)) || "[]");
    // 👻 Luxury Bot Official was removed: an old saved tab is dropped.
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x !== LUXURY_BOT_REMOVED_ROOM) : [];
  } catch {
    return [];
  }
}

function write(uid: string, list: string[]) {
  try {
    localStorage.setItem(key(uid), JSON.stringify(list));
  } catch {
    // storage blocked
  }
  window.dispatchEvent(new Event(EVENT));
}

export function addOpenRoom(uid: string, name: string) {
  const cur = readOpenRooms(uid);
  if (cur.includes(name)) return;
  write(uid, [...cur, name].slice(-MAX_OPEN));
}

// ⏰ Auto left (the web was minimised for too long): the tab stays, but I'm no
// longer in that room — typing there only says so; close the tab (✕) and open
// the room again to come back in.
const AUTO_LEFT_EVENT = "migwith-auto-left";
const autoLeftKey = (uid: string, name: string) => `migwith.autoLeft.${uid}.${name}`;

export function isAutoLeft(uid: string, name: string): boolean {
  try {
    return localStorage.getItem(autoLeftKey(uid, name)) === "1";
  } catch {
    return false;
  }
}

/** Rejoin after an auto left: the flag goes, so the room joins again like a fresh open. */
export function clearAutoLeft(uid: string, name: string) {
  setAutoLeftFlag(uid, name, false);
}

function setAutoLeftFlag(uid: string, name: string, on: boolean) {
  try {
    if (on) localStorage.setItem(autoLeftKey(uid, name), "1");
    else localStorage.removeItem(autoLeftKey(uid, name));
  } catch {
    // storage blocked
  }
  window.dispatchEvent(new Event(AUTO_LEFT_EVENT));
}

/** Calls back when a room of this browser was auto left. */
export function onAutoLeft(cb: () => void): () => void {
  window.addEventListener(AUTO_LEFT_EVENT, cb);
  return () => window.removeEventListener(AUTO_LEFT_EVENT, cb);
}

const backgroundLeaves = new Map<string, Promise<boolean>>();

/** An auto leave of this room still on its way (spot removal + "has left"):
 *  resolves once it is done (at most 15 s). */
export async function waitBackgroundLeave(uid: string, name: string): Promise<void> {
  const p = backgroundLeaves.get(`${uid}|${name}`);
  if (!p) return;
  await Promise.race([p, new Promise((r) => setTimeout(r, 15_000))]);
}

/** Back after a long time away: out of every open room ("has left"), tabs kept. */
export async function autoLeaveOpenRooms(uid: string) {
  const rooms = readOpenRooms(uid).filter((r) => !isAutoLeft(uid, r));
  // Flag first, so an open room page stops its heartbeat before its spot goes.
  rooms.forEach((r) => setAutoLeftFlag(uid, r, true));
  const left = await Promise.all(
    rooms.map((r) => {
      const p = leaveRoomInBackground(uid, r).catch(() => false);
      // 🔁 Rejoin waits for this: clicked before the old spot was gone, the
      // room saw me "still inside" (no "has entered"), then this leave
      // finished and posted "has left".
      backgroundLeaves.set(`${uid}|${r}`, p);
      p.finally(() => {
        if (backgroundLeaves.get(`${uid}|${r}`) === p) backgroundLeaves.delete(`${uid}|${r}`);
      });
      return p;
    })
  );
  // BUG FIX ("You are not in this room" while still listed in the room): a
  // /parked spot (or a failed check / delete) keeps me IN — so the tab must not
  // say I'm out.
  rooms.forEach((r, i) => {
    if (!left[i]) setAutoLeftFlag(uid, r, false);
  });
}

/** Opening an auto-left room from a room list is coming back in: a fresh
 *  entry ("has entered") instead of the old tab. Call from a list page. */
export function useComeBackInFromLists(uid: string | undefined) {
  useEffect(() => {
    if (!uid) return;
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('a[href^="/room/"]');
      // the list itself, not the room tabs in the top bar (those keep the old tab)
      if (!a || !a.closest("[data-swipe-body]")) return;
      let name = "";
      try {
        name = decodeURIComponent((a.getAttribute("href") || "").slice("/room/".length).split(/[?#]/)[0]);
      } catch {
        return;
      }
      if (name && isAutoLeft(uid, name)) removeOpenRoom(uid, name);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [uid]);
}

export function removeOpenRoom(uid: string, name: string) {
  setAutoLeftFlag(uid, name, false);
  dropRoomSession(uid, name);
  write(
    uid,
    readOpenRooms(uid).filter((r) => r !== name)
  );
}

export function isRoomOpen(uid: string, name: string): boolean {
  return readOpenRooms(uid).includes(name);
}

export function useOpenRooms(uid: string | undefined): string[] {
  const [rooms, setRooms] = useState<string[]>([]);
  useEffect(() => {
    if (!uid) return setRooms([]);
    const load = () => setRooms(readOpenRooms(uid));
    load();
    window.addEventListener(EVENT, load);
    window.addEventListener("storage", load);
    return () => {
      window.removeEventListener(EVENT, load);
      window.removeEventListener("storage", load);
    };
  }, [uid]);
  return rooms;
}

// Keeps lastSeen fresh for the open rooms you are not looking at. update (not
// set) so a presence doc removed by a kick is never brought back.
export function touchOpenRooms(uid: string, except: string | null) {
  for (const name of readOpenRooms(uid)) {
    if (name === except) continue;
    updateDoc(doc(db, "room_presence", name, "users", uid), { lastSeen: serverTimestamp() }).catch(() => {});
  }
}

/**
 * Removes my presence doc unless it is /parked (like the app): a parked spot
 * stays in "Currently in this room". True only when the delete really went
 * through — "has left" is posted only then, never for a spot that stays.
 */
export async function deletePresenceUnlessParked(ref: DocumentReference): Promise<boolean> {
  try {
    const snap = await getDocFromServer(ref);
    if (!snap.exists()) return false; // already gone (kicked, swept): no line
    if (Number(snap.get("parkedUntil") || 0) > serverNow()) return false;
  } catch {
    return false; // can't tell → don't risk wiping a park; it goes stale on its own
  }
  try {
    await deleteDoc(ref);
    return true;
  } catch {
    return false; // refused by the rules (a parked spot) or offline
  }
}

/** Sent when my spot in a room is really gone (detail = the room's id). */
export const ROOM_LEFT_EVENT = "migwith:room-left";

// 🚪 Leave beats a park: leaving ends my /park first (the hours left come back as
// coins, like /unpark), then my spot goes. Used by every leave: the Leave button,
// leaving in the background, and logging out.
export async function leaveRoomNow(ref: DocumentReference): Promise<boolean> {
  const roomId = ref.parent.parent?.id || "";
  if (roomId) {
    await httpsCallable<{ roomId: string }, unknown>(functions, "unparkRoomPresence")({ roomId }).catch(() => {});
  }
  const gone = await deletePresenceUnlessParked(ref);
  // the Rooms page is often open before this is done: it counts this room again
  if (gone && roomId) window.dispatchEvent(new CustomEvent<string>(ROOM_LEFT_EVENT, { detail: roomId }));
  return gone;
}

// Leave a room you are not currently looking at: remove the presence doc and
// post "has left" (skipped when invisible / Presence Status INVISIBLE).
/** Leaves quietly in the background. true = out of the room now (or never in);
 *  false = still in it (a /parked spot, or the check / delete failed). */
export async function leaveRoomInBackground(uid: string, name: string): Promise<boolean> {
  const presenceRef = doc(db, "room_presence", name, "users", uid);
  const presence = await getDoc(presenceRef).catch(() => null);
  if (presence === null) return false; // couldn't check: stay in
  if (!presence.exists()) return true; // never entered (invisible) or already gone
  const me = await getDoc(doc(db, "users", uid)).catch(() => null);
  const username = String(presence.get("username") || me?.get("username") || "");
  // 🐞 the higher of the visit's level and the profile's ("[1] has left" bug)
  const level = Math.max(Number(presence.get("level") || 0), Number(me?.get("level") || 0), 1);
  // "has left" only for someone really shown in the room: their presence doc
  // exists (checked above) and is not INVISIBLE — the room decided who may hide.
  const quiet = String(presence.get("presenceStatus") || "").toUpperCase() === "INVISIBLE";
  const visitId = String(presence.get("visitId") || "") || null;
  // "has left" only once the delete really went through (a /parked spot stays).
  if (!(await leaveRoomNow(presenceRef))) return false;
  if (quiet || !username) return true;
  await setDoc(doc(db, "room_messages", name, "messages", leaveDocId(uid, visitId)), {
    text: presenceLine(name, username, level, false, presenceBadgesForDoc(me?.data())),
    sender: username,
    senderUid: uid,
    type: "room_leave",
    createdAt: serverTimestamp(),
  }).catch(() => {});
  return true;
}

/** Signed out: forget this ID's room tabs and where each room's chat began
 *  (in this browser only). */
export function forgetOpenRooms(uid: string) {
  readOpenRooms(uid).forEach((r) => {
    dropRoomSession(uid, r);
    setAutoLeftFlag(uid, r, false);
  });
  write(uid, []);
  // Logged out = every visit is over: forget where each room's chat began, so
  // logging in again starts the chat fresh (nothing said while logged out).
  try {
    const prefix = `migwith.roomEntry.${uid}.`;
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k && k.startsWith(prefix)) localStorage.removeItem(k);
    }
  } catch {
    // storage blocked
  }
}

/** Logout: leave every open room and forget the tabs. */
export async function leaveAllOpenRooms(uid: string) {
  const rooms = readOpenRooms(uid);
  forgetOpenRooms(uid);
  await Promise.all(rooms.map((r) => leaveRoomInBackground(uid, r)));
}

/**
 * "X has left." for a visit that ended by INACTIVITY (no heartbeat for 3 h),
 * like the app's postStaleRoomLeaveLineOnce: posted at most once — if the
 * server or another phone already wrote this visit's line, it is left alone.
 */
export async function postStaleLeaveLineOnce(
  roomId: string,
  uid: string,
  name: string,
  level: number,
  badges: string[],
  visitId: string | null
): Promise<void> {
  const ref = doc(db, "room_messages", roomId, "messages", leaveDocId(uid, visitId));
  try {
    if ((await getDocFromServer(ref)).exists()) return;
  } catch {
    // can't tell — try to write it; the rules / same id keep it single
  }
  // 🐞 a level of 1 may just be "not known" — the person's profile has the real one
  if (!(level > 1)) {
    const u = await getDoc(doc(db, "users", uid)).catch(() => null);
    level = Math.max(level || 1, Number(u?.get("level") || 0));
  }
  await setDoc(ref, {
    text: presenceLine(roomId, name, level, false, badges),
    sender: name,
    senderUid: uid,
    type: "room_leave",
    createdAt: serverTimestamp(),
  }).catch(() => {});
}

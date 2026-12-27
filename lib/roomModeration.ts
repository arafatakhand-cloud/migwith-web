"use client";

import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type DocumentData,
} from "./cloud";
import { httpsCallable } from "firebase/functions";
import { db, functions } from "./firebase";
import { isMainFounderName } from "./founder";

// Room roles and moderation, same rules and Firestore writes as the app's
// RoomPage.kt. The Firestore rules check every write again on the server.

export type RoomInfo = {
  exists: boolean;
  category: string;
  privacy: string;
  ownerUid: string;
  ownerName: string;
  description: string;
  lockLevel: number;
  allowMedia: boolean;
  allowVideo: boolean;
  publicKick: boolean;
  maxUsers: number;
  capacityEnforced: boolean;
  moderators: string[];
  superMods: string[];
};

export const EMPTY_ROOM: RoomInfo = {
  exists: false,
  category: "",
  privacy: "Public",
  ownerUid: "",
  ownerName: "",
  description: "",
  lockLevel: 0,
  allowMedia: true,
  allowVideo: true,
  publicKick: false,
  maxUsers: 50,
  capacityEnforced: false,
  moderators: [],
  superMods: [],
};

export function roomInfoFrom(d: DocumentData | undefined): RoomInfo {
  if (!d) return EMPTY_ROOM;
  const names = (v: unknown) =>
    Array.isArray(v) ? v.map((x) => String(x ?? "").trim().toLowerCase()).filter(Boolean) : [];
  return {
    exists: true,
    category: String(d.category || ""),
    privacy: String(d.privacy || "Public"),
    ownerUid: String(d.ownerUid || ""),
    ownerName: String(d.ownerName || ""),
    description: String(d.description || ""),
    lockLevel: Number(d.lockLevel || 0),
    allowMedia: d.allowMedia !== false,
    allowVideo: d.allowVideo !== false,
    publicKick: d.publicKick === true,
    maxUsers: Number(d.maxUsers || 50),
    capacityEnforced: typeof d.capacityEnforced === "boolean" ? d.capacityEnforced : d.capacityByLevel === true,
    moderators: names(d.moderators),
    superMods: names(d.superMods),
  };
}

const STAFF_ROLES = new Set(["admin", "administrator", "superadmin", "staff", "owner", "ceo"]);

export function normRole(raw: unknown): string {
  return String(raw ?? "").trim().toLowerCase().replace(/[- ]/g, "_");
}

export type RoomPerms = ReturnType<typeof roomPerms>;

export function roomPerms(
  room: RoomInfo,
  uid: string,
  username: string,
  role: string,
  hiddenFounder = false,
  // 🔐 Member Powers (public rooms) and the "Room Announcement" founder tool
  extra: { mp?: (k: "silence" | "lock" | "kick" | "mute" | "announce") => boolean; announceTool?: boolean } = {}
) {
  const me = username.trim().toLowerCase();
  const isOwnerUser = isMainFounderName(me);
  // A hidden founder (miglife secret → Founders) is room admin and staff everywhere.
  const isHiddenFounder = hiddenFounder && !isOwnerUser;
  const isAppStaffHere = isOwnerUser || isHiddenFounder || ["admin", "staff", "superadmin"].includes(role);
  const isRoomAdmin = isOwnerUser || isHiddenFounder || ["admin", "superadmin"].includes(role);
  const isRoomMod = isHiddenFounder || ["staff", "admin", "superadmin"].includes(role);
  // A room made by migwith is Public; one made by anybody else is Private.
  const isUserRoom = room.exists && room.category === "user" && room.privacy !== "Public";
  const isThisRoomOwner = !!uid && !!room.ownerUid && room.ownerUid === uid;
  const isSuperMod = isUserRoom && room.superMods.includes(me);
  const isPrivateMod = isUserRoom && room.moderators.includes(me);
  const canManagePrivate = isUserRoom && (isThisRoomOwner || isSuperMod || isAppStaffHere);
  const canAssignSuperMod = isUserRoom && (isThisRoomOwner || isRoomAdmin);
  const canModeratePrivate = isUserRoom && (canManagePrivate || isPrivateMod);
  // 🛡 A public room's own mod (miglife picked them with /mod): kick, bump,
  // mute, silence and lock in THIS room only — no ban.
  const isPublicMod = room.exists && !isUserRoom && room.moderators.includes(me) && !isAppStaffHere;
  // 🔐 what miglife switched on for a NEX / Country Rep / Honor / Mentor / Merchant here
  const mp = (k: "silence" | "lock" | "kick" | "mute" | "announce") => !isUserRoom && !isAppStaffHere && !!extra.mp?.(k);
  const canRoomWide = isRoomAdmin || isRoomMod || canModeratePrivate || isPublicMod;
  return {
    isOwnerUser,
    isHiddenFounder,
    isAppStaffHere,
    isRoomAdmin,
    isRoomMod,
    isUserRoom,
    isThisRoomOwner,
    canManagePrivate,
    canAssignSuperMod,
    canModeratePrivate,
    isPrivateSuperMod: isSuperMod,
    isPrivateMod,
    isPublicMod,
    // 📢 /broadcast: app admin / staff, and in a private room its Owner and
    // Super Mods (not plain Mods) — like the app.
    canBroadcast: isAppStaffHere || (isUserRoom && (isThisRoomOwner || isSuperMod)),
    canKick: isUserRoom ? canModeratePrivate : isAppStaffHere || isPublicMod || mp("kick"),
    // 🗳️ Public Kick (room info): everyone else starts / joins a vote instead
    canVoteKick: !isUserRoom && room.publicKick && !isAppStaffHere && !isPublicMod && !mp("kick"),
    canBan: isUserRoom ? canModeratePrivate : isRoomAdmin || isRoomMod,
    canUnban: isUserRoom ? canModeratePrivate : isRoomAdmin,
    // Private rooms: the owner, Super Mods and Mods may mute there too.
    canMute: isRoomAdmin || isRoomMod || canModeratePrivate || isPublicMod || mp("mute"),
    canRoomWide,
    canSilence: canRoomWide || mp("silence"),
    canLock: canRoomWide || mp("lock"),
    // 📌 2026-12-19 (miglife: "only who is ticked"): miglife, whoever has "Room Announcement",
    // a 📌 Member Power, or a private room's own Owner / Super Mods / Mods
    canAnnounce: isOwnerUser || !!extra.announceTool || mp("announce") || (isUserRoom && canModeratePrivate && !isAppStaffHere),
    canSetLevel: isUserRoom ? canManagePrivate : isRoomAdmin || isRoomMod,
    canShareMedia: room.allowMedia || isAppStaffHere || canModeratePrivate,
    /** Not held back by the room lock or entry level. */
    bypassesEntry: isRoomAdmin || isRoomMod || canModeratePrivate || isPublicMod,
  };
}

export type ModContext = {
  roomName: string;
  username: string;
  /** The name written into moderation lines: "Admin" for a hidden founder. */
  modName: string;
  room: RoomInfo;
  perms: RoomPerms;
  /** My level, shown next to my name in moderation lines ("life[51]"). */
  modLevel?: number;
  /** People in the room right now. */
  people: { uid: string; username: string; level?: number }[];
  note: (text: string) => void;
  /** A line everyone sees (type "chat" by default). */
  post: (text: string, type?: string) => void;
  /** A red / green moderation line everyone sees. */
  postModeration: (text: string, color: "red" | "green") => void;
  /** Empties this device's view of the room (after /cc). */
  clearForMe?: () => void;
  /** 🗳️ start / join a Public Kick vote */
  voteKick?: (name: string) => void;
};

const clearRoomChatCall = httpsCallable(functions, "clearRoomChat");
const setPublicRoomModCall = httpsCallable(functions, "setPublicRoomMod");

// 🛡 /mod and /dmod in a PUBLIC room (miglife only): a mod of THIS room only.
// App-wide staff is given from Secret, not from here.
export async function setPublicRoomMod(ctx: ModContext, name: string, on: boolean) {
  if (key(name) === key(ctx.username)) return ctx.note(`${ctx.roomName}: You cannot change your own role.`);
  try {
    const res: any = await setPublicRoomModCall({ roomId: ctx.roomName, username: name.trim().replace(/^@/, ""), on });
    const who = String(res?.data?.username || name.trim());
    if (on) ctx.postModeration(`${who} is now a moderator of ${ctx.roomName} Chat room.`, "green");
    else ctx.postModeration(`${who} is no longer a moderator of ${ctx.roomName} chat room.`, "red");
  } catch (e: any) {
    ctx.note(`${ctx.roomName}: Moderator update failed. ${e?.message || "Permission denied."}`);
  }
}

// /cc — deleting room messages is server-only.
async function clearRoomChat(ctx: ModContext) {
  try {
    await clearRoomChatCall({ roomId: ctx.roomName });
    ctx.clearForMe?.();
  } catch (e: any) {
    ctx.note(`${ctx.roomName}: Could not clear the chat. ${e?.message || "Please try again."}`);
  }
}

const key = (s: string) => s.trim().toLowerCase();

function targetDoc(roomName: string, name: string) {
  return doc(db, "room_moderation", roomName, "users", key(name));
}

async function removePresence(roomName: string, name: string) {
  const snap = await getDocs(
    query(collection(db, "room_presence", roomName, "users"), where("username", "==", name.trim()))
  );
  await Promise.all(snap.docs.map((d) => deleteDoc(d.ref)));
}

// The person, from the room when they are here, else from users/.
async function lookup(ctx: ModContext, name: string): Promise<{ uid: string; username: string; level?: number } | null> {
  const clean = name.trim().replace(/^@/, "");
  const here = ctx.people.find((p) => key(p.username) === key(clean));
  if (here) return here;
  const users = collection(db, "profiles");
  for (const q of [
    query(users, where("usernameLower", "==", key(clean)), limit(1)),
    query(users, where("username", "==", clean), limit(1)),
  ]) {
    const snap = await getDocs(q);
    const d = snap.docs[0];
    if (d) return { uid: d.id, username: String(d.get("username") || clean).trim(), level: Number(d.get("level") || 1) };
  }
  return null;
}

async function appRoleOf(name: string): Promise<string> {
  const users = collection(db, "profiles");
  for (const q of [
    query(users, where("usernameLower", "==", key(name)), limit(1)),
    query(users, where("username", "==", name.trim()), limit(1)),
  ]) {
    const d = (await getDocs(q)).docs[0];
    if (d) return normRole(d.get("role"));
  }
  return "";
}

// Who can NOT be kicked or banned by me: myself, the owner, the app's own
// admins/staff; Super Mods only by the owner; Mods only by owner / Super Mod.
async function isProtected(ctx: ModContext, name: string): Promise<boolean> {
  const k = key(name);
  const { perms, room } = ctx;
  const appRole = await appRoleOf(name).catch(() => "");
  if (k === key(ctx.username)) return true;
  if (!perms.isUserRoom) {
    return (
      isMainFounderName(k) ||
      k === key(room.ownerName) ||
      (!perms.isAppStaffHere && STAFF_ROLES.has(appRole)) ||
      // a public room's mod never acts on another mod of the room
      (perms.isPublicMod && room.moderators.includes(k))
    );
  }
  // 🛡 A private room's Owner, Super Mods and Mods can't be kicked / banned by the app's
  // admin or staff: only the room's Owner (any of them), a Super Mod (the Mods) may.
  return (
    isMainFounderName(k) ||
    k === key(room.ownerName) ||
    STAFF_ROLES.has(appRole) ||
    (room.superMods.includes(k) && !perms.isThisRoomOwner) ||
    (room.moderators.includes(k) && !(perms.isThisRoomOwner || perms.isPrivateSuperMod))
  );
}

// 🛡 mig33-style moderation lines (miglife): "mental[23] has been banned by life[51]",
// shown as "RoomName : …" (room name in the room's orange, bold). "administrator" has no level.
const tag = (name: string, level?: number) => (level && level > 0 ? `${name}[${level}]` : name);
const byMod = (ctx: ModContext, official = false) =>
  official || ctx.modName === "administrator" ? "administrator" : tag(ctx.modName, ctx.modLevel);

const fail = (ctx: ModContext, what: string) => (e: any) =>
  ctx.note(`${ctx.roomName}: ${what} failed. ${e?.message || "Permission denied."}`);

export async function kickUser(ctx: ModContext, name: string) {
  if (!ctx.perms.canKick) return ctx.note(`${ctx.roomName}: You cannot kick in this room.`);
  if (await isProtected(ctx, name)) return ctx.note(`${ctx.roomName}: You cannot kick ${name.trim()}.`);
  const row = ctx.people.find((p) => key(p.username) === key(name));
  if (!row) return ctx.note(`${ctx.roomName}: ${name.trim()} is not in this room.`);
  try {
    await setDoc(
      targetDoc(ctx.roomName, row.username),
      // 👢 kickedAt: they can't come back in for 30 minutes (the rules check it)
      { uid: row.uid, username: row.username, kicked: true, bumped: false, kickedAt: serverTimestamp(), updatedBy: ctx.modName, updatedAt: serverTimestamp() },
      { merge: true }
    );
    removePresence(ctx.roomName, row.username).catch(() => {});
    ctx.postModeration(`${tag(row.username, row.level)} has been kicked by ${byMod(ctx, !ctx.perms.isUserRoom)}`, "red");
  } catch (e) {
    fail(ctx, "Kick")(e);
  }
}

// 👋 /bump: out of the room like a kick, but they may come straight back in
// (no kickedAt, so no 30-minute wait). Same people as /kick can do it.
export async function bumpUser(ctx: ModContext, name: string) {
  if (!ctx.perms.canKick) return ctx.note(`${ctx.roomName}: You cannot bump in this room.`);
  if (await isProtected(ctx, name)) return ctx.note(`${ctx.roomName}: You cannot bump ${name.trim()}.`);
  const row = ctx.people.find((p) => key(p.username) === key(name));
  if (!row) return ctx.note(`${ctx.roomName}: ${name.trim()} is not in this room.`);
  try {
    await setDoc(
      targetDoc(ctx.roomName, row.username),
      { uid: row.uid, username: row.username, kicked: true, bumped: true, updatedBy: ctx.modName, updatedAt: serverTimestamp() },
      { merge: true }
    );
    removePresence(ctx.roomName, row.username).catch(() => {});
    ctx.postModeration(`${tag(row.username, row.level)} has been bumped by ${byMod(ctx)}`, "red");
  } catch (e) {
    fail(ctx, "Bump")(e);
  }
}

export async function banUser(ctx: ModContext, name: string, ban: boolean) {
  if (ban ? !ctx.perms.canBan : !ctx.perms.canUnban)
    return ctx.note(`${ctx.roomName}: You cannot ${ban ? "ban" : "unban"} in this room.`);
  if (ban && (await isProtected(ctx, name))) return ctx.note(`${ctx.roomName}: You cannot ban ${name.trim()}.`);
  const target = await lookup(ctx, name).catch(() => null);
  if (!target) return ctx.note(`${ctx.roomName}: User not found: ${name.trim()}`);
  try {
    await setDoc(
      targetDoc(ctx.roomName, target.username),
      { uid: target.uid, username: target.username, banned: ban, updatedBy: ctx.modName, updatedAt: serverTimestamp() },
      { merge: true }
    );
    const by = byMod(ctx, !ctx.perms.isUserRoom);
    const who = tag(target.username, target.level);
    if (ban) {
      removePresence(ctx.roomName, target.username).catch(() => {});
      ctx.postModeration(`${who} has been banned by ${by}`, "red");
    } else {
      ctx.postModeration(`${who} has been unbanned by ${by}`, "green");
    }
  } catch (e) {
    fail(ctx, "Moderation")(e);
  }
}

export async function muteUser(ctx: ModContext, name: string, mute: boolean) {
  if (!ctx.perms.canMute) return ctx.note(`${ctx.roomName}: You cannot mute in this room.`);
  if (mute && (await isProtected(ctx, name))) return ctx.note(`${ctx.roomName}: You cannot mute ${name.trim()}.`);
  const target = await lookup(ctx, name).catch(() => null);
  if (!target) return ctx.note(`${ctx.roomName}: User not found: ${name.trim()}`);
  try {
    await setDoc(
      targetDoc(ctx.roomName, target.username),
      { uid: target.uid, username: target.username, muted: mute, updatedBy: ctx.modName, updatedAt: serverTimestamp() },
      { merge: true }
    );
    ctx.postModeration(`${tag(target.username, target.level)} has been ${mute ? "muted" : "unmuted"} by ${byMod(ctx)}`, mute ? "red" : "green");
  } catch (e) {
    fail(ctx, "Moderation")(e);
  }
}

async function setRoomFlag(ctx: ModContext, field: "silenced" | "locked", on: boolean) {
  if (!(field === "silenced" ? ctx.perms.canSilence : ctx.perms.canLock)) return;
  try {
    await setDoc(
      doc(db, "room_moderation", ctx.roomName),
      {
        roomId: ctx.roomName,
        [field]: on,
        ...(field === "locked" ? { lockedBy: ctx.modName } : {}),
        updatedBy: ctx.modName,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    const u = ctx.modName;
    ctx.postModeration(
      field === "silenced"
        ? on
          ? `This chat room has been silenced by ${u}. Only moderators/admins can chat in this chat room.`
          : `This chat room has been unsilenced by ${u}`
        : on
          ? `This chat room has been locked by ${u}. Only moderators/admins can enter/unlock this chat room.`
          : `This chat room has been unlocked by ${u}`,
      on ? "red" : "green"
    );
  } catch (e) {
    fail(ctx, "Room update")(e);
  }
}

export async function setEntryLevel(ctx: ModContext, level: number) {
  if (!ctx.perms.canSetLevel) return ctx.note(`${ctx.roomName}: You cannot change this room's entry level.`);
  const lvl = Math.max(0, Math.min(100, Math.trunc(level)));
  try {
    await setDoc(
      doc(db, "rooms", ctx.roomName),
      {
        lockLevel: lvl,
        updatedBy: ctx.modName,
        updatedAt: serverTimestamp(),
        ...(ctx.perms.isUserRoom ? {} : { name: ctx.roomName }),
      },
      { merge: true }
    );
    ctx.post(
      lvl > 0
        ? `🔒 ${ctx.modName} set the entry level of this room to ${lvl}.`
        : `🔓 ${ctx.modName} removed the entry level limit. Anyone can enter.`
    );
  } catch (e) {
    fail(ctx, "Entry level")(e);
  }
}

// 🛡️ 2026-12-16 (miglife): in a private room, Admin and Staff can't be made Mod or Super Mod.
export const PRIVATE_ROOM_NO_STAFF_MOD = "Admin and Staff can't be made Mod or Super Mod in a private room.";

function staffLabelOf(d: DocumentData | undefined): "Admin" | "Staff" | null {
  if (!d) return null;
  const all = [d.role, ...(Array.isArray(d.roles) ? d.roles : [])].map(normRole);
  if (all.some((r) => r === "admin" || r === "administrator" || r === "superadmin")) return "Admin";
  if (all.includes("staff")) return "Staff";
  return null;
}

/** "Admin" / "Staff" for an app Admin or Staff (by uid), else null. */
export async function appStaffLabel(uid: string): Promise<"Admin" | "Staff" | null> {
  if (!uid) return null;
  const snap = await getDoc(doc(db, "profiles", uid)).catch(() => null);
  return staffLabelOf(snap?.data());
}

/** Which of these (lowercase) usernames are app Admin or Staff. */
export async function findAppStaffNames(names: string[]): Promise<string[]> {
  const out = new Set<string>();
  for (let i = 0; i < names.length; i += 10) {
    const chunk = names.slice(i, i + 10);
    const snap = await getDocs(query(collection(db, "profiles"), where("usernameLower", "in", chunk))).catch(() => null);
    snap?.docs.forEach((d) => {
      if (staffLabelOf(d.data())) out.add(String(d.get("usernameLower") || d.get("username") || "").trim().toLowerCase());
    });
  }
  return names.filter((n) => out.has(n));
}

export async function setModerator(ctx: ModContext, name: string, add: boolean) {
  if (!ctx.perms.isUserRoom) return ctx.note(`${ctx.roomName}: Room mods exist only in private rooms.`);
  if (!ctx.perms.canManagePrivate) return ctx.note(`${ctx.roomName}: Only the room owner or a Super Mod can do that.`);
  const k = key(name);
  if (!k) return;
  if (add && (k === key(ctx.room.ownerName) || ctx.room.superMods.includes(k)))
    return ctx.note(`${ctx.roomName}: ${name.trim()} already has a higher role in this room.`);
  const next = add ? Array.from(new Set([...ctx.room.moderators, k])) : ctx.room.moderators.filter((m) => m !== k);
  if (next.length > 20) return ctx.note(`${ctx.roomName}: A room can have at most 20 moderators.`);
  const target = await lookup(ctx, name).catch(() => null);
  if (!target) return ctx.note(`${ctx.roomName}: User not found: ${name.trim()}`);
  if (add) {
    const staff = await appStaffLabel(target.uid);
    if (staff) return ctx.note(`${ctx.roomName}: ${target.username} is ${staff}. ${PRIVATE_ROOM_NO_STAFF_MOD}`);
  }
  try {
    await updateDoc(doc(db, "rooms", ctx.roomName), {
      moderators: next,
      updatedBy: ctx.modName,
      updatedAt: serverTimestamp(),
    });
    if (add) ctx.postModeration(`${target.username} is now a moderator of ${ctx.roomName} Chat room.`, "green");
    else ctx.postModeration(`${target.username} is no longer a moderator of ${ctx.roomName} chat room.`, "red");
  } catch (e) {
    fail(ctx, "Moderator update")(e);
  }
}

export async function setSuperMod(ctx: ModContext, name: string, add: boolean) {
  if (!ctx.perms.isUserRoom) return ctx.note(`${ctx.roomName}: Super Mods exist only in private rooms.`);
  if (!ctx.perms.canAssignSuperMod)
    return ctx.note(`${ctx.roomName}: Only the room owner can make or remove a Super Mod.`);
  const k = key(name);
  if (!k) return;
  if (add && k === key(ctx.room.ownerName)) return ctx.note(`${ctx.roomName}: ${name.trim()} is the owner of this room.`);
  const supers = add ? Array.from(new Set([...ctx.room.superMods, k])) : ctx.room.superMods.filter((m) => m !== k);
  if (supers.length > 10) return ctx.note(`${ctx.roomName}: A room can have at most 10 Super Mods.`);
  const mods = add ? ctx.room.moderators.filter((m) => m !== k) : ctx.room.moderators;
  const target = await lookup(ctx, name).catch(() => null);
  if (!target) return ctx.note(`${ctx.roomName}: User not found: ${name.trim()}`);
  if (add) {
    const staff = await appStaffLabel(target.uid);
    if (staff) return ctx.note(`${ctx.roomName}: ${target.username} is ${staff}. ${PRIVATE_ROOM_NO_STAFF_MOD}`);
  }
  try {
    await updateDoc(doc(db, "rooms", ctx.roomName), {
      superMods: supers,
      moderators: mods,
      updatedBy: ctx.modName,
      updatedAt: serverTimestamp(),
    });
    if (add) ctx.postModeration(`${target.username} is now a super moderator of ${ctx.roomName} Chat room.`, "green");
    else ctx.postModeration(`${target.username} is no longer a super moderator of ${ctx.roomName} chat room.`, "red");
  } catch (e) {
    fail(ctx, "Super Mod update")(e);
  }
}

// 📌 Room announcement (room_moderation/{room}.announcement): app admin /
// staff, and in a private room its Owner, Super Mods and Mods — like the app.
async function setAnnouncement(ctx: ModContext, message: string, minutes?: number) {
  if (!ctx.perms.canAnnounce) {
    return ctx.note(`${ctx.username}: You don't have the Room Announcement permission. Ask miGlife.`);
  }
  const ref = doc(db, "room_moderation", ctx.roomName);
  const before = await getDoc(ref).catch(() => null);
  const prevText = String(before?.get("announcement") || "");
  const prevBy = String(before?.get("announcementBy") || "");
  // 📢 one announcement at a time: a new one only after the old one is turned off
  if (message && prevText) {
    return ctx.note(`${ctx.roomName}: An announcement is already on. Turn it off first with /announce off, then set the new one.`);
  }
  try {
    await setDoc(
      ref,
      {
        roomId: ctx.roomName,
        announcement: message,
        announcementBy: message ? ctx.modName : "",
        updatedBy: ctx.modName,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    // 📢 a pink card in the chat, like the reference app (miglife):
    // "<< life has set the announcement to … >>" / "<< life has turned off the announcement made previously by life >>"
    if (message) ctx.post(`<< ${ctx.modName} has set the announcement to ${message} >>`, "announcement");
    else if (prevText) ctx.post(`<< ${ctx.modName} has turned off the announcement made previously by ${prevBy || ctx.modName} >>`, "announcement");
    if (message && minutes) {
      // This device clears it again when the time is up — unless someone set a newer one.
      setTimeout(async () => {
        const now = await getDoc(ref).catch(() => null);
        if (now?.get("announcement") === message) {
          setDoc(ref, { announcement: "", announcementBy: "", updatedBy: "system", updatedAt: serverTimestamp() }, { merge: true }).catch(() => {});
        }
      }, minutes * 60_000);
    }
  } catch (e) {
    fail(ctx, "Announcement")(e);
  }
}

function modHelp(ctx: ModContext): string[] {
  const p = ctx.perms;
  const lines: string[] = [];
  if (p.canKick) lines.push("/kick name", "/bump name");
  else if (p.canVoteKick) lines.push("/kick name  (starts / joins a kick vote)");
  if (p.canBan) lines.push("/ban name" + (p.canUnban ? "   /unban name" : ""));
  if (p.canRoomWide) lines.push("/lock   /unlock   /silence   /unsilence");
  else {
    if (p.canLock) lines.push("/lock   /unlock");
    if (p.canSilence) lines.push("/silence   /unsilence");
  }
  if (p.canMute) lines.push("/mute name   /unmute name");
  if (p.canSetLevel) lines.push("/level 0-100   (entry level, 0 = anyone)");
  if (p.isUserRoom && p.canManagePrivate) lines.push("/mod name   /dmod name");
  if (!p.isUserRoom && p.isOwnerUser) lines.push("/mod name   /dmod name   (mod of this room only)");
  if (p.canAnnounce) lines.push("/announcement text   /announcement_off   /announce off");
  if (p.canBroadcast) lines.push("/broadcast text");
  if (p.isRoomAdmin) lines.push("/cc   (clear the room chat for everyone)");
  if (p.canAssignSuperMod) lines.push("/smod name   /dsmod name");
  return lines;
}

/** Room moderator commands. True = handled (not posted as chat). */
export function handleModCommand(clean: string, ctx: ModContext): boolean {
  const parts = clean.trim().split(/\s+/);
  // "/silince" / "/unsilince" are accepted too, like the app.
  const cmd = parts[0].toLowerCase().replace(/^\/(un)?silince$/, "/$1silence");
  const arg = parts[1] || "";
  const needName = (fn: () => void) => (arg ? fn() : ctx.note(`${ctx.roomName}: Usage: ${cmd} username`));

  switch (cmd) {
    case "/k":
    case "/kick":
      needName(() => (!ctx.perms.canKick && ctx.perms.canVoteKick && ctx.voteKick ? ctx.voteKick(arg) : kickUser(ctx, arg)));
      return true;
    case "/bump":
      needName(() => bumpUser(ctx, arg));
      return true;
    case "/b":
    case "/ban":
      needName(() => banUser(ctx, arg, true));
      return true;
    case "/ub":
    case "/unban":
      needName(() => banUser(ctx, arg, false));
      return true;
    case "/m":
    case "/mute":
      needName(() => muteUser(ctx, arg, true));
      return true;
    case "/um":
    case "/unmute":
      needName(() => muteUser(ctx, arg, false));
      return true;
    // 🔇 2026-12-11: /silent and a plain /silence work too ("room" is no longer needed)
    case "/silence":
    case "/silent":
    case "/unsilence":
    case "/unsilent":
      // "/silent username" = that one person only, like /mute username
      if (arg && arg.toLowerCase() !== "room") muteUser(ctx, arg.replace(/^@/, ""), cmd === "/silence" || cmd === "/silent");
      else if (!ctx.perms.canSilence) ctx.note(`${ctx.roomName}: You cannot do that in this room.`);
      else setRoomFlag(ctx, "silenced", cmd === "/silence" || cmd === "/silent");
      return true;
    case "/lock":
    case "/unlock":
      if (!ctx.perms.canLock) ctx.note(`${ctx.roomName}: You cannot do that in this room.`);
      else setRoomFlag(ctx, "locked", cmd === "/lock");
      return true;
    case "/level":
    case "/lvl": {
      const n = Number(arg);
      if (!arg || !Number.isInteger(n)) ctx.note(`${ctx.roomName}: Usage: /level 0-100  (0 = anyone can enter)`);
      else setEntryLevel(ctx, n);
      return true;
    }
    case "/mod":
    case "/dmod":
      if (!ctx.perms.isUserRoom) {
        // Public room: /mod makes the person a mod of THIS room only — only
        // miglife can do that (the server checks too). App-wide staff is
        // given from Secret.
        if (!ctx.perms.isOwnerUser) ctx.note(`${ctx.roomName}: In public rooms only miGlife can make or remove moderators. In your own private room you can use ${cmd} name.`);
        else if (!arg) ctx.note(`${ctx.roomName}: Usage: ${cmd} username`);
        else setPublicRoomMod(ctx, arg, cmd === "/mod");
        return true;
      }
      needName(() => setModerator(ctx, arg, cmd === "/mod"));
      return true;
    // 📌 /announcement text | stop — the pinned banner under "Currently in this
    // room". /announce text [minutes] — the same, optionally timed.
    // 📢 /announcement_off and /announce off both turn it off
    case "/announcement_off":
      setAnnouncement(ctx, "");
      return true;
    case "/announcement":
    case "/announce": {
      const rest = clean.trim().slice(parts[0].length).trim();
      if (!rest) {
        ctx.note(`${ctx.roomName}: Usage: ${cmd} message` + (cmd === "/announce" ? " [minutes]" : "") + `   (/announcement_off or /announce off to remove it)`);
        return true;
      }
      if (["off", "stop", "clear"].includes(rest.toLowerCase())) {
        setAnnouncement(ctx, "");
        return true;
      }
      const words = rest.split(/\s+/);
      const mins = cmd === "/announce" && words.length > 1 ? Number(words[words.length - 1]) : NaN;
      // 📢 the announcement keeps its own lines; only the minutes at the end come off
      if (Number.isInteger(mins) && mins > 0) setAnnouncement(ctx, rest.slice(0, rest.lastIndexOf(words[words.length - 1])).trimEnd(), mins);
      else setAnnouncement(ctx, rest);
      return true;
    }
    // 📢 /broadcast text — a one-time gold message.
    case "/broadcast": {
      const msg = clean.trim().slice(parts[0].length).trim();
      if (!msg) ctx.note(`${ctx.username}: Usage: /broadcast message`);
      else if (!ctx.perms.canBroadcast) ctx.note(`${ctx.username}: Only the room's Owner, Super Mods or staff can /broadcast.`);
      else ctx.post(`📢 ${msg}`, "broadcast");
      return true;
    }
    case "/cc":
    case "/clearchat":
      if (ctx.perms.isRoomAdmin) clearRoomChat(ctx);
      return true;
    case "/smod":
    case "/dsmod":
      needName(() => setSuperMod(ctx, arg, cmd === "/smod"));
      return true;
    case "/modhelp":
    case "/modcommands": {
      const lines = modHelp(ctx);
      ctx.note(
        lines.length === 0
          ? `${ctx.roomName}: You have no moderator commands in this room.`
          : `${ctx.roomName}: Your commands:\n${lines.join("\n")}`
      );
      return true;
    }
  }
  return false;
}

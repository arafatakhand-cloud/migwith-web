"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  collection,
  doc,
  getDoc,
  getCountFromServer,
  getDocs,
  increment,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
  writeBatch,
} from "firebase/firestore";
import { db } from "../../lib/firebase";
import { useComeBackInFromLists } from "../../lib/openRooms";
import { useCurrentUser } from "../../lib/useCurrentUser";
import {
  OFFICIAL_COUNTRY_ROOMS,
  OFFICIAL_GAME_ROOMS,
  ROOM_PRESENCE_STALE_MS,
  roomHref,
  roomListName,
  LUXURY_BOT_REMOVED_ROOM,
} from "../../lib/rooms";
import { useRoomPrefs } from "../../lib/roomPrefs";
import { roomLockedForMe } from "../../lib/roomLockGate";
import { PageShell } from "../_components/PageShell";
import { isMainFounderName } from "../../lib/founder";
import { LUXURY_BET_ROOM, useLuxuryBetAccess } from "../_components/LuxuryBet";
import { countryFlag, countryInfoFor } from "../../lib/countries";
import { useSenderColors } from "../../lib/senderColors";
import { NightAvatar, NightIcon, NightRound } from "../_components/night/parts";

/** A Firestore Timestamp (or anything else) as milliseconds; 0 when missing. */
function toMillisSafe(v: unknown): number {
  return v && typeof (v as { toMillis?: unknown }).toMillis === "function" ? (v as { toMillis: () => number }).toMillis() : 0;
}

type UserRoom = { name: string; description: string; ownerName: string; ownerUid: string; maxUsers: number; capped: boolean };

// Same limits as the app (MainActivity.kt).
const MIN_LEVEL_TO_CREATE = 10;
const MIN_NAME = 5;
const MAX_NAME = 15;
// 👑 miglife (2026-12-18): no room count, no level, any letters; name up to 200
// (it is the room's Firestore id), description up to 1,000. Same as the app.
const FOUNDER_MAX_NAME = 200;
const FOUNDER_MAX_DESC = 1000;
const MAX_ROOMS_PER_USER = 10;
const BANNED_ROOM_WORDS = [
  "sex", "porn", "xxx", "nude", "naked", "fuck", "pussy", "dick", "boobs",
  "horny", "escort", "chudi", "choda", "khanki", "randi",
];

function isBannedRoomName(name: string): boolean {
  const flat = name.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  return BANNED_ROOM_WORDS.some((w) => flat.includes(w));
}

function capacityForLevel(level: number): number {
  if (level >= 40) return 50;
  if (level >= 25) return 40;
  if (level >= 15) return 30;
  return 25;
}

// ⚡ What this list last showed, kept while the tab is open: swiping back to
// Rooms shows it at once (no "0/50" while it counts again), and re-reads only
// after ROOMS_FRESH_MS or a ↻.
const ROOMS_FRESH_MS = 30_000;
// ⚡ the opened headings and the order stay while the site is open
const roomsLook: { open: Record<string, boolean>; byAZ: boolean } = { open: {}, byAZ: false };

const TINTS = ["#3D7BFF", "#FFB23D", "#E8457D", "#17B890", "#9B5CFF"];

/** The picture on a room's tile (the app's nightRoomEmoji). */
function roomEmoji(room: string): string {
  if (OFFICIAL_COUNTRY_ROOMS.includes(room)) {
    const c = countryInfoFor(room);
    return c ? countryFlag(c.iso) : "🌍";
  }
  const n = room.toLowerCase();
  if (n.includes("cricket")) return "🏏";
  if (n.includes("ludo")) return "🎲";
  if (n.includes("teen patti") || n.includes("29") || n.includes("lowcard")) return "🃏";
  if (n.includes("royale")) return "👑";
  if (n.includes("trivia") || n.includes("quiz")) return "🧠";
  if (n.includes("luxury")) return "🎰";
  if (n.includes("gift")) return "🎁";
  if (n.includes("music")) return "🎵";
  return "💬";
}

const roomsMemory: {
  uid: string;
  userRooms: UserRoom[];
  listAt: number;
  level: number;
  counts: Record<string, number>;
  maxes: Record<string, number>;
  countKey: string;
  countAt: number;
  people: Record<string, { at: number; names: string[] }>;
  locked: string[];
} = { uid: "", userRooms: [], listAt: 0, level: 0, counts: {}, maxes: {}, countKey: "", countAt: 0, people: {}, locked: [] };

export function RoomsList() {
  const router = useRouter();
  const { user, username, loading } = useCurrentUser();
  // ⏰ tapping a room you were auto left from = coming back in
  useComeBackInFromLists(user?.uid);
  // 🎰 Luxury Bet shows only for the IDs miglife added (or everyone once open).
  const luxuryBetAccess = useLuxuryBetAccess(user?.uid);
  const gameRooms = luxuryBetAccess.canSee
    ? [LUXURY_BET_ROOM, ...OFFICIAL_GAME_ROOMS]
    : OFFICIAL_GAME_ROOMS;
  const [userRooms, setUserRooms] = useState<UserRoom[]>(roomsMemory.userRooms);
  const [search, setSearch] = useState("");
  const [level, setLevel] = useState(roomsMemory.level);
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState("");
  const [counts, setCounts] = useState<Record<string, number>>(roomsMemory.counts);
  const [maxes, setMaxes] = useState<Record<string, number>>(roomsMemory.maxes);
  const [refreshKey, setRefreshKey] = useState(0);
  // 🔒 "Chat room X is locked!" popup (the room stays closed for this person)
  const [lockedPopup, setLockedPopup] = useState("");
  const openRoomFromList = async (e: React.MouseEvent<HTMLAnchorElement>, name: string) => {
    if (!user) return;
    e.preventDefault();
    if (await roomLockedForMe(name, user.uid, username)) setLockedPopup(name);
    else router.push(roomHref(name));
  };
  const [searching, setSearching] = useState(false);
  // the headings opened with "See all", and the order of Busy right now
  const [open, setOpen] = useState<Record<string, boolean>>(roomsLook.open);
  const [byAZ, setByAZ] = useState(roomsLook.byAZ);
  useEffect(() => {
    Object.assign(roomsLook, { open, byAZ });
  }, [open, byAZ]);
  const [people, setPeople] = useState(roomsMemory.people);
  const [locked, setLocked] = useState<string[]>(roomsMemory.locked);
  const { favorites, recent, toggleFavorite } = useRoomPrefs();

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  useEffect(() => {
    if (!user) return;
    // ⚡ Just read (a swipe back here): keep what is shown, no new reads.
    if (roomsMemory.uid === user.uid && Date.now() - roomsMemory.listAt < ROOMS_FRESH_MS) return;
    getDocs(query(collection(db, "rooms"), where("category", "==", "user")))
      .then((snap) => {
        const list = snap.docs
            .map((d) => ({
              name: String(d.get("name") || d.id),
              description: String(d.get("description") || ""),
              ownerName: String(d.get("ownerName") || ""),
              ownerUid: String(d.get("ownerUid") || ""),
              maxUsers: Number(d.get("maxUsers") || 50),
              capped:
                typeof d.get("capacityEnforced") === "boolean"
                  ? d.get("capacityEnforced") === true
                  : d.get("capacityByLevel") === true,
            }))
            // 👻 Luxury Bot Official was removed from the app — never list it.
            .filter((r) => r.name !== LUXURY_BOT_REMOVED_ROOM)
            .sort((a, b) => a.name.localeCompare(b.name));
        Object.assign(roomsMemory, { uid: user.uid, userRooms: list, listAt: Date.now() });
        setUserRooms(list);
      })
      .catch((err) => console.error(err));
    getDoc(doc(db, "users", user.uid))
      .then((snap) => {
        const lv = Number(snap.get("level") || 1);
        roomsMemory.level = lv;
        setLevel(lv);
      })
      .catch(() => {});
  }, [user]);

  // How many are in each room now (fresh presence, like the app's list) and each room's capacity.
  const userRoomNames = userRooms.map((r) => r.name).join("|");
  useEffect(() => {
    if (!user) return;
    // ⚡ Counted a moment ago (a swipe back here) and not ↻: show those numbers.
    const countKey = `${user.uid}|${userRoomNames}|${refreshKey}`;
    if (roomsMemory.countKey === countKey && Date.now() - roomsMemory.countAt < ROOMS_FRESH_MS) return;
    roomsMemory.countKey = countKey;
    roomsMemory.countAt = Date.now();
    const names = Array.from(new Set([...OFFICIAL_COUNTRY_ROOMS, ...OFFICIAL_GAME_ROOMS, LUXURY_BET_ROOM, ...userRooms.map((r) => r.name)]));
    const cutoff = Timestamp.fromMillis(Date.now() - ROOM_PRESENCE_STALE_MS);
    names.forEach((name) => {
      const users = collection(db, "room_presence", name, "users");
      // Like the app's list: fresh heartbeats PLUS /parked spots (paid — they
      // stay listed until parkedUntil passes, however old lastSeen is).
      Promise.all([
        getCountFromServer(query(users, where("lastSeen", ">=", cutoff))),
        getDocs(query(users, where("parkedUntil", ">", Date.now()))).catch(() => null),
      ])
        .then(([c, parked]) => {
          const extra = parked ? parked.docs.filter((d) => toMillisSafe(d.get("lastSeen", { serverTimestamps: "estimate" })) < cutoff.toMillis()).length : 0;
          roomsMemory.counts = { ...roomsMemory.counts, [name]: c.data().count + extra };
          setCounts((prev) => ({ ...prev, [name]: c.data().count + extra }));
        })
        .catch(() => {});
    });
    // 🔒 the locked ones show a small lock
    getDocs(query(collection(db, "room_moderation"), where("locked", "==", true)))
      .then((snap) => {
        roomsMemory.locked = snap.docs.map((d) => d.id);
        setLocked(roomsMemory.locked);
      })
      .catch(() => {});
    getDocs(collection(db, "rooms"))
      .then((snap) => {
        const m: Record<string, number> = {};
        snap.docs.forEach((d) => {
          const max = Number(d.get("maxUsers") || 0);
          if (max > 0) m[String(d.get("name") || d.id)] = max;
        });
        roomsMemory.maxes = m;
        setMaxes(m);
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, userRoomNames, refreshKey]);

  const myRooms = userRooms.filter((r) => user && r.ownerUid === user.uid);
  const isFounder = isMainFounderName(username);

  const create = async () => {
    if (!user || creating) return;
    const room = newName.trim();
    const description = newDesc.trim().slice(0, isFounder ? FOUNDER_MAX_DESC : 100);
    setCreateError("");
    if (!isFounder && level < MIN_LEVEL_TO_CREATE)
      return setCreateError(`You need to reach Level ${MIN_LEVEL_TO_CREATE} to create a chat room.`);
    if (!isFounder && myRooms.length >= MAX_ROOMS_PER_USER)
      return setCreateError(`You can create up to ${MAX_ROOMS_PER_USER} rooms.`);
    if (isFounder && (!room || room.length > FOUNDER_MAX_NAME))
      return setCreateError(`Room name must be 1 to ${FOUNDER_MAX_NAME} characters.`);
    if (!isFounder && (room.length < MIN_NAME || room.length > MAX_NAME))
      return setCreateError(`Room name must be ${MIN_NAME} to ${MAX_NAME} characters.`);
    // The name is the Firestore document id.
    if (room.includes("/") || room === "." || room === ".." || (room.startsWith("__") && room.endsWith("__")))
      return setCreateError("That room name isn't allowed. Please use letters, numbers or spaces.");
    if (isBannedRoomName(room)) return setCreateError("This room name isn't allowed. Please choose a clean name.");
    // only letters, or one letter then digits (Bandhu, a1234) — same rule as the rules file
    if (!isFounder && !/^(\p{L}{5,15}|\p{L}\d{4,14})$/u.test(room))
      return setCreateError("Room name: only letters, or one letter followed by digits only (e.g. Bandhu or a1234).");
    const all = [...OFFICIAL_COUNTRY_ROOMS, ...OFFICIAL_GAME_ROOMS, LUXURY_BET_ROOM, ...userRooms.map((r) => r.name)];
    if (all.some((n) => n.toLowerCase() === room.toLowerCase())) return setCreateError("This room already exists.");

    setCreating(true);
    try {
      const ref = doc(db, "rooms", room);
      if ((await getDoc(ref)).exists()) {
        setCreating(false);
        return setCreateError("This room already exists.");
      }
      const data = {
        name: room,
        description,
        category: "user",
        ownerUid: user.uid,
        ownerName: username,
        // A room made by migwith is Public; anybody else's is Private.
        privacy: isFounder ? "Public" : "Private",
        maxUsers: isFounder ? 50 : capacityForLevel(level),
        capacityByLevel: !isFounder,
        capacityEnforced: !isFounder,
        members: [user.uid],
        createdAt: serverTimestamp(),
      };
      if (isFounder) {
        await setDoc(ref, data);
      } else {
        // The rules accept a new room only together with room_counts +1 (max 10).
        const batch = writeBatch(db);
        batch.set(ref, data);
        batch.set(doc(db, "room_counts", user.uid), { count: increment(1) }, { merge: true });
        await batch.commit();
      }
      router.push(roomHref(room));
    } catch (err) {
      console.error(err);
      setCreateError(
        `Room creation failed. You may have reached the ${MAX_ROOMS_PER_USER}-room limit or your level is too low.`
      );
      setCreating(false);
    }
  };

  // Everything the lists show (the app's NightRoomsList).
  const q = search.trim().toLowerCase();
  const byName = new Map<string, UserRoom>(userRooms.map((r) => [r.name, r]));
  const matches = (n: string) => !q || n.toLowerCase().includes(q);
  const live = (n: string) => counts[n] || 0;
  const byLive = (a: string, b: string) => live(b) - live(a);
  const gameSet = new Set([...OFFICIAL_GAME_ROOMS, LUXURY_BET_ROOM]);
  const nonGame = userRooms.filter((r) => !gameSet.has(r.name));
  const byMigwith = (r: UserRoom) => isMainFounderName(r.ownerName);
  const publicSection = Array.from(new Set([...OFFICIAL_COUNTRY_ROOMS, ...nonGame.filter(byMigwith).map((r) => r.name)]))
    .filter((n) => !isBannedRoomName(n))
    .sort(byLive);
  const gameSection = [...gameRooms].sort(byLive);
  const privateSection = Array.from(new Set(nonGame.filter((r) => !byMigwith(r)).map((r) => r.name)))
    .filter((n) => !OFFICIAL_COUNTRY_ROOMS.includes(n) && !isBannedRoomName(n))
    .sort(byLive);
  // ⭐ Favorite rooms = my own rooms and ★ rooms; public rooms (official / made by
  // miglife) only when starred. The ones visited last come first.
  const publicSet = new Set(publicSection);
  const seenAt = new Map(recent.map((r, i) => [r, i] as const));
  const favSection = Array.from(
    new Set([...myRooms.map((r) => r.name).filter((n) => !publicSet.has(n) && !OFFICIAL_COUNTRY_ROOMS.includes(n)), ...favorites])
  ).sort((a, b) => (seenAt.get(a) ?? 1e9) - (seenAt.get(b) ?? 1e9));
  const about = (name: string) => {
    const r = byName.get(name);
    if (r?.description.trim()) return r.description;
    if (OFFICIAL_COUNTRY_ROOMS.includes(name)) return "Official room";
    if (gameSet.has(name)) return "Game room";
    return r?.ownerName ? `by ${r.ownerName}` : "Chat room";
  };
  const gameCapacity = (name: string) =>
    /millionaire/i.test(name) ? 40 : name === "🃏 LowCard Official" ? 30 : name === "🎁 Gift Official" ? 500 : 50;
  // every room with people, busiest first
  const busy = Array.from(new Set([...favSection, ...publicSection, ...recent, ...gameSection, ...privateSection]))
    .filter((n) => live(n) > 0)
    .sort(byLive);
  // 🔎 search: one flat list, live as you type
  const results = q
    ? Array.from(new Set([...publicSection, ...privateSection, ...gameSection, ...favorites, ...recent, ...myRooms.map((r) => r.name)]))
        .filter(matches)
        .sort((a, b) => {
          const starts = (n: string) => (n.toLowerCase().startsWith(q) ? 1 : 0);
          return starts(b) - starts(a) || live(b) - live(a) || a.localeCompare(b);
        })
    : [];

  // a heading, its rooms: the first [first], the rest after "See all"
  const blocks = [
    { key: "b", title: "Busy right now", all: busy, first: 6, sort: true },
    { key: "f", title: "Favorite rooms", all: favSection, first: 5, sort: false },
    { key: "r", title: "Recent rooms", all: recent, first: 4, sort: false },
    { key: "g", title: "Game rooms", all: gameSection, first: 5, sort: false },
    { key: "c", title: "Official rooms", all: publicSection, first: 5, sort: false },
  ].map((b) => {
    const all = Array.from(new Set(b.all));
    let shown = open[b.key] ? all : all.slice(0, b.first);
    if (b.sort && byAZ) shown = [...shown].sort((x, y) => roomListName(x).localeCompare(roomListName(y)));
    return { ...b, all, shown };
  });

  // who is inside the rooms on screen (a few names each, for the little pictures)
  const peeked = Array.from(new Set(q ? results : blocks.flatMap((b) => b.shown))).filter((n) => live(n) > 0).slice(0, 30);
  const peekedKey = user ? `${peeked.join("|")}|${refreshKey}` : "";
  useEffect(() => {
    if (!user) return;
    peeked.forEach((name) => {
      const had = roomsMemory.people[name];
      if (had && Date.now() - had.at < ROOMS_FRESH_MS * 2) return;
      roomsMemory.people = { ...roomsMemory.people, [name]: { at: Date.now(), names: had?.names || [] } };
      getDocs(query(collection(db, "room_presence", name, "users"), where("lastSeen", ">=", Timestamp.fromMillis(Date.now() - ROOM_PRESENCE_STALE_MS)), limit(6)))
        .then((snap) => {
          const names = snap.docs
            .filter((d) => String(d.get("presenceStatus") || "").toUpperCase() !== "INVISIBLE")
            .map((d) => String(d.get("username") || "").trim())
            .filter(Boolean)
            .slice(0, 3);
          roomsMemory.people = { ...roomsMemory.people, [name]: { at: Date.now(), names } };
          setPeople(roomsMemory.people);
        })
        .catch(() => {});
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [peekedKey]);
  useSenderColors(peeked.flatMap((n) => people[n]?.names || []));

  if (loading || !user) {
    return (
      <PageShell light hideTopBar>
        <div data-night="" className="nt min-h-dvh">
          <p className="py-20 text-center text-sm text-[var(--nt-muted)]">Loading…</p>
        </div>
      </PageShell>
    );
  }

  const tryCreate = () => {
    // Same checks as the app, before the form opens.
    if (!isFounder && level > 0 && level < MIN_LEVEL_TO_CREATE)
      return window.alert(
        `Can't create a room\n\nYou need to reach Level ${MIN_LEVEL_TO_CREATE} to create a chat room. Your level: ${level}.`
      );
    if (!isFounder && myRooms.length >= MAX_ROOMS_PER_USER)
      return window.alert(
        `Can't create a room\n\nYou can create up to ${MAX_ROOMS_PER_USER} rooms. You have already created ${myRooms.length}.`
      );
    setShowCreate(true);
    setCreateError("");
  };
  const roomMax = (name: string) => (gameSet.has(name) ? gameCapacity(name) : maxes[name] || byName.get(name)?.maxUsers || 50);

  const createDialog = (
    <>
        {showCreate && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-2 pb-safe sm:items-center"
          onClick={() => !creating && setShowCreate(false)}
        >
          <div
            // ✨ (miglife "A"): a card with a live preview of the room's row in the list, a live
            // "name is available" check, letter counts, how many people fit, and your Level +
            // how many more rooms you can make at the bottom (same as the app)
            className="w-full max-w-md rounded-[26px] border-2 border-white bg-white p-[18px] text-[#0B2A5B] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {(() => {
              const nm = newName.trim();
              const cap = isFounder ? 50 : capacityForLevel(level);
              const all = [...OFFICIAL_COUNTRY_ROOMS, ...OFFICIAL_GAME_ROOMS, LUXURY_BET_ROOM, ...userRooms.map((r) => r.name)];
              const hint: [string, boolean] | null = !nm
                ? null
                : !isFounder && nm.length < MIN_NAME
                  ? [`At least ${MIN_NAME} characters`, false]
                  : nm.includes("/") || nm === "." || nm === ".." || (nm.startsWith("__") && nm.endsWith("__")) || isBannedRoomName(nm)
                    ? ["✗ That name isn't allowed", false]
                    : all.some((n) => n.toLowerCase() === nm.toLowerCase())
                      ? ["✗ This room already exists", false]
                      : ["✓ This name is available", true];
              const left = Math.max(0, MAX_ROOMS_PER_USER - myRooms.length);
              const footer = isFounder
                ? "miGlife · Public rooms, no limit"
                : level > 0 && level < MIN_LEVEL_TO_CREATE
                  ? `Level ${level} · Reach Level ${MIN_LEVEL_TO_CREATE} to create a room`
                  : left === 0
                    ? `Level ${level || "…"} · You have made all ${MAX_ROOMS_PER_USER} rooms`
                    : `Level ${level || "…"} · You can create ${left} more room${left === 1 ? "" : "s"}`;
              return (
                <>
                  <div className="flex items-center gap-3">
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#14B88F] to-[#2C9BEA] text-2xl shadow-[0_3px_0_#0C7F67]">💬</span>
                    <div className="min-w-0 flex-1">
                      <h2 className="text-[18px] font-black leading-tight">Create a chat room</h2>
                      <p className="text-[12px] font-semibold text-[#6B7FA0]">Your own place to hang out</p>
                    </div>
                    <button type="button" aria-label="Close" disabled={creating} onClick={() => setShowCreate(false)} className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F1F5FB] font-black text-[#6B7FA0]">
                      ✕
                    </button>
                  </div>
                  {/* 👀 how the room will look in the Chat Rooms list */}
                  <div className="mt-3.5 flex items-center gap-2.5 rounded-[18px] border-[1.5px] border-dashed border-[#9BD9C5] bg-gradient-to-r from-[#ECFBF6] to-[#EAF4FD] px-3 py-2.5">
                    <span className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-[13px] bg-gradient-to-b from-[#3AC0A0] to-[#14866E] text-[19px] font-black text-white shadow-[0_3px_0_#0B5E4D]">
                      {nm.slice(0, 1).toUpperCase() || "?"}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={`block truncate text-[14.5px] font-bold ${nm ? "text-[#0B2A5B]" : "text-[#9AA8BC]"}`} data-notranslate>{nm || "Your room"}</span>
                      <span className="block truncate text-[11.5px] text-[#6B7FA0]" data-notranslate>by {username} · {isFounder ? "Public" : "Private"}</span>
                    </span>
                    <span className="rounded-full bg-[#E6F9F1] px-2.5 py-0.5 text-[12px] font-extrabold text-[#0E7A62]">0/{cap}</span>
                  </div>
                  <div className="mb-1.5 mt-3.5 flex justify-between text-[12px] font-extrabold text-[#4A6280]">
                    <span>🏷️ Room name</span>
                    <span>{newName.length}/{isFounder ? FOUNDER_MAX_NAME : MAX_NAME}</span>
                  </div>
                  <input
                    value={newName}
                    onChange={(e) => {
                      setNewName(e.target.value.slice(0, isFounder ? FOUNDER_MAX_NAME : MAX_NAME));
                      setCreateError("");
                    }}
                    placeholder="Room name"
                    className="w-full rounded-[14px] border-2 border-[#E3EAF3] bg-[#F7FAFD] px-3.5 py-3 text-[15px] outline-none placeholder:text-[#9AA8BC] focus:border-[#2C9BEA] focus:bg-white focus:shadow-[0_0_0_4px_rgba(44,155,234,.12)]"
                  />
                  {hint && <p className={`mt-1.5 text-[11.5px] font-extrabold ${hint[1] ? "text-[#0E9F6E]" : "text-[#DC2626]"}`}>{hint[0]}</p>}
                  <div className="mb-1.5 mt-3 flex justify-between text-[12px] font-extrabold text-[#4A6280]">
                    <span>📝 Description</span>
                    <span>{newDesc.length}/{isFounder ? FOUNDER_MAX_DESC : 100}</span>
                  </div>
                  <textarea
                    value={newDesc}
                    onChange={(e) => setNewDesc(e.target.value.slice(0, isFounder ? FOUNDER_MAX_DESC : 100))}
                    placeholder="What is your room about?"
                    rows={3}
                    className="w-full resize-none rounded-[14px] border-2 border-[#E3EAF3] bg-[#F7FAFD] px-3.5 py-3 text-[15px] outline-none placeholder:text-[#9AA8BC] focus:border-[#2C9BEA] focus:bg-white focus:shadow-[0_0_0_4px_rgba(44,155,234,.12)]"
                  />
                  <span className="mt-3 inline-block rounded-xl bg-[#EEF5FF] px-2.5 py-1 text-[11.5px] font-extrabold text-[#1D4ED8]">👥 Up to {cap} people</span>
                  {createError && <p className="mt-2.5 text-center text-sm text-rose-600">{createError}</p>}
                  <button
                    type="button"
                    onClick={create}
                    disabled={creating}
                    className="mt-3.5 h-[50px] w-full rounded-2xl bg-gradient-to-b from-[#2C9BEA] to-[#1A78C8] text-[16px] font-black text-white shadow-[0_4px_0_#13589A] transition active:translate-y-[2px] active:shadow-[0_2px_0_#13589A] disabled:opacity-60"
                  >
                    {creating ? "Creating…" : "✨ Create room"}
                  </button>
                  <p className="mt-2.5 text-center text-[11.5px] font-semibold text-[#8A97AE]">{footer}</p>
                </>
              );
            })()}
          </div>
        </div>
      )}

    </>
  );

  const line = (name: string) => {
    const count = live(name);
    const max = roomMax(name);
    const game = gameSet.has(name);
    const title = roomListName(name);
    const tint = game ? TINTS[1] : TINTS[title.split("").reduce((n, c) => n + c.charCodeAt(0), 0) % TINTS.length];
    const here = count > 0 ? people[name]?.names || [] : [];
    const fav = favorites.includes(name);
    return (
      <div key={name} className="flex items-center pr-2.5">
        <Link href={roomHref(name)} onClick={(e) => openRoomFromList(e, name)} className="flex min-w-0 flex-1 items-center py-2 pl-5">
          <span data-nodark="" className="flex h-[50px] w-[50px] shrink-0 items-center justify-center rounded-[17px] text-[23px]" style={{ background: `linear-gradient(${tint}30, ${tint}30), var(--nt-surface)` }}>
            {roomEmoji(name)}
          </span>
          <span className="ml-[13px] min-w-0 flex-1">
            <span className="flex items-center gap-[5px]">
              {locked.includes(name) && <NightIcon name="lock" size={14} className="text-[var(--nt-muted)]" />}
              <span data-notranslate className="truncate text-[16px] font-semibold">{title}</span>
              {game && (
                <span data-nodark="" className="ml-0.5 shrink-0 rounded-full bg-gradient-to-r from-[#FFE08A] to-[#FFC23D] px-2 text-[11px] font-bold leading-[18px] text-[#5A3A00]">Game</span>
              )}
            </span>
            <span className="block truncate text-[13.5px] text-[var(--nt-muted)]">{about(name)}</span>
          </span>
          <span className="ml-2 flex shrink-0 flex-col items-end">
            {here.length > 0 && (
              <span className="flex">
                {here.map((p, i) => (
                  <span key={p} className={`rounded-full ring-2 ring-[var(--nt-night)] ${i ? "-ml-2" : ""}`}>
                    <NightAvatar name={p} size={24} />
                  </span>
                ))}
              </span>
            )}
            <span className={`mt-[3px] text-[12.5px] font-medium ${count > 0 ? "text-[var(--nt-soft)]" : "text-[var(--nt-muted)]"}`}>
              {max > 0 && count >= max ? `Full · ${count}` : count > 0 ? `${count} in room` : "Quiet"}
            </span>
          </span>
        </Link>
        <button
          type="button"
          onClick={() => toggleFavorite(name)}
          aria-label={fav ? "Remove from favorites" : "Add to favorites"}
          className={`flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full ${fav ? "text-[#FFC83D]" : "text-[var(--nt-line)]"}`}
        >
          <NightIcon name="star" size={18} fill={fav} />
        </button>
      </div>
    );
  };
  const link = "rounded-xl p-2 text-[14px]";

  return (
    <PageShell light hideTopBar>
      <div data-night="" className="nt mx-auto min-h-dvh max-w-[520px] pb-6">
        <div className="flex items-center gap-2.5 pb-3 pl-5 pr-4 pt-2.5">
          <h1 className="nt-display flex-1 text-[30px] font-extrabold leading-tight">Rooms</h1>
          <NightRound icon={searching ? "close" : "search"} label={searching ? "Close search" : "Search"} onClick={() => (setSearching((v) => !v), setSearch(""))} />
          <button
            type="button"
            onClick={tryCreate}
            aria-label="Create room"
            title="Create room"
            data-nodark=""
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#3D7BFF] to-[#8B5CFF] text-white transition active:scale-95"
          >
            <NightIcon name="plus" size={20} />
          </button>
        </div>

        {searching && (
          <div className="mx-4 mb-2 flex h-12 items-center gap-2.5 rounded-full border-[1.5px] border-[#3D7BFF] bg-[var(--nt-surface)] px-4">
            <NightIcon name="search" size={18} className="text-[var(--nt-muted)]" />
            <input
              autoFocus
              value={search}
              onChange={(e) => setSearch(e.target.value.slice(0, 40))}
              placeholder="Search any room"
              className="h-full min-w-0 flex-1 bg-transparent text-[15px] text-[var(--nt-ink)] outline-none placeholder:text-[var(--nt-muted)]"
            />
          </div>
        )}

        {q ? (
          <>
            {results.map(line)}
            {results.length === 0 && <p className="px-5 py-8 text-center text-[14.5px] text-[var(--nt-muted)]">No rooms found.</p>}
          </>
        ) : (
          blocks.map((b) =>
            b.all.length === 0 && b.key !== "b" ? null : (
              <div key={b.key}>
                <div className="flex items-center pb-0.5 pl-5 pr-3 pt-2.5">
                  <h2 className="nt-display flex-1 truncate text-[18px] font-bold">{b.title}</h2>
                  {b.all.length > b.first && (
                    <button type="button" onClick={() => setOpen((o) => ({ ...o, [b.key]: !o[b.key] }))} className={`${link} font-semibold text-[var(--nt-link)]`}>
                      {open[b.key] ? "See less" : "See all"}
                    </button>
                  )}
                  {b.sort && (
                    <>
                      <button type="button" onClick={() => setByAZ((v) => !v)} className={`${link} font-medium text-[var(--nt-soft)]`}>
                        {byAZ ? "Sort: A to Z" : "Sort: busiest"}
                      </button>
                      {/* count everyone again */}
                      <button type="button" onClick={() => ((roomsMemory.people = {}), setRefreshKey((k) => k + 1))} aria-label="Refresh" className="flex h-[34px] w-[34px] items-center justify-center rounded-full text-[var(--nt-soft)] transition active:rotate-180">
                        <NightIcon name="refresh" size={17} />
                      </button>
                    </>
                  )}
                </div>
                {b.all.length === 0 && <p className="px-5 py-4 text-[14.5px] text-[var(--nt-muted)]">All rooms are quiet right now.</p>}
                {b.shown.map(line)}
              </div>
            )
          )
        )}
      </div>
      {lockedPopup && (
        <div className="fixed inset-0 z-[400] flex items-center justify-center bg-black/50 p-6" onClick={() => setLockedPopup("")}>
          <div className="nt w-full max-w-xs rounded-3xl border border-[var(--nt-line)] bg-[var(--nt-surface)] p-5 text-center" onClick={(e) => e.stopPropagation()}>
            <p className="nt-display text-[21px] font-bold">🔒 Chat Room</p>
            <p className="mt-2 text-[15px] text-[var(--nt-soft)]" data-notranslate>Chat room {lockedPopup} is locked!</p>
            <button type="button" data-nodark="" onClick={() => setLockedPopup("")} className="mt-4 h-[42px] w-full rounded-full bg-gradient-to-r from-[#3D7BFF] to-[#8B5CFF] text-[15px] font-semibold text-white">OK</button>
          </div>
        </div>
      )}
      {createDialog}
    </PageShell>
  );
}

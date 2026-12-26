"use client";

// 👥 What the friend lists show about each friend (like the app: read from users/,
// profiles/ when that is refused), with the last copy kept so the page shows at once.
import { useEffect, useState } from "react";
import { collection, getDocs, query, where } from "firebase/firestore";
import { db } from "./firebase";
import { isOnlineNow } from "./heartbeat";
import { freshBeat, useLiveOnline } from "./liveOnline";
import { levelFromXp } from "./level";

export type FriendInfo = {
  name: string;
  photo: string;
  level: number;
  country: string;
  status: string;
  /** ONLINE / AWAY / BUSY … as they chose it */
  presence: string;
  online: boolean;
  lastMs: number;
};

const STORE = "mig_friend_info_v1";
let kept: { uid: string; info: Record<string, FriendInfo> } | null = null;

function load(uid: string | undefined): Record<string, FriendInfo> {
  if (!uid) return {};
  if (kept?.uid === uid) return kept.info;
  try {
    const v = JSON.parse(localStorage.getItem(STORE) || "null");
    if (v?.uid === uid) return (kept = v).info;
  } catch {
    // storage blocked / bad copy
  }
  return {};
}

export function useFriendInfo(uid: string | undefined, friends: string[]): FriendInfo[] {
  const [info, setInfo] = useState<Record<string, FriendInfo>>(() => load(uid));
  const liveAt = useLiveOnline(friends);
  const key = friends.join("|");

  useEffect(() => {
    if (!uid || friends.length === 0) return;
    const chunks: string[][] = [];
    for (let i = 0; i < friends.length; i += 30) chunks.push(friends.slice(i, i + 30));
    const read = (col: string) => Promise.all(chunks.map((c) => getDocs(query(collection(db, col), where("username", "in", c)))));
    let gone = false;
    read("users")
      .catch(() => read("profiles"))
      .then((snaps) => {
        const next: Record<string, FriendInfo> = {};
        snaps.forEach((s) =>
          s.docs.forEach((d) => {
            const x = d.data();
            const name = String(x.username || "");
            const presence = String(x.presenceStatus || "ONLINE").trim().toUpperCase();
            const status = String(x.statusMessage || "").trim();
            const last = x.lastActiveAt?.toMillis?.() ?? (typeof x.lastActiveAt === "number" ? x.lastActiveAt : 0);
            next[name.toLowerCase()] = {
              name,
              photo: String(x.photoUrl || x.profilePic || x.avatarUrl || x.imageUrl || "").trim(),
              level: x.xp !== undefined ? levelFromXp(Number(x.xp || 0)) : Number(x.level || 1),
              country: String(x.country || ""),
              status: status === "What are you thinking?" ? "" : status,
              presence,
              online: isOnlineNow(x),
              lastMs: last,
            };
          })
        );
        kept = { uid, info: next };
        try {
          localStorage.setItem(STORE, JSON.stringify(kept));
        } catch {
          // storage full / blocked
        }
        if (!gone) setInfo(next);
      })
      .catch(() => {});
    return () => {
      gone = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, key]);

  return friends.map((name) => {
    const k = name.toLowerCase();
    const f = info[k] || { name, photo: "", level: 0, country: "", status: "", presence: "ONLINE", online: false, lastMs: 0 };
    const live = liveAt[k] || 0;
    const hidden = f.presence === "OFFLINE" || f.presence === "INVISIBLE";
    return { ...f, online: !hidden && (f.online || freshBeat(live)), lastMs: Math.max(f.lastMs, live) };
  });
}

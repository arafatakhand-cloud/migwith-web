"use client";

import { useEffect, useState } from "react";
import { rememberRecentChats } from "./recentChats";

// 💬 Private chats you opened, shown as tabs in the top bar like the app (2026-12-10 FIX:
// a chat tab used to vanish as soon as you swiped to another tab). A chat tab stays until
// you close it (⋮ → Close Chat). Kept per account in this browser.

const MAX_OPEN = 6;
const EVENT = "migwith-open-chats";
const key = (uid: string) => `migwith.openChats.${uid}`;

export function readOpenChats(uid: string): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(key(uid)) || "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x.trim() !== "") : [];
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

export function addOpenChat(uid: string, friend: string) {
  rememberRecentChats(uid, [friend]);
  const cur = readOpenChats(uid);
  if (cur.some((f) => f.toLowerCase() === friend.toLowerCase())) return;
  write(uid, [...cur, friend].slice(-MAX_OPEN));
}

export function removeOpenChat(uid: string, friend: string) {
  write(uid, readOpenChats(uid).filter((f) => f.toLowerCase() !== friend.toLowerCase()));
}

export function useOpenChats(uid: string | undefined): string[] {
  const [chats, setChats] = useState<string[]>([]);
  useEffect(() => {
    if (!uid) return setChats([]);
    const load = () => setChats(readOpenChats(uid));
    load();
    window.addEventListener(EVENT, load);
    window.addEventListener("storage", load);
    return () => {
      window.removeEventListener(EVENT, load);
      window.removeEventListener("storage", load);
    };
  }, [uid]);
  return chats;
}

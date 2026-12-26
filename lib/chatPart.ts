"use client";

// 🌙 The Chats tab is one row of chips: Chats · Friends · Requests · Rooms.
// Chats and Rooms live on /messages, Friends and Requests on "/" (the app's NightChatPart).
import { useSyncExternalStore } from "react";

export type ChatPart = "chats" | "friends" | "asks" | "rooms";
let side: { messages: "chats" | "rooms"; home: "friends" | "asks" } = { messages: "chats", home: "friends" };
const subs = new Set<() => void>();

export function setChatPart(part: ChatPart) {
  side = part === "chats" || part === "rooms" ? { ...side, messages: part } : { ...side, home: part };
  subs.forEach((f) => f());
}
const subscribe = (f: () => void) => (subs.add(f), () => void subs.delete(f));
export const useMessagesPart = () => useSyncExternalStore(subscribe, () => side.messages, () => "chats" as const);
export const useHomePart = () => useSyncExternalStore(subscribe, () => side.home, () => "friends" as const);

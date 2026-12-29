// 🗑️ "Delete chat" (the app's NightChats.delete): the chat leaves this browser's list and
// its old messages stay hidden here. The other person keeps theirs; a new message brings it back.
import { collection, getDocs, limit, query, updateDoc, where } from "./cloud";
import { db } from "./firebase";
import { privateChatId } from "./privateChat";
import { forgetRecentChat } from "./recentChats";
import { removeOpenChat } from "./openChats";

const clearKey = (chatId: string) => `migwith.chatCleared.${chatId}`;

/** Messages up to this time (ms) are hidden on this browser ("Clear Chat" and "Delete Chat"). */
export function chatClearedAt(chatId: string): number {
  try {
    return Number(localStorage.getItem(clearKey(chatId)) || 0);
  } catch {
    return 0;
  }
}

export function setChatClearedAt(chatId: string, at: number) {
  try {
    localStorage.setItem(clearKey(chatId), String(Math.max(at, chatClearedAt(chatId))));
  } catch {
    // storage blocked
  }
}

export function deleteChat(uid: string, me: string, friend: string, newestMs: number) {
  setChatClearedAt(privateChatId(me, friend), newestMs);
  forgetRecentChat(uid, friend);
  removeOpenChat(uid, friend);
  // what was unread counts as read, or the chat would stay in the list
  getDocs(query(collection(db, "private_messages"), where("toUsername", "==", me), where("read", "==", false), limit(500)))
    .then((snap) =>
      snap.docs
        .filter((d) => String(d.get("fromUsername") || "").toLowerCase() === friend.toLowerCase())
        .forEach((d) => updateDoc(d.ref, { read: true }).catch(() => {}))
    )
    .catch(() => {});
}

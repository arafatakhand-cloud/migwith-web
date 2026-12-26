"use client";

import { AnimatedEmoji, emojiOnly } from "../../_components/AnimatedEmoji";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { EmoteEditor, type EmoteEditorHandle } from "../../_components/EmoteEditor";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
} from "firebase/firestore";
import { getDownloadURL, ref as storageRef, uploadBytes } from "firebase/storage";
import { db, storage } from "../../../lib/firebase";
import { useCurrentUser } from "../../../lib/useCurrentUser";
import { useLiveOnline } from "../../../lib/liveOnline";
import { lastSeenLabel, privateChatId } from "../../../lib/privateChat";
import { startCall, useCallsOn } from "../../../lib/calls";
import { chatLockedFor, lockedChatText } from "../../../lib/privacy";
import { PageShell } from "../../_components/PageShell";
import { EmojiPicker } from "../../_components/EmojiPicker";
import { withEmotes } from "../../_components/Emote";
import { storageSafeSegment, uploadChatImage } from "../../../lib/imageUpload";
import type { PickedSticker } from "../../../lib/stickers";
import { GiftPanel, loadGiftCatalog, type Gift } from "../../_components/GiftPanel";
import { previousPath } from "../../../lib/navHistory";
import { BackButton } from "../../_components/BackButton";
import { addOpenChat, removeOpenChat } from "../../../lib/openChats";
import { useDarkTheme } from "../../_components/SideMenuQ";
import { ReactionShakeEmoji } from "../../_components/ReactionShakeEmoji";
import { chatPx, useChatTextSize } from "../../../lib/chatTextSize";
import { useIsClassic } from "../../../lib/uiStyle";
import { GiftImg } from "../../_components/GiftImg";
import { openReport } from "../../_components/ReportDialog";
import { VoiceRecorder } from "../../_components/VoiceRecorder";
import { PHOTO_BG, PhotoGlyph, SEND_BG, SendGlyph } from "../../_components/ChatBar";
import { saveBlockedNames, watchBlockedBy, watchBlockedNames } from "../../../lib/blocks";
import { ZoomImageViewer } from "../../_components/ImageViewer";
import { StickerImg } from "../../_components/StickerImg";
import { PhotoEditor } from "../../_components/PhotoEditor";
import { MediaChooser } from "../../_components/MediaChooser";
import { MORE_REACTIONS, QUICK_REACTIONS } from "../../../lib/reactions";

// 1:1 chat, like the app's PrivateChatPage: bubbles (mine blue, theirs
// white), tap a message to reply, long-press for reactions, ⋮ menu with
// Send File / Send Gift / Clear Chat / View Profile / Send Credit / Block /
// Report / Close Chat, and 🎤 voice messages.

type PrivateMessage = {
  id: string;
  from: string;
  text: string;
  type: string;
  giftName: string;
  giftIcon: string;
  imageUrl: string;
  /** ✍️ the words sent with a photo */
  caption: string;
  fileUrl: string;
  fileName: string;
  fileSize: number;
  audioUrl: string;
  durationSec: number;
  read: boolean;
  reactions: Record<string, string[]>;
  createdAtMs: number;
};

const REACTIONS = QUICK_REACTIONS.map(([e]) => e);
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const BLOCKED_EXT = new Set(["apk", "apks", "xapk", "exe", "msi", "bat", "cmd", "scr", "vbs", "jar", "sh", "dex"]);

function toMillis(value: unknown): number {
  const ts = value as Timestamp | null | undefined;
  return ts && typeof ts.toMillis === "function" ? ts.toMillis() : 0;
}

const timeLabel = (ms: number) => (ms ? new Date(ms).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : "");

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

const clearKey = (chatId: string) => `migwith.chatCleared.${chatId}`;

export default function PrivateChatPage() {
  const params = useParams<{ username: string }>();
  const friend = decodeURIComponent(params.username).trim();
  const router = useRouter();
  const { user, username, loading } = useCurrentUser();
  // Emotes the same size as in room chat (Settings → Chat text size), like the app.
  const emoteFontPx = chatPx(useChatTextSize());

  const classic = useIsClassic();
  // 🍑 A "Peach Cream" (miglife 2026-12-10, like the app): light mode only — dark / Classic keep theirs
  const darkUi = useDarkTheme();
  const peach = !classic && !darkUi;
  // 📋 the message just copied (the menu shows "✓ Copied" for a moment)
  const [copiedId, setCopiedId] = useState<string | null>(null);
  // 💬 this chat stays as a tab in the top bar until it is closed (like the app)
  useEffect(() => {
    if (user && friend && username && friend.toLowerCase() !== username.toLowerCase()) addOpenChat(user.uid, friend);
  }, [user, friend, username]);
  const [messages, setMessages] = useState<PrivateMessage[]>([]);
  // 😊 emotes open under the input bar (like the app's emoji box)
  const [emoteSlot, setEmoteSlot] = useState<HTMLDivElement | null>(null);
  const [friendLastActive, setFriendLastActive] = useState(0);
  // 🟢 the friend's heartbeat from miGlife's server (liveOnline), on top of Firestore's
  const friendLiveAt = useLiveOnline([friend]);
  const [, setNow] = useState(0);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [gifts, setGifts] = useState<Gift[]>([]);
  const [giftOpen, setGiftOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  // 🖼 a picked photo waits above the box (C2) and goes with the text on ➤
  const [pendingPhoto, setPendingPhoto] = useState<File | null>(null);
  const [mediaOpen, setMediaOpen] = useState(false);
  const [editingPhoto, setEditingPhoto] = useState<File | null>(null);
  const pendingSrc = useMemo(() => (pendingPhoto ? URL.createObjectURL(pendingPhoto) : ""), [pendingPhoto]);
  useEffect(() => () => {
    if (pendingSrc) URL.revokeObjectURL(pendingSrc);
  }, [pendingSrc]);
  const [reply, setReply] = useState<{ label: string; snippet: string } | null>(null);
  const [pickerFor, setPickerFor] = useState<string | null>(null);
  // ＋ more reactions open above the quick ones for this message
  const [moreFor, setMoreFor] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [voiceActive, setVoiceActive] = useState(false);
  const [clearedAt, setClearedAt] = useState(0);
  const [viewImage, setViewImage] = useState<string | null>(null);
  // 🚫 I blocked this person (users/{me}.blockedUsers): their messages are hidden and I can't write to them.
  const [blockedList, setBlockedList] = useState<string[]>([]);
  // 🚫 a block works both ways: this person blocked ME → I don't see them and can't write
  const [blockedByList, setBlockedByList] = useState<string[]>([]);

  // 🔒 They locked their profile and I am not their friend → I can't write to them.
  // null = still checking
  const [lockedOut, setLockedOut] = useState<boolean | null>(null);

  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<EmoteEditorHandle>(null);
  const photoRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const stickToBottom = useRef(true);
  const marked = useRef(new Set<string>());
  const pressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressed = useRef(false);

  const chatId = useMemo(() => (username && friend ? privateChatId(username, friend) : ""), [username, friend]);
  const self = !!username && friend.toLowerCase() === username.toLowerCase();
  const callsOn = useCallsOn(); // 📴 miGlife can turn calls off (Secret → Site control)

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  // "Clear Chat" only hides older messages on this device, like the app.
  useEffect(() => {
    if (!chatId) return;
    try {
      setClearedAt(Number(localStorage.getItem(clearKey(chatId)) || 0));
    } catch {
      setClearedAt(0);
    }
  }, [chatId]);

  // The NEWEST 300 messages (needs chatId + createdAt index; until it exists
  // the unordered 300 are used, like the app).
  useEffect(() => {
    if (!chatId) return;
    const map = (docs: { id: string; get: (k: string, o?: any) => any }[]) =>
      docs
        .map((d) => ({
          id: d.id,
          from: String(d.get("fromUsername") || ""),
          text: String(d.get("text") || ""),
          type: String(d.get("messageType") || ""),
          giftName: String(d.get("giftName") || ""),
          giftIcon: String(d.get("giftIcon") || ""),
          imageUrl: String(d.get("imageUrl") || ""),
          caption: String(d.get("caption") || ""),
          fileUrl: String(d.get("fileUrl") || ""),
          fileName: String(d.get("fileName") || ""),
          fileSize: Number(d.get("fileSize") ?? -1),
          audioUrl: String(d.get("audioUrl") || ""),
          durationSec: Number(d.get("durationSec") || 0),
          read: d.get("read") === true,
          reactions: Object.fromEntries(
            Object.entries((d.get("reactions") || {}) as Record<string, unknown>)
              .map(([k, v]) => [k, Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []] as const)
              .filter(([, v]) => v.length > 0)
          ),
          createdAtMs: toMillis(d.get("createdAt", { serverTimestamps: "estimate" })),
        }))
        .sort((a, b) => a.createdAtMs - b.createdAtMs);
    let fallback: (() => void) | null = null;
    const off = onSnapshot(
      query(collection(db, "private_messages"), where("chatId", "==", chatId), orderBy("createdAt", "desc"), limit(300)),
      (snap) => setMessages(map(snap.docs)),
      (err) => {
        console.error("Newest-first chat needs an index:", err);
        if (fallback) return;
        // 🐞 2026-12-05: no limit — "any 300" by document id hid the NEW messages of a
        // long chat while the index is missing. The whole chat, sorted here.
        fallback = onSnapshot(
          query(collection(db, "private_messages"), where("chatId", "==", chatId)),
          (snap) => setMessages(map(snap.docs)),
          (e) => console.error("private chat listener failed", e)
        );
      }
    );
    return () => {
      off();
      fallback?.();
    };
  }, [chatId]);

  // Mark what the friend sent me as read.
  useEffect(() => {
    messages.forEach((m) => {
      if (m.from.toLowerCase() === friend.toLowerCase() && !m.read && !marked.current.has(m.id)) {
        marked.current.add(m.id);
        updateDoc(doc(db, "private_messages", m.id), { read: true }).catch(() => {});
      }
    });
  }, [messages, friend]);

  useEffect(() => {
    if (!user) return;
    return watchBlockedNames(user.uid, setBlockedList);
  }, [user]);
  useEffect(() => {
    if (!user) return;
    return watchBlockedBy(user.uid, setBlockedByList);
  }, [user]);
  const blocked = blockedList.some((b) => b.trim().toLowerCase() === friend.toLowerCase());
  const blockedMe = blockedByList.some((b) => b.trim().toLowerCase() === friend.toLowerCase());
  const setBlock = async (on: boolean) => {
    if (!user) return;
    const next = on
      ? Array.from(new Set([...blockedList, friend]))
      : blockedList.filter((b) => b.trim().toLowerCase() !== friend.toLowerCase());
    try {
      await saveBlockedNames(user.uid, next);
    } catch (e: any) {
      setError(e?.message || "Could not save.");
    }
  };

  // 🔒 Profile lock check (again whenever they write to me: then I may answer).
  const theirMsgCount = messages.filter((m) => m.from.toLowerCase() === friend.toLowerCase() && m.type !== "gift").length;
  useEffect(() => {
    if (!username || !friend) return;
    let live = true;
    chatLockedFor(username, friend).then((v) => live && setLockedOut(v));
    return () => {
      live = false;
    };
  }, [username, friend, theirMsgCount]);

  // Friend's "Online / Last seen" (users.lastActiveAt).
  useEffect(() => {
    if (!user || !friend) return;
    return onSnapshot(query(collection(db, "profiles"), where("username", "==", friend), limit(1)), (snap) =>
      setFriendLastActive(toMillis(snap.docs[0]?.get("lastActiveAt", { serverTimestamps: "estimate" })))
    );
  }, [user, friend]);

  // 🎁 came here from the gift button on their profile: the gift picker opens
  const giftAsked = useRef(false);
  useEffect(() => {
    if (giftAsked.current || lockedOut !== false) return;
    giftAsked.current = true;
    if (new URLSearchParams(window.location.search).get("gift") === "1") setGiftOpen(true);
  }, [lockedOut]);

  useEffect(() => {
    if (!user) return;
    loadGiftCatalog()
      .then(setGifts)
      .catch((err) => console.error(err));
  }, [user]);

  const giftImages = useMemo(
    () => new Map(gifts.filter((g) => g.imageUrl).map((g) => [g.name.toLowerCase(), g.imageUrl])),
    [gifts]
  );

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  const visible = messages.filter(
    (m) => (m.createdAtMs || Number.MAX_SAFE_INTEGER) > clearedAt && !((blocked || blockedMe) && m.from.toLowerCase() === friend.toLowerCase())
  );

  // Keeps the newest message in view: after every new message, and again
  // when a photo inside the list finishes loading and makes it taller.
  const scrollToBottom = () => {
    const el = listRef.current;
    if (el && stickToBottom.current) el.scrollTop = el.scrollHeight;
  };
  const lastId = visible[visible.length - 1]?.id || "";
  useLayoutEffect(scrollToBottom, [visible.length, lastId]);

  // The message box grows with the text, up to 4 lines.
  useLayoutEffect(() => {
    const el = inputRef.current?.el();
    if (!el) return;
    // Empty: one line, whatever the hint text does in a narrow box.
    if (!text) {
      el.style.height = "";
      return;
    }
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 88)}px`;
  }, [text]);

  const base = () => ({ chatId, fromUsername: username, fromUid: user?.uid || "", toUsername: friend, read: false, createdAt: serverTimestamp() });

  const send = async () => {
    const clean = text.trim();
    if ((!clean && !pendingPhoto) || !user || !username) return;
    if (self) return setError("You cannot message yourself.");
    if (blocked) return setError(`You blocked ${friend}. Unblock to send a message.`);
    if (blockedMe) return setError(`You can't message ${friend}.`);
    if (lockedOut) return setError(lockedChatText(friend));
    // 🖼 a photo is waiting: it goes with these words as one message
    if (pendingPhoto) {
      const f = pendingPhoto;
      setPendingPhoto(null);
      setText("");
      setReply(null);
      void sendPhoto(f, clean);
      return;
    }
    // "/gift GiftName [-m message]" — the gift panel does the sending.
    if (/^\/gift\b/i.test(clean)) {
      setText("");
      setReply(null);
      setGiftOpen(true);
      return;
    }
    const finalText = reply ? `↩ ${reply.snippet.replace(/\s+/g, " ").trim()}\n${clean}` : clean;
    setText("");
    setReply(null);
    setError("");
    stickToBottom.current = true;
    addDoc(collection(db, "private_messages"), { ...base(), text: finalText.slice(0, 2000) }).catch((err) =>
      setError(err?.message || "Could not send message.")
    );
  };

  // 🎨 Sticker: from a pack I own (the rules check it), sent at once.
  const sendSticker = (st: PickedSticker) => {
    if (!user || !username || self) return;
    if (lockedOut) return setError(lockedChatText(friend));
    setError("");
    stickToBottom.current = true;
    addDoc(collection(db, "private_messages"), { ...base(), text: "🎨 Sticker", messageType: "sticker", imageUrl: st.url, stickerPack: st.packId }).catch(
      (err) => setError(err?.message || "Sticker could not be sent.")
    );
  };

  // 📷 Photo: same Storage folder and message shape as the app.
  const sendPhoto = async (file: File | undefined, caption = "") => {
    if (!file || !user || !username || uploading || self) return;
    if (lockedOut) return setError(lockedChatText(friend));
    setUploading(true);
    setError("");
    try {
      const url = await uploadChatImage(`private_images/${storageSafeSegment(chatId)}`, file);
      const cap = caption.trim().slice(0, 1000);
      await addDoc(collection(db, "private_messages"), {
        ...base(),
        text: cap ? `📷 ${cap}` : "📷 Photo",
        messageType: "image",
        imageUrl: url,
        ...(cap ? { caption: cap } : {}),
      });
      stickToBottom.current = true;
    } catch (err: any) {
      setError(err?.message || "Photo could not be sent.");
    } finally {
      setUploading(false);
    }
  };

  // 📎 File (not programs), up to 10 MB — private_files/, like the app.
  const sendFile = async (file: File | undefined) => {
    if (!file || !user || !username || uploading || self) return;
    if (lockedOut) return setError(lockedChatText(friend));
    if (file.type.startsWith("image/")) return setPendingPhoto(file);
    const ext = (file.name.split(".").pop() || "").toLowerCase();
    if (file.name.includes(".") && BLOCKED_EXT.has(ext)) return setError(`That type of file (.${ext}) can't be sent.`);
    if (file.size > MAX_FILE_BYTES)
      return setError(`That file is ${formatBytes(file.size)}. The limit is ${formatBytes(MAX_FILE_BYTES)} — please send a smaller one.`);
    setUploading(true);
    setError("");
    try {
      const stem = file.name.includes(".") ? file.name.slice(0, file.name.lastIndexOf(".")) : file.name;
      const safeExt = ext.replace(/[^a-z0-9]/g, "").slice(0, 8);
      const objectName = `${crypto.randomUUID()}_${storageSafeSegment(stem)}${safeExt ? `.${safeExt}` : ""}`;
      const r = storageRef(storage, `private_files/${storageSafeSegment(chatId)}/${objectName}`);
      await uploadBytes(r, file, { contentType: file.type || "application/octet-stream" });
      const url = await getDownloadURL(r);
      await addDoc(collection(db, "private_messages"), {
        ...base(),
        text: `📎 ${file.name}`,
        messageType: "file",
        fileUrl: url,
        fileName: file.name,
        fileSize: file.size,
      });
      stickToBottom.current = true;
    } catch (err: any) {
      setError(`File failed: ${err?.message || "please try again."}`);
    } finally {
      setUploading(false);
    }
  };

  // 🎤 Voice: stored next to Send File's files (private_files/), message
  // shape { messageType: "voice", audioUrl, durationSec }, like the app.
  const sendVoice = async (audio: Blob, seconds: number) => {
    if (!user || !username || self) return;
    if (blocked) throw new Error(`You blocked ${friend}. Unblock to send a message.`);
    if (blockedMe) throw new Error(`You can't message ${friend}.`);
    if (lockedOut) throw new Error(lockedChatText(friend));
    const type = audio.type || "audio/webm";
    const ext = type.includes("mp4") ? "m4a" : type.includes("ogg") ? "ogg" : "webm";
    const r = storageRef(storage, `private_files/${storageSafeSegment(chatId)}/voice_${crypto.randomUUID()}.${ext}`);
    await uploadBytes(r, audio, { contentType: type });
    const url = await getDownloadURL(r);
    stickToBottom.current = true;
    await addDoc(collection(db, "private_messages"), {
      ...base(),
      text: "🎤 Voice message",
      messageType: "voice",
      audioUrl: url,
      durationSec: seconds,
    });
  };

  // One reaction per person per message: the same emoji again clears it,
  // another one moves it.
  const react = (m: PrivateMessage, emoji: string) => {
    const uid = user?.uid;
    if (!uid) return;
    const ref = doc(db, "private_messages", m.id);
    const previous = Object.entries(m.reactions).find(([, uids]) => uids.includes(uid))?.[0];
    if (previous === emoji) {
      updateDoc(ref, { [`reactions.${emoji}`]: arrayRemove(uid) }).catch(() => {});
      return;
    }
    const updates: Record<string, unknown> = { [`reactions.${emoji}`]: arrayUnion(uid) };
    if (previous) updates[`reactions.${previous}`] = arrayRemove(uid);
    updateDoc(ref, updates).catch(() => setDoc(ref, { reactions: { [emoji]: [uid] } }, { merge: true }).catch(() => {}));
  };

  const startReply = (label: string, body: string) => {
    if (!body.trim()) return;
    // one line: a multi-line message used to spill into the reply's body
    const flat = body.replace(/\s+/g, " ").trim();
    setReply({ label, snippet: flat.length > 60 ? flat.slice(0, 60) + "…" : flat });
    inputRef.current?.focus();
  };

  const clearChat = () => {
    if (!window.confirm(`Clear chat?\n\nThis clears the chat on this device only. ${friend} will still have it.`)) return;
    const latest = messages.reduce((a, m) => Math.max(a, m.createdAtMs), 0);
    setClearedAt(latest);
    try {
      localStorage.setItem(clearKey(chatId), String(latest));
    } catch {
      // storage blocked
    }
  };

  if (loading || !user) {
    return (
      <PageShell light>
        <p className="py-20 text-center text-sm text-[#5B6B8C]">Loading…</p>
      </PageShell>
    );
  }

  // 🤝 Friends only: no chat at all with someone who is not my friend.
  if (!self && lockedOut !== false) {
    return (
      <PageShell light>
        {lockedOut === null ? (
          <p className="py-20 text-center text-sm text-[#5B6B8C]">Loading…</p>
        ) : (
          <div className="mx-auto flex max-w-md flex-col items-center px-6 py-16 text-center">
            <span className="flex h-20 w-20 items-center justify-center rounded-full bg-[#E8EEF9] text-4xl">🔒</span>
            <p className="mt-4 text-lg font-extrabold text-[#0B2A5B]">{friend}</p>
            <p className="mt-2 text-sm font-semibold text-[#35507E]">{lockedChatText(friend)}</p>
            <div className="mt-5 flex gap-2">
              <Link href={`/profile/${encodeURIComponent(friend)}`} className="rounded-full bg-[#2F80ED] px-5 py-2.5 text-sm font-bold text-white">
                👤 Profile · Add Friend
              </Link>
              <button type="button" onClick={() => router.back()} className="rounded-full bg-white px-5 py-2.5 text-sm font-bold text-[#35507E] shadow-sm">
                ‹ Back
              </button>
            </div>
          </div>
        )}
      </PageShell>
    );
  }

  // ← / Close Chat: really go back to where the chat was opened from, so the
  // phone's back gesture can't bring the chat up again; opened directly (a
  // link, a notification) → the Messages list in its place.
  const leaveChat = () => {
    const prev = previousPath();
    if (prev && !prev.startsWith("/chat/")) router.back();
    else router.replace("/messages");
  };
  // 🚪 ⋮ → Close Chat: the tab goes away too (← only goes back; the tab stays, like the app)
  const closeChat = () => {
    if (user && friend) removeOpenChat(user.uid, friend);
    leaveChat();
  };

  const status = lastSeenLabel(Math.max(friendLastActive, friendLiveAt[friend.toLowerCase()] || 0));
  const online = status === "Online";
  const menu: [string, string, () => void][] = [
    ["📎", "Send File", () => (lockedOut ? setError(lockedChatText(friend)) : fileRef.current?.click())],
    ["🎁", "Send Gift", () => (lockedOut ? setError(lockedChatText(friend)) : setGiftOpen(true))],
    ["🧹", "Clear Chat", clearChat],
    ["👤", "View Profile", () => router.push(`/profile/${encodeURIComponent(friend)}`)],
    ["💰", "Send Credit", () => router.push(`/wallet?to=${encodeURIComponent(friend)}`)],
    blocked ? ["✓", `Unblock ${friend}`, () => setBlock(false)] : ["🚫", `Block ${friend}`, () => setBlock(true)],
    ["🚩", `Report ${friend}`, () => openReport({ kind: "user", targetUsername: friend })],
    ["🚪", "Close Chat", closeChat],
  ];

  return (
    <PageShell light bottomNav={false}>
      {/* 💬 C3 (2026-11): a soft mint page with a faint dot pattern */}
      <div
        className="mx-auto flex h-screen-minus-bar max-w-3xl flex-col sm:my-3 sm:overflow-hidden sm:rounded-3xl"
        style={
          classic
            ? { background: "linear-gradient(180deg, #D6ECFB, #BFE0F7)" }
            : peach
              ? { background: "#FFFAF5" }
              : {
                backgroundColor: "#EAF6F3",
                backgroundImage: "radial-gradient(rgba(20,184,143,.12) 1.1px, transparent 1.3px), linear-gradient(180deg, #EAF6F3, #E3F1F4)",
                backgroundSize: "22px 22px, 100% 100%",
              }
        }
      >
        {/* Header: teal → blue, like the top bar */}
        <div
          data-keep-color=""
          className={`flex items-center gap-2.5 px-3.5 py-2 ${peach ? "shadow-[0_1px_3px_rgba(200,112,48,.25)]" : "rounded-b-3xl shadow-lg"}`}
          style={{ background: classic ? "linear-gradient(90deg, #0B2A5B, #15589B)" : peach ? "#FFE7D3" : "linear-gradient(90deg, #14B88F, #2C9BEA)" }}
        >
          <BackButton variant={peach ? "light" : "dark"} onClick={leaveChat} />
          <span className="relative h-11 w-11 shrink-0">
            <span
              className={`flex h-full w-full items-center justify-center rounded-full text-lg font-extrabold text-white ${peach ? "" : "border-2 border-white/85 bg-gradient-to-br from-white/35 to-[#0E7C8C]/55"}`}
              style={peach ? { background: "#F2711C" } : undefined}
            >
              {(friend[0] || "?").toUpperCase()}
            </span>
            {online && <span className={`absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 bg-[#3DDC84] ${peach ? "border-[#FFE7D3]" : "border-white"}`} />}
          </span>
          <div className="min-w-0 flex-1">
            <Link href={`/profile/${encodeURIComponent(friend)}`} className={`block truncate text-[19px] ${peach ? "font-black text-[#2B1406]" : "font-bold text-white"}`} data-notranslate>
              {friend || "Chat"}
            </Link>
            <p className={`truncate text-[11px] ${peach ? (online ? "text-[#1E7A3C]" : "text-[#8A5A38]") : online ? "text-[#E6FFF6]" : "text-white/80"}`}>{online ? "● Active now" : status}</p>
          </div>
          {/* 📞 audio call (2026-11-24) */}
          {callsOn && !self && !blocked && !blockedMe && user && username && (
            <button
              type="button"
              onClick={() => void startCall({ uid: user.uid, username }, friend)}
              aria-label={`Call ${friend}`}
              title={`Audio call ${friend}`}
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[18px] transition active:scale-95 ${peach ? "bg-white text-[#2B1406] shadow-[0_2px_6px_-2px_rgba(200,112,48,.45)]" : "bg-white/20 text-white"}`}
            >
              📞
            </button>
          )}
        </div>

        {/* Messages */}
        <div
          ref={listRef}
          data-notranslate
          onLoadCapture={scrollToBottom}
          onScroll={(e) => {
            const el = e.currentTarget;
            stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
          }}
          className="min-h-0 flex-1 space-y-2 overflow-y-auto overflow-x-hidden overscroll-x-none px-3.5 py-3"
        >
          {visible.length === 0 && <p className="pt-10 text-center text-[15px] text-[#35507E]">Say hi to {friend} 👋</p>}
          {visible.map((m, i) => {
            const mine = m.from.toLowerCase() === username.toLowerCase();
            // 📅 "Today" / "Yesterday" / "12 Nov 2026" when the day changes
            const day = dayKey(m.createdAtMs);
            const showDay = !classic && day !== "" && day !== dayKey(visible[i - 1]?.createdAtMs ?? 0);
            // 🖼 a photo / sticker alone: no bubble, just the picture
            // 😂 only 1–3 emojis (no words): animated, without a bubble (2026-12-03)
            const emojis = !classic && (!m.type || m.type === "text") && !m.text.startsWith("↩ ") ? emojiOnly(m.text) : null;
            const barePic = !classic && ((!!m.imageUrl && ((m.type === "image" && !m.caption) || m.type === "sticker")) || !!emojis);
            const label = mine ? "You" : friend;
            // 📟 Classic: every line on the LEFT as "name: message", your own name
            // too, no bubbles (blue for you, orange for them).
            const mineRight = mine && !classic;
            const pmName = mine ? username : friend;
            const pmNameColor = mine ? "#2F6ABD" : "#F07A00";
            let quote: string | null = null;
            let body = m.text;
            if (body.startsWith("↩ ") && body.includes("\n")) {
              quote = body.slice(2, body.indexOf("\n"));
              body = body.slice(body.indexOf("\n") + 1);
            }
            // 🍑 C "Cream" (miglife 2026-12-10): my bubble is a light cream with brown words
            const ink = peach ? "text-[#2B1406]" : mineRight && !barePic ? "text-white" : "text-[#12233F]";
            const sub = peach ? "text-[#8A5A38]" : mineRight && !barePic ? "text-white/75" : "text-[#6D7A90]";
            // 📞 a call line ("📞 Audio call · 3:24" / "📞 Missed audio call"), in the middle
            if (m.type === "call") {
              const missed = /missed|declined/i.test(m.text);
              return (
                <div key={m.id} className="flex flex-col items-center">
                  {showDay && (
                    <span className={`my-1.5 rounded-[10px] bg-white px-3 py-1 text-[11px] font-semibold ${peach ? "text-[#8A5A38]" : "text-[#0E8F74]"} shadow-[0_1px_3px_rgba(11,42,91,.12)]`}>{dayLabel(m.createdAtMs)}</span>
                  )}
                  <button
                    type="button"
                    onClick={() => user && username && !self && void startCall({ uid: user.uid, username }, friend)}
                    className="flex items-center gap-2.5 rounded-[14px] bg-white px-3.5 py-2 text-left shadow-[0_1px_4px_rgba(15,40,100,.08)]"
                  >
                    <span className={`flex h-[30px] w-[30px] items-center justify-center rounded-full text-[15px] ${missed ? "bg-[#FEE2E2]" : "bg-[#DCFCE7]"}`}>{missed ? "↙" : "📞"}</span>
                    <span>
                      <span className={`block text-[13.5px] ${missed ? "text-[#DC2626]" : "text-[#0B1B3F]"}`}>{m.text.replace(/^📞\s*/, "")}</span>
                      <span className="block text-[11.5px] text-[#64748B]">
                        {new Date(m.createdAtMs || Date.now()).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
                        {missed && !mine ? " · tap to call back" : ""}
                      </span>
                    </span>
                  </button>
                </div>
              );
            }
            return (
              <div key={m.id} className={`flex flex-col ${mineRight ? "items-end" : "items-start"}`}>
                {showDay && (
                  <div className="flex w-full justify-center py-1.5">
                    <span className={`rounded-[10px] bg-white px-3 py-1 text-[11px] font-semibold ${peach ? "text-[#8A5A38]" : "text-[#0E8F74]"} shadow-[0_1px_3px_rgba(11,42,91,.12)]`}>
                      {dayLabel(m.createdAtMs)}
                    </span>
                  </div>
                )}
                {pickerFor === m.id && moreFor === m.id && (
                  <div className="mb-1 grid w-[248px] grid-cols-8 gap-0.5 rounded-[18px] bg-[#1E2A47] p-1.5">
                    {MORE_REACTIONS.map((e) => (
                      <button
                        key={e}
                        type="button"
                        onClick={() => {
                          react(m, e);
                          setPickerFor(null);
                        }}
                        className={`flex h-[28px] w-[28px] items-center justify-center rounded-full text-[18px] ${m.reactions[e]?.includes(user.uid) ? "bg-[#3984D9]/40" : ""}`}
                      >
                        {e}
                      </button>
                    ))}
                  </div>
                )}
                {pickerFor === m.id && (
                  <div className="mb-1.5 flex max-w-[92vw] flex-wrap items-center gap-x-2 gap-y-1 rounded-[22px] bg-[#1E2A47] px-2.5 py-1.5">
                    {REACTIONS.map((e) => (
                      <button
                        key={e}
                        type="button"
                        onClick={() => {
                          react(m, e);
                          setPickerFor(null);
                        }}
                        className={`text-xl ${m.reactions[e]?.includes(user.uid) ? "rounded-full bg-[#3984D9]/40 p-0.5" : ""}`}
                      >
                        {e}
                      </button>
                    ))}
                    <button
                      type="button"
                      aria-label="More reactions"
                      onClick={() => setMoreFor((v) => (v === m.id ? null : m.id))}
                      className="flex h-7 w-7 items-center justify-center rounded-full bg-white/10 text-[17px] font-black text-white"
                    >
                      {moreFor === m.id ? "×" : "+"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        startReply(label, body);
                        setPickerFor(null);
                      }}
                      className="text-[13px] font-bold text-[#FFC04A]"
                    >
                      Reply
                    </button>
                    {/* 📋 2026-12-10 (miglife): copy the words of a message, like the app */}
                    {(m.type !== "image" || !!m.caption) && m.type !== "voice" && m.type !== "file" && (m.caption || body).trim() !== "" && (
                      <button
                        type="button"
                        onClick={() => {
                          const t = (m.type === "image" ? m.caption || "" : body).trim();
                          const done = () => {
                            setCopiedId(m.id);
                            window.setTimeout(() => {
                              setCopiedId(null);
                              setPickerFor(null);
                            }, 900);
                          };
                          const fallback = () => {
                            const ta = document.createElement("textarea");
                            ta.value = t;
                            ta.style.position = "fixed";
                            ta.style.opacity = "0";
                            document.body.appendChild(ta);
                            ta.select();
                            try { document.execCommand("copy"); } catch { /* not allowed */ }
                            ta.remove();
                            done();
                          };
                          if (navigator.clipboard?.writeText) navigator.clipboard.writeText(t).then(done, fallback);
                          else fallback();
                        }}
                        className="text-[13px] font-bold text-[#8FD3FF]"
                      >
                        {copiedId === m.id ? "✓ Copied" : "📋 Copy"}
                      </button>
                    )}
                    {!mine && (
                      <button
                        type="button"
                        onClick={() => {
                          setPickerFor(null);
                          openReport({
                            kind: "private_message",
                            targetUsername: friend,
                            messageId: m.id,
                            preview: m.type === "image" ? "📷 Photo" : m.type === "file" ? "📎 File" : body.slice(0, 200),
                          });
                        }}
                        className="text-[13px] font-bold text-[#FF8A80]"
                      >
                        🚩 Report
                      </button>
                    )}
                  </div>
                )}
                <div
                  onPointerDown={() => {
                    longPressed.current = false;
                    pressTimer.current = setTimeout(() => {
                      longPressed.current = true;
                      setPickerFor((p) => (p === m.id ? null : m.id));
                    }, 450);
                  }}
                  onPointerUp={() => pressTimer.current && clearTimeout(pressTimer.current)}
                  onPointerLeave={() => pressTimer.current && clearTimeout(pressTimer.current)}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    setPickerFor((p) => (p === m.id ? null : m.id));
                  }}
                  onClick={() => {
                    if (longPressed.current) return;
                    if (m.type !== "image" && m.type !== "file") startReply(label, body);
                  }}
                  data-own-bubble={mine ? "" : undefined}
                  className={`cursor-pointer select-none ${
                    classic
                      ? "w-full px-1 py-[3px]"
                      : barePic
                        ? "max-w-[260px]"
                        : mine
                          ? peach
                            ? "max-w-[260px] rounded-[18px] rounded-br-[4px] border border-[#F6D2B4] bg-[#FFEBDB] px-3.5 py-2.5 shadow-[0_2px_6px_-3px_rgba(200,112,48,.4)]"
                            : "max-w-[260px] rounded-[18px] rounded-br-[4px] bg-gradient-to-br from-[#14B88F] to-[#2C9BEA] px-3.5 py-2.5 shadow-[0_2px_6px_rgba(20,140,160,.25)]"
                          : "max-w-[260px] rounded-[18px] rounded-bl-[4px] bg-white px-3.5 py-2.5 shadow-[0_1px_3px_rgba(11,42,91,.10)]"
                  }`}
                >
                  {/* Classic: "name:" over pictures, files and gifts (text lines get it at the start). */}
                  {classic && (m.type === "image" || m.type === "file" || m.type === "gift") && (
                    <p data-notranslate className="text-sm font-bold" style={{ color: pmNameColor }}>
                      {pmName}:
                    </p>
                  )}
                  {quote && (
                    <p className={`mb-1.5 line-clamp-2 rounded-lg px-2 py-1 text-xs ${peach ? "bg-[#F2711C]/10 text-[#2B1406]/85" : mineRight ? "bg-white/20 text-white/90" : "bg-[#14B88F]/10 text-[#12233F]/85"}`}>
                      {quote}
                    </p>
                  )}
                  {m.type === "image" && m.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={m.imageUrl}
                      alt="Photo"
                      loading="lazy"
                      onClick={(e) => {
                        e.stopPropagation();
                        setViewImage(m.imageUrl);
                      }}
                      className="max-h-64 max-w-full rounded-2xl shadow-[0_2px_8px_rgba(11,42,91,.15)]"
                    />
                  ) : null}
                  {/* ✍️ the words sent with the photo */}
                  {m.type === "image" && m.imageUrl && m.caption ? (
                    <p data-notranslate className="mt-1 whitespace-pre-wrap break-words">
                      {withEmotes(m.caption, 16)}
                    </p>
                  ) : m.type === "image" && m.imageUrl ? null : m.type === "sticker" && m.imageUrl ? (
                    // 🎨 a sticker: big, no frame
                    <StickerImg url={m.imageUrl} className="h-28 w-28 object-contain" />
                  ) : m.type === "voice" && m.audioUrl ? (
                    <div className="flex items-center gap-2 py-0.5" onClick={(e) => e.stopPropagation()}>
                      <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-base ${peach ? "bg-[#F2711C]/10" : mineRight ? "bg-white/20" : "bg-[#1F63C4]/10"}`}>
                        🎤
                      </span>
                      <audio controls preload="metadata" src={m.audioUrl} className="h-9 w-[200px] max-w-full" />
                      {m.durationSec > 0 && <span className={`text-[11px] font-bold ${sub}`}>{m.durationSec}s</span>}
                    </div>
                  ) : m.type === "file" ? (
                    <a
                      href={m.fileUrl || undefined}
                      target="_blank"
                      rel="noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="flex items-center gap-2.5 py-0.5"
                    >
                      <span className={`flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full text-lg ${peach ? "bg-[#F2711C]/10" : mineRight ? "bg-white/20" : "bg-[#1F63C4]/10"}`}>
                        📎
                      </span>
                      <span className="min-w-0 max-w-[170px]">
                        <span className={`line-clamp-2 text-sm font-semibold ${ink}`}>{m.fileName || m.text.replace(/^📎 /, "")}</span>
                        <span className={`block text-[11px] ${sub}`}>{m.fileSize >= 0 ? `${formatBytes(m.fileSize)} • Tap to open` : "Tap to open"}</span>
                      </span>
                    </a>
                  ) : m.type === "gift" ? (
                    <span className="flex items-center gap-1.5">
                      {giftImages.get((m.giftName || m.text).toLowerCase()) ? (
                        <GiftImg
                          src={giftImages.get((m.giftName || m.text).toLowerCase()) || ""}
                          fallback={m.giftIcon || "🎁"}
                          className="h-5 w-5 rounded-full object-cover"
                        />
                      ) : (
                        <span className="text-xl">{m.giftIcon || "🎁"}</span>
                      )}
                      <span className={`text-xl font-bold ${ink}`}>{m.giftName || m.text}</span>
                    </span>
                  ) : emojis ? (
                    <span className="inline-flex gap-0.5">
                      {emojis.map((e, k) => (
                        // 🔊 a message that just came in (or I just sent) plays its sound once
                        <AnimatedEmoji key={k} emoji={e} size={25} soundKey={k === 0 && (!m.createdAtMs || Date.now() - m.createdAtMs < 15000) ? m.id : undefined} />
                      ))}
                    </span>
                  ) : (
                    <p className={`whitespace-pre-wrap break-words text-[15px] ${ink}`}>
                      {classic && (
                        <b data-notranslate style={{ color: pmNameColor }}>
                          {pmName}:{" "}
                        </b>
                      )}
                      {withEmotes(body, emoteFontPx)}
                    </p>
                  )}
                  {m.createdAtMs > 0 && <p className={`mt-0.5 text-[9px] ${sub}`}>{timeLabel(m.createdAtMs)}</p>}
                </div>
                {Object.keys(m.reactions).length > 0 && (
                  <div className="relative z-[1] -mt-1.5 flex gap-1 px-2">
                    {Object.entries(m.reactions).map(([e, uids]) => (
                      <button
                        key={e}
                        type="button"
                        onClick={() => react(m, e)}
                        className={`rounded-xl px-1.5 py-0.5 text-xs font-semibold text-[#35507E] shadow-[0_1px_4px_rgba(11,42,91,.18)] ${uids.includes(user.uid) ? (peach ? "bg-[#FFF1E4] ring-1 ring-[#F2711C]" : "bg-[#E3FAF3] ring-1 ring-[#14B88F]") : "bg-white"}`}
                      >
                        <ReactionShakeEmoji emoji={e} count={uids.length} />
                        {uids.length > 1 ? ` ${uids.length}` : ""}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {error && <p className="px-3.5 py-1 text-xs text-[#B3261E]">{error}</p>}

        {blockedMe && !blocked && (
          <div className="bg-[#F3F4F6] px-3.5 py-2 text-[13px] font-semibold text-[#4B5563]">🚫 You can&apos;t message {friend}.</div>
        )}

        {lockedOut && !blocked && !blockedMe && (
          <div className="bg-[#FFF8E1] px-3.5 py-2 text-[13px] font-semibold text-[#7A5A00]">{lockedChatText(friend)}</div>
        )}

        {blocked && (
          <div className="flex items-center gap-2 bg-[#FFF4F3] px-3.5 py-2 text-[13px] text-[#8A1C14]">
            <span className="flex-1">🚫 You blocked {friend}. Their messages are hidden.</span>
            <button type="button" onClick={() => setBlock(false)} className="rounded-full bg-white px-3 py-1 text-xs font-bold text-[#174EA6] shadow-sm">
              Unblock
            </button>
          </div>
        )}

        {pendingPhoto && (
          <div className="flex items-center gap-2.5 bg-white px-3.5 pb-1 pt-2">
            <span className="relative shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={pendingSrc} alt="Photo to send" className="h-16 w-16 rounded-xl object-cover shadow-[0_2px_8px_rgba(11,31,58,.2)]" />
              <button
                type="button"
                onClick={() => setPendingPhoto(null)}
                aria-label="Remove photo"
                className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#1B2440] text-[11px] font-black text-white"
              >
                ✕
              </button>
            </span>
            <span className="text-[12px] font-bold text-[#5B6585]">
              1 photo
              {pendingPhoto.type !== "image/gif" && (
                <>
                  {" · "}
                  <button type="button" onClick={() => (setEditingPhoto(pendingPhoto), setPendingPhoto(null))} className="text-[#2563EB]">
                    ✏️ Edit
                  </button>
                </>
              )}
              <span className="block text-[11px] font-semibold text-[#8A97A8]">Write something (optional), then ➤</span>
            </span>
          </div>
        )}
        {reply && (
          <div className="flex items-center bg-white px-3.5 py-2">
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-[#0B5CA8]">Replying to {reply.label}</p>
              <p className="truncate text-xs text-[#52627A]">{reply.snippet}</p>
            </div>
            <button type="button" onClick={() => setReply(null)} className="pl-2 text-base text-[#52627A]" aria-label="Cancel reply">
              ✕
            </button>
          </div>
        )}

        {/* Input bar: ⋮ menu, a rounded message box (photo, text, emoji) and
            🎤 voice, which turns into ➤ send as soon as something is typed. */}
        <div data-chatbar="" className="keep-round relative mx-2 mb-2 flex items-end gap-1.5 rounded-[28px] bg-white px-2 py-1.5 shadow-[0_4px_16px_rgba(11,42,91,.14)]">
          <div className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              className="flex h-10 w-9 items-center justify-center rounded-full text-[22px] font-bold text-[#35507E] hover:bg-[#EEF4FB]"
              aria-label="Menu"
            >
              ⋮
            </button>
            {menuOpen && (
              <>
                <div className="fixed inset-0 z-30" onClick={() => setMenuOpen(false)} />
                <div className="pc-menu absolute bottom-11 left-0 z-40 w-44 overflow-hidden rounded-[16px] bg-white py-0.5 shadow-xl">
                  {menu.map(([icon, label, act], i) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        act();
                      }}
                      className={`flex w-full items-center gap-2.5 px-3 py-[7px] text-left text-[13px] font-medium text-[#12233F] hover:bg-[#F4F9FF] ${
                        i > 0 ? "pc-menu-line border-t border-[#E8EEF5]" : ""
                      }`}
                    >
                      <span className="text-[15px]">{icon}</span>
                      {label}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
          <input
            ref={photoRef}
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) (setPendingPhoto(f), inputRef.current?.focus());
            }}
          />
          <input ref={fileRef} type="file" hidden onChange={(e) => (sendFile(e.target.files?.[0]), (e.target.value = ""))} />
          {/* 📷 Camera · 🎥 Record · 🖼 Gallery: a photo waits in the box; a video goes as a file (the usual size limit) */}
          <MediaChooser
            open={mediaOpen}
            onClose={() => setMediaOpen(false)}
            accept="image/*"
            allowVideo
            onFile={(f) => {
              if (!f) return;
              if (f.type.startsWith("video/")) sendFile(f);
              else (setPendingPhoto(f), inputRef.current?.focus());
            }}
          />
          {!voiceActive && (
            /* 💬 C3: the same message box as room chat (ChatBar) */
            <div
              className="keep-round min-w-0 flex-1 rounded-[21px] p-[1.5px]"
              style={{ background: classic ? "linear-gradient(90deg, #FF9D2E, #F07A00)" : peach ? "linear-gradient(90deg, #F6C9A6, #F2A46C)" : "linear-gradient(90deg, #5B8DEF, #8B6CF0, #3FB6F2)" }}
            >
              <div className="chat-field keep-round flex min-h-[34px] items-end gap-1 rounded-[19.5px] bg-white py-[2px] pl-[2px] pr-1">
                <button
                  type="button"
                  onClick={() => setMediaOpen(true)}
                  disabled={uploading || self}
                  className="glass-shine flex h-[28px] w-[28px] shrink-0 items-center justify-center rounded-full text-sm text-white disabled:opacity-40"
                  style={peach ? { background: "linear-gradient(135deg,#F7913F,#E2621A)" } : PHOTO_BG}
                  aria-label="Send a photo"
                >
                  {uploading ? "⏳" : <PhotoGlyph />}
                </button>
                {/* Wraps onto up to 4 lines; Enter still sends (no AutoFill bar, see ChatBar). */}
                {/* 🙂 the box shows emotes as pictures (EmoteEditor); Enter sends. */}
                <EmoteEditor
                  ref={inputRef}
                  value={text}
                  onChange={(v) => setText(v.replace(/\u200B/g, "").replace(/\r/g, "").slice(0, 2000))}
                  newLineOnEnter
                  // 🖼 a GIF / sticker from the keyboard (or a pasted picture) → the same as 📷 (preview, then ➤)
                  onImage={(f) => setPendingPhoto(f)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      send();
                    }
                  }}
                  placeholder="Type a message…"
                  className="my-[4px] h-5 min-w-0 flex-1 resize-none overflow-y-auto bg-transparent px-1.5 py-0 text-[15px] leading-5 text-[#0B2A5B] outline-none placeholder:text-[13px] placeholder:text-[#7A8599]/80"
                />
                <span className="flex h-[28px] shrink-0 items-center">
                  <EmojiPicker inputRef={inputRef} value={text} onChange={setText} inline dockTo={emoteSlot} onSticker={sendSticker} />
                </span>
              </div>
            </div>
          )}
          {text.trim() || pendingPhoto ? (
            <button
              type="button"
              onPointerDown={(e) => e.preventDefault()}
              onMouseDown={(e) => e.preventDefault()}
              onClick={send}
              className="chat-send-shine glass-shine relative flex h-[35px] w-[35px] shrink-0 items-center justify-center overflow-hidden rounded-full text-white active:scale-95"
              style={peach ? { background: "linear-gradient(135deg,#F7913F,#E2621A)" } : SEND_BG}
              aria-label="Send"
            >
              <SendGlyph />
            </button>
          ) : (
            <VoiceRecorder size="lg" disabled={self || blocked || blockedMe || uploading} onSend={sendVoice} onError={setError} onActive={setVoiceActive} />
          )}
        </div>
        <div className="pb-safe" />
        <div ref={setEmoteSlot} />
      </div>

      {/* ✏️ edit the waiting photo; the edited one goes back above the box */}
      {editingPhoto && (
        <PhotoEditor
          file={editingPhoto}
          onCancel={() => (setPendingPhoto(editingPhoto), setEditingPhoto(null))}
          onSend={(f) => (setEditingPhoto(null), setPendingPhoto(f), inputRef.current?.focus())}
        />
      )}
      {/* 🔍 pinch / double-tap zoom, like the room photos */}
      {viewImage && <ZoomImageViewer url={viewImage} onClose={() => setViewImage(null)} zIndex={50} />}

      {giftOpen && (
        <GiftPanel
          roomId={`private_${chatId}`}
          uid={user.uid}
          gifts={gifts}
          people={[friend]}
          initialTarget={friend}
          fixedTarget
          onClose={() => setGiftOpen(false)}
          // The server writes the gift line into the chat (sendGift), like the app.
          onSent={() => {
            stickToBottom.current = true;
          }}
        />
      )}
    </PageShell>
  );
}

// 📅 C3 day chips
function dayKey(ms: number): string {
  if (!ms) return "";
  const d = new Date(ms);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

function dayLabel(ms: number): string {
  const now = Date.now();
  const k = dayKey(ms);
  if (k === dayKey(now)) return "Today";
  if (k === dayKey(now - 86_400_000)) return "Yesterday";
  return new Date(ms).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

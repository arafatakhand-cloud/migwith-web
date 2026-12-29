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
  deleteDoc,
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
} from "../../../lib/cloud";
import { getDownloadURL, ref as storageRef, uploadBytes } from "firebase/storage";
import { r2Upload } from "../../../lib/r2Upload";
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
import { addOpenChat, removeOpenChat } from "../../../lib/openChats";
import { chatClearedAt, deleteChat, setChatClearedAt } from "../../../lib/chatDelete";
import { DeleteChatAsk } from "../../_components/night/DeleteChat";
import { ReactionShakeEmoji } from "../../_components/ReactionShakeEmoji";
import { chatPx, useChatTextSize } from "../../../lib/chatTextSize";
import { GiftImg } from "../../_components/GiftImg";
import { openReport } from "../../_components/ReportDialog";
import { VoiceRecorder } from "../../_components/VoiceRecorder";
import { NightAvatar, NightIcon, NightRound, NIGHT_PRIMARY, NIGHT_SECONDARY } from "../../_components/night/parts";
import type { NightIconName } from "../../../lib/nightIcons";
import { useSenderColors } from "../../../lib/senderColors";
import { saveBlockedNames, watchBlockedBy, watchBlockedNames } from "../../../lib/blocks";
import { ZoomImageViewer } from "../../_components/ImageViewer";
import { StickerImg } from "../../_components/StickerImg";
import { PhotoEditor } from "../../_components/PhotoEditor";
import { MediaChooser } from "../../_components/MediaChooser";
import { MORE_REACTIONS, QUICK_REACTIONS } from "../../../lib/reactions";

// 🌙 1:1 chat, like the app's MaPrivateChatPage (Night design): mine blue-violet,
// theirs a plain card, tap a message to reply, long-press for reactions, the ＋
// menu (photo, file, gift, credit, profile, clear, block, report, close) and
// voice messages.

type PrivateMessage = {
  id: string;
  from: string;
  text: string;
  type: string;
  giftName: string;
  giftIcon: string;
  giftMessage: string;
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

export default function PrivateChatPage() {
  const params = useParams<{ username: string }>();
  const friend = decodeURIComponent(params.username).trim();
  const router = useRouter();
  const { user, username, loading } = useCurrentUser();
  // Emotes the same size as in room chat (Settings → Chat text size), like the app.
  const emoteFontPx = chatPx(useChatTextSize());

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
  const [friendVip, setFriendVip] = useState(false);
  // ✍️ "typing…" (private_typing/{chatId}__{uid}, like the app)
  const [partnerTyping, setPartnerTyping] = useState(false);
  const typingWrote = useRef(0);
  useSenderColors(friend ? [friend] : []); // their photo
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
  const [askDelete, setAskDelete] = useState(false);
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
    setClearedAt(chatClearedAt(chatId));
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
          giftMessage: String(d.get("giftMessage") || ""),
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
    return onSnapshot(query(collection(db, "profiles"), where("username", "==", friend), limit(1)), (snap) => {
      setFriendLastActive(toMillis(snap.docs[0]?.get("lastActiveAt", { serverTimestamps: "estimate" })));
      setFriendVip(Number(snap.docs[0]?.get("vipBadgeUntil") || 0) > Date.now());
    });
  }, [user, friend]);

  // ✍️ their "typing" note, fresh for 3 seconds (like the app)
  useEffect(() => {
    if (!user || !chatId || !username || self || lockedOut !== false) return;
    const me = username.toLowerCase();
    let stamps: [string, number][] = [];
    const off = onSnapshot(
      query(collection(db, "private_typing"), where("chatId", "==", chatId)),
      (snap) => {
        stamps = snap.docs.map((d) => [String(d.get("username") || ""), toMillis(d.get("at", { serverTimestamps: "estimate" })) || Date.now()]);
      },
      () => {}
    );
    const t = window.setInterval(() => setPartnerTyping(stamps.some(([name, at]) => name !== me && at > Date.now() - 3000)), 500);
    return () => {
      off();
      window.clearInterval(t);
      setPartnerTyping(false);
    };
  }, [user, chatId, username, self, lockedOut]);

  // …and mine: written at most every 2 seconds, removed on send and on leaving
  const markTyping = () => {
    const uid = user?.uid;
    if (!uid || !chatId || !username || self || blocked || blockedMe || lockedOut !== false) return;
    if (Date.now() - typingWrote.current < 2000) return;
    typingWrote.current = Date.now();
    setDoc(doc(db, "private_typing", `${chatId}__${uid}`), { chatId, uid, username: username.toLowerCase(), at: serverTimestamp() }).catch(() => {});
  };
  const clearTyping = () => {
    if (!typingWrote.current || !user || !chatId) return;
    typingWrote.current = 0;
    deleteDoc(doc(db, "private_typing", `${chatId}__${user.uid}`)).catch(() => {});
  };
  const clearTypingRef = useRef(clearTyping);
  clearTypingRef.current = clearTyping;
  useEffect(() => () => clearTypingRef.current(), [chatId]);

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
  useLayoutEffect(scrollToBottom, [visible.length, lastId, partnerTyping]);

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
    el.style.height = `${Math.min(el.scrollHeight, 84)}px`;
  }, [text]);

  const base = () => ({ chatId, fromUsername: username, fromUid: user?.uid || "", toUsername: friend, read: false, createdAt: serverTimestamp() });

  const send = async () => {
    const clean = text.trim();
    if ((!clean && !pendingPhoto) || !user || !username) return;
    clearTyping();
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
      // ☁️ R2 first; a type R2 does not take goes to Firebase Storage
      let url = await r2Upload("private_file", file, file.type || "application/octet-stream");
      if (!url) {
        const r = storageRef(storage, `private_files/${storageSafeSegment(chatId)}/${objectName}`);
        await uploadBytes(r, file, { contentType: file.type || "application/octet-stream" });
        url = await getDownloadURL(r);
      }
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
    let url = await r2Upload("private_audio", audio, type);
    if (!url) {
      const r = storageRef(storage, `private_files/${storageSafeSegment(chatId)}/voice_${crypto.randomUUID()}.${ext}`);
      await uploadBytes(r, audio, { contentType: type });
      url = await getDownloadURL(r);
    }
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
    setChatClearedAt(chatId, latest);
  };

  // ← / Close Chat: really go back to where the chat was opened from, so the
  // phone's back gesture can't bring the chat up again; opened directly (a
  // link, a notification) → the Messages list in its place.
  const leaveChat = () => {
    const prev = previousPath();
    if (prev && !prev.startsWith("/chat/")) router.back();
    else router.replace("/messages");
  };
  // 🚪 ＋ → Close Chat: the tab goes away too (← only goes back; the tab stays, like the app)
  const closeChat = () => {
    if (user && friend) removeOpenChat(user.uid, friend);
    leaveChat();
  };

  const waiting = (
    <PageShell light pale bottomNav={false}>
      <div data-night="" className="nt min-h-[calc(100dvh-57px)] bg-[var(--nt-night)]">
        <p className="py-20 text-center text-sm text-[var(--nt-muted)]">Loading…</p>
      </div>
    </PageShell>
  );
  if (loading || !user) return waiting;

  // 🤝 Friends only: no chat at all with someone who is not my friend.
  if (!self && lockedOut !== false) {
    if (lockedOut === null) return waiting;
    return (
      <PageShell light pale bottomNav={false}>
        <div data-night="" data-nodark="" className="nt min-h-[calc(100dvh-57px)] bg-[var(--nt-night)]">
          <div className="mx-auto flex max-w-[520px] flex-col items-center px-[18px] py-3 text-center">
            <div className="flex w-full items-center justify-between">
              <NightRound icon="back" label="Back" onClick={leaveChat} />
              {/* its tab can be closed here too (the ＋ menu isn't on this page) */}
              <button type="button" onClick={closeChat} className={`${NIGHT_SECONDARY} h-10 gap-2 px-4 text-[14px]`}>
                <NightIcon name="close" size={15} />
                Close chat
              </button>
            </div>
            <span className="mt-20">
              <NightAvatar name={friend} size={84} />
            </span>
            <p data-notranslate="" className="nt-display mt-4 max-w-full truncate text-[21px] font-bold">{friend}</p>
            <p className="mt-2 text-[15px] text-[var(--nt-soft)]">{lockedChatText(friend).replace(/^🔒\s*/, "")}</p>
            <Link href={`/profile/${encodeURIComponent(friend)}`} className={`${NIGHT_PRIMARY} mt-5 h-11 px-6 text-[14.5px]`}>
              Profile · Add Friend
            </Link>
          </div>
        </div>
      </PageShell>
    );
  }

  const status = lastSeenLabel(Math.max(friendLastActive, friendLiveAt[friend.toLowerCase()] || 0));
  const online = status === "Online";
  const menu: [NightIconName, string, () => void, boolean?][] = [
    ["photo", "Photo or video", () => (lockedOut ? setError(lockedChatText(friend)) : setMediaOpen(true))],
    ["clip", "Send File", () => (lockedOut ? setError(lockedChatText(friend)) : fileRef.current?.click())],
    ...(self ? [] : [["gift", "Gift Store", () => (lockedOut ? setError(lockedChatText(friend)) : setGiftOpen(true))] as [NightIconName, string, () => void]]),
    ["wallet", "Send Credit", () => router.push(`/wallet?to=${encodeURIComponent(friend)}`)],
    ["user", "View Profile", () => router.push(`/profile/${encodeURIComponent(friend)}`)],
    ["eraser", "Clear Chat", clearChat],
    ["trash", "Delete Chat", () => setAskDelete(true), true],
    ["ban", blocked ? `Unblock ${friend}` : `Block ${friend}`, () => setBlock(!blocked)],
    ["flag", `Report ${friend}`, () => openReport({ kind: "user", targetUsername: friend })],
    ["logout", "Close Chat", closeChat, true],
  ];

  const copy = (id: string, words: string) => {
    const done = () => {
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId(null);
        setPickerFor(null);
      }, 900);
    };
    const fallback = () => {
      const ta = document.createElement("textarea");
      ta.value = words;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand("copy"); } catch { /* not allowed */ }
      ta.remove();
      done();
    };
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(words).then(done, fallback);
    else fallback();
  };

  const dayNote = (ms: number) => (
    <div className="flex w-full justify-center py-2">
      <span className="rounded-full bg-[var(--nt-surface)] px-[13px] py-[5px] text-[12.5px] font-medium text-[var(--nt-muted)]">{dayLabel(ms)}</span>
    </div>
  );
  const tool = "flex h-7 w-7 shrink-0 items-center justify-center rounded-full";

  return (
    <PageShell light pale bottomNav={false}>
      <div data-night="" className="nt nt-talk mx-auto flex h-screen-minus-bar max-w-[520px] flex-col">
        <div data-nodark="" className="flex min-h-0 flex-1 flex-col">
          {/* header */}
          <div className="flex items-center gap-2.5 px-[14px] py-[9px]">
            <NightRound icon="back" label="Back" onClick={leaveChat} />
            <Link href={`/profile/${encodeURIComponent(friend)}`} className="flex min-w-0 flex-1 items-center gap-2.5 rounded-2xl">
              <span className="relative block shrink-0">
                <NightAvatar name={friend} size={44} />
                {online && <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-[var(--nt-night)] bg-[#22C98A]" />}
              </span>
              <span className="min-w-0">
                <span className="flex items-center gap-1.5">
                  <span data-notranslate="" className="truncate text-[16.5px] font-semibold">{friend || "Chat"}</span>
                  {friendVip && (
                    <span className="flex h-[18px] shrink-0 items-center rounded-full bg-gradient-to-r from-[#FFE08A] to-[#FFC23D] px-[7px] text-[10.5px] font-bold text-[#5A3A00]">VIP</span>
                  )}
                </span>
                <span className={`block truncate text-[13px] font-medium ${partnerTyping || online ? "text-[var(--nt-green)]" : "text-[var(--nt-muted)]"}`}>
                  {partnerTyping ? "typing…" : status}
                </span>
              </span>
            </Link>
            {callsOn && !self && !blocked && !blockedMe && user && username && (
              <NightRound icon="phone" label={`Call ${friend}`} onClick={() => void startCall({ uid: user.uid, username }, friend)} />
            )}
          </div>

          {/* Messages */}
          <div
            ref={listRef}
            data-notranslate=""
            onLoadCapture={scrollToBottom}
            onScroll={(e) => {
              const el = e.currentTarget;
              stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
            }}
            className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-x-none px-[14px] py-3"
          >
            {/* a short chat sits at the bottom, like the app */}
            <div className="flex min-h-full flex-col justify-end gap-2">
              {visible.length === 0 && <p className="mb-auto pt-10 text-center text-[15px] font-medium text-[var(--nt-muted)]">Say hi to {friend}</p>}
              {visible.map((m, i) => {
                const mine = m.from.toLowerCase() === username.toLowerCase();
                // 📅 "Today" / "Yesterday" / "12 Nov 2026" when the day changes
                const day = dayKey(m.createdAtMs);
                const showDay = day !== "" && day !== dayKey(visible[i - 1]?.createdAtMs ?? 0);
                // 😂 only 1–3 emojis (no words): animated, without a bubble
                const emojis = (!m.type || m.type === "text") && !m.text.startsWith("↩ ") ? emojiOnly(m.text) : null;
                // 🖼 a photo / sticker / gift alone: no bubble, just the thing
                const bare = (!!m.imageUrl && ((m.type === "image" && !m.caption) || m.type === "sticker")) || m.type === "gift" || !!emojis;
                const label = mine ? "You" : friend;
                let quote: string | null = null;
                let body = m.text;
                if (body.startsWith("↩ ") && body.includes("\n")) {
                  quote = body.slice(2, body.indexOf("\n"));
                  body = body.slice(body.indexOf("\n") + 1);
                }
                const white = mine && !bare;
                const sub = white ? "text-white/80" : "text-[var(--nt-muted)]";
                const tile = white ? "bg-white/20 text-white" : "bg-[var(--nt-raise)] text-[var(--nt-ink)]";
                // 📞 a call line ("📞 Audio call · 3:24" / "📞 Missed audio call"), in the middle
                if (m.type === "call") {
                  const missed = /missed|declined/i.test(m.text);
                  return (
                    <div key={m.id} className="flex flex-col items-center">
                      {showDay && dayNote(m.createdAtMs)}
                      <button
                        type="button"
                        onClick={() => user && username && !self && void startCall({ uid: user.uid, username }, friend)}
                        className="flex items-center gap-2.5 rounded-[18px] border border-[var(--nt-line)] bg-[var(--nt-surface)] px-3.5 py-2 text-left"
                      >
                        <span className={`flex h-8 w-8 items-center justify-center rounded-full bg-[var(--nt-raise)] ${missed ? "text-[var(--nt-error)]" : "text-[var(--nt-green)]"}`}>
                          <NightIcon name="phone" size={16} />
                        </span>
                        <span>
                          <span className={`block text-[13.5px] font-medium ${missed ? "text-[var(--nt-error)]" : ""}`}>{m.text.replace(/^📞\s*/, "")}</span>
                          <span className="block text-[11.5px] text-[var(--nt-muted)]">
                            {timeLabel(m.createdAtMs || Date.now())}
                            {missed && !mine ? " · tap to call back" : ""}
                          </span>
                        </span>
                      </button>
                    </div>
                  );
                }
                const giftImage = m.type === "gift" ? giftImages.get((m.giftName || m.text).toLowerCase()) : "";
                const giftName = m.giftName || m.text;
                const copyWords = (m.type === "image" ? m.caption : m.type === "voice" || m.type === "file" ? "" : body).trim();
                return (
                  <div key={m.id} className={`flex flex-col ${mine ? "items-end" : "items-start"}`}>
                    {showDay && dayNote(m.createdAtMs)}
                    {pickerFor === m.id && moreFor === m.id && (
                      <div className="mb-1 grid grid-cols-8 gap-0.5 rounded-[20px] border border-[var(--nt-line)] bg-[var(--nt-raise)] p-1.5">
                        {MORE_REACTIONS.map((e) => (
                          <button
                            key={e}
                            type="button"
                            onClick={() => {
                              react(m, e);
                              setPickerFor(null);
                            }}
                            className={`flex h-[30px] w-[30px] items-center justify-center rounded-full text-[19px] ${m.reactions[e]?.includes(user.uid) ? "bg-[#3D7BFF]/40" : ""}`}
                          >
                            {e}
                          </button>
                        ))}
                      </div>
                    )}
                    {pickerFor === m.id && (
                      <div className="no-scrollbar mb-1.5 flex max-w-full items-center gap-[9px] overflow-x-auto rounded-full border border-[var(--nt-line)] bg-[var(--nt-raise)] px-3 py-[7px]">
                        {REACTIONS.map((e) => (
                          <button
                            key={e}
                            type="button"
                            onClick={() => {
                              react(m, e);
                              setPickerFor(null);
                            }}
                            className={`shrink-0 text-[20px] leading-none ${m.reactions[e]?.includes(user.uid) ? "rounded-full bg-[#3D7BFF]/40 p-[3px]" : ""}`}
                          >
                            {e}
                          </button>
                        ))}
                        <button type="button" aria-label="More reactions" onClick={() => setMoreFor((v) => (v === m.id ? null : m.id))} className={`${tool} bg-[var(--nt-line)]`}>
                          <NightIcon name={moreFor === m.id ? "close" : "plus"} size={14} />
                        </button>
                        <button
                          type="button"
                          aria-label="Reply"
                          title="Reply"
                          onClick={() => {
                            startReply(label, body);
                            setPickerFor(null);
                          }}
                          className={tool}
                        >
                          <NightIcon name="reply" size={18} />
                        </button>
                        {copyWords !== "" && (
                          <button type="button" aria-label="Copy" title="Copy" onClick={() => copy(m.id, copyWords)} className={tool}>
                            <NightIcon name={copiedId === m.id ? "check" : "copy"} size={18} />
                          </button>
                        )}
                        {!mine && (
                          <button
                            type="button"
                            aria-label="Report"
                            title="Report"
                            onClick={() => {
                              setPickerFor(null);
                              openReport({
                                kind: "private_message",
                                targetUsername: friend,
                                messageId: m.id,
                                preview: m.type === "image" ? "📷 Photo" : m.type === "file" ? "📎 File" : body.slice(0, 200),
                              });
                            }}
                            className={`${tool} text-[var(--nt-error)]`}
                          >
                            <NightIcon name="flag" size={18} />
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
                        if (m.type !== "image" && m.type !== "file" && m.type !== "gift") startReply(label, body);
                      }}
                      className={`cursor-pointer select-none ${
                        bare
                          ? "max-w-[300px]"
                          : mine
                            ? "max-w-[288px] rounded-[20px] rounded-tr-[6px] bg-gradient-to-br from-[#3D7BFF] to-[#8B5CFF] px-3.5 py-2.5 text-white"
                            : "max-w-[288px] rounded-[20px] rounded-tl-[6px] border border-[var(--nt-line)] bg-[var(--nt-surface)] px-3.5 py-2.5"
                      }`}
                    >
                      {quote && (
                        <p className={`mb-1.5 line-clamp-2 rounded-lg px-2 py-[5px] text-[12px] ${mine ? "bg-white/20 text-white/90" : "bg-[var(--nt-raise)]"}`}>{quote}</p>
                      )}
                      {m.type === "image" && m.imageUrl ? (
                        <>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={m.imageUrl}
                            alt="Photo"
                            loading="lazy"
                            onClick={(e) => {
                              e.stopPropagation();
                              setViewImage(m.imageUrl);
                            }}
                            className="max-h-64 max-w-full rounded-[18px]"
                          />
                          {/* ✍️ the words sent with the photo */}
                          {m.caption && <p className="mt-1 whitespace-pre-wrap break-words text-[14px]">{withEmotes(m.caption, 16)}</p>}
                        </>
                      ) : m.type === "sticker" && m.imageUrl ? (
                        <StickerImg url={m.imageUrl} className="h-28 w-28 object-contain" />
                      ) : m.type === "voice" && m.audioUrl ? (
                        <div className="flex items-center gap-2 py-0.5" onClick={(e) => e.stopPropagation()}>
                          <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${tile}`}>
                            <NightIcon name="mic" size={16} />
                          </span>
                          <audio controls preload="metadata" src={m.audioUrl} className="h-9 w-[200px] max-w-full" />
                          {m.durationSec > 0 && <span className={`text-[11px] font-bold ${sub}`}>{m.durationSec}s</span>}
                        </div>
                      ) : m.type === "file" ? (
                        <a href={m.fileUrl || undefined} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className="flex items-center gap-2.5 py-0.5">
                          <span className={`flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full ${tile}`}>
                            <NightIcon name="clip" size={18} />
                          </span>
                          <span className="min-w-0 max-w-[170px]">
                            <span className="line-clamp-2 break-all text-[14px] font-semibold">{m.fileName || m.text.replace(/^📎 /, "")}</span>
                            <span className={`block text-[11px] ${sub}`}>{m.fileSize >= 0 ? `${formatBytes(m.fileSize)} · Tap to open` : "Tap to open"}</span>
                          </span>
                        </a>
                      ) : m.type === "gift" ? (
                        // 🎁 the gift card, with "Thank" on one that came to me
                        <div className="flex items-center gap-[11px] rounded-[20px] border border-[#FF7A1A]/45 p-2.5" style={{ background: "linear-gradient(135deg, rgba(255,122,26,.22), rgba(255,77,125,.2)), var(--nt-surface)" }}>
                          <span className="flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-[14px] bg-gradient-to-br from-[#FF9A3D] to-[#FF4D7D] text-[25px] text-white">
                            {giftImage ? (
                              <GiftImg src={giftImage} fallback={m.giftIcon || "🎁"} className="h-9 w-9 object-contain" />
                            ) : m.giftIcon ? (
                              m.giftIcon
                            ) : (
                              <NightIcon name="gift" size={24} />
                            )}
                          </span>
                          <span className="min-w-0">
                            <span className="line-clamp-2 text-[14.5px] font-semibold">{mine ? `You sent ${giftName}` : `${friend} sent you ${giftName}`}</span>
                            <span className="line-clamp-2 text-[12.5px] text-[var(--nt-soft)]">{m.giftMessage || (mine ? `To ${friend}` : "A gift for you")}</span>
                          </span>
                          {!mine && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setText(`Thank you for the ${giftName}!`);
                                window.setTimeout(() => inputRef.current?.focus(), 0);
                              }}
                              className={`${NIGHT_SECONDARY} h-9 px-3.5 text-[13.5px]`}
                            >
                              Thank
                            </button>
                          )}
                        </div>
                      ) : emojis ? (
                        <span className="inline-flex gap-0.5">
                          {emojis.map((e, k) => (
                            // 🔊 a message that just came in (or I just sent) plays its sound once
                            <AnimatedEmoji key={k} emoji={e} size={25} soundKey={k === 0 && (!m.createdAtMs || Date.now() - m.createdAtMs < 15000) ? m.id : undefined} />
                          ))}
                        </span>
                      ) : (
                        <p className="whitespace-pre-wrap break-words text-[15px] leading-[21px]">{withEmotes(body, emoteFontPx)}</p>
                      )}
                    </div>
                    {m.createdAtMs > 0 && (
                      <p className="px-1.5 pt-[3px] text-[11.5px] text-[var(--nt-muted)]">
                        {timeLabel(m.createdAtMs)}
                        {mine && m.read ? " · Seen" : ""}
                      </p>
                    )}
                    {Object.keys(m.reactions).length > 0 && (
                      <div className="flex gap-1 px-1.5 py-0.5">
                        {Object.entries(m.reactions).map(([e, uids]) => (
                          <button
                            key={e}
                            type="button"
                            onClick={() => react(m, e)}
                            className={`rounded-full border bg-[var(--nt-raise)] px-2 py-[3px] text-[12px] font-semibold text-[var(--nt-soft)] ${uids.includes(user.uid) ? "border-[#3D7BFF]" : "border-[var(--nt-line)]"}`}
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
              {partnerTyping && (
                <div aria-label={`${friend} is typing`} className="flex w-fit gap-1 rounded-[20px] rounded-tl-[6px] border border-[var(--nt-line)] bg-[var(--nt-surface)] px-4 pb-3 pt-4">
                  {[0, 1, 2].map((i) => (
                    <span key={i} className="nt-dot" style={{ animationDelay: `${i * 0.15}s` }} />
                  ))}
                </div>
              )}
            </div>
          </div>

          {blockedMe && !blocked && <p className="bg-[var(--nt-surface)] px-3.5 py-2 text-[13.5px] font-medium text-[var(--nt-soft)]">You can&apos;t message {friend}.</p>}
          {lockedOut && !blocked && !blockedMe && <p className="bg-[var(--nt-surface)] px-3.5 py-2 text-[13px] font-semibold text-[var(--nt-soft)]">{lockedChatText(friend)}</p>}
          {blocked && (
            <div className="flex items-center gap-2 bg-[var(--nt-surface)] px-3.5 py-2 text-[13px] text-[var(--nt-soft)]">
              <span className="flex-1">You blocked {friend}. Their messages are hidden.</span>
              <button type="button" onClick={() => setBlock(false)} className={`${NIGHT_SECONDARY} h-8 px-3 text-[12.5px]`}>
                Unblock
              </button>
            </div>
          )}
          {error && <p className="px-3.5 py-1 text-[12px] text-[var(--nt-error)]">{error}</p>}
          {reply && (
            <div className="flex items-center bg-[var(--nt-surface)] py-1 pl-4 pr-2">
              <NightIcon name="reply" size={17} className="text-[var(--nt-link)]" />
              <div className="min-w-0 flex-1 pl-2.5">
                <p className="truncate text-[12.5px] font-semibold text-[var(--nt-link)]">Replying to {reply.label}</p>
                <p className="truncate text-[13px] text-[var(--nt-soft)]">{reply.snippet}</p>
              </div>
              <button type="button" onClick={() => setReply(null)} aria-label="Cancel reply" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--nt-muted)]">
                <NightIcon name="close" size={17} />
              </button>
            </div>
          )}
          {uploading && <p className="px-4 py-1 text-[12.5px] text-[var(--nt-muted)]">Sending…</p>}
          {/* 🖼 the waiting photo, above the bar: ✕ removes it, Edit edits it */}
          {pendingPhoto && (
            <div className="flex items-center px-3.5 pb-2 pt-1.5">
              <span className="relative shrink-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={pendingSrc} alt="Photo to send" className="h-16 w-16 rounded-xl object-cover shadow-md" />
                <button
                  type="button"
                  onClick={() => setPendingPhoto(null)}
                  aria-label="Remove photo"
                  className="absolute -right-1.5 -top-1.5 flex h-[22px] w-[22px] items-center justify-center rounded-full bg-[#0F0C26] text-white"
                >
                  <NightIcon name="close" size={12} stroke={2.4} />
                </button>
              </span>
              <span className="pl-3">
                <span className="block text-[13px] font-medium text-[var(--nt-soft)]">
                  1 photo
                  {pendingPhoto.type !== "image/gif" && (
                    <>
                      {" · "}
                      <button type="button" onClick={() => (setEditingPhoto(pendingPhoto), setPendingPhoto(null))} className="font-semibold text-[var(--nt-link)]">
                        Edit
                      </button>
                    </>
                  )}
                </span>
                <span className="block text-[12.5px] text-[var(--nt-muted)]">Write something if you like, then send.</span>
              </span>
            </div>
          )}

          {/* ＋ menu, then the message box with 🙂 and send / mic inside */}
          <div className="flex items-end gap-2 px-3 pb-[9px] pt-1.5">
            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                aria-label="Menu"
                aria-expanded={menuOpen}
                className="flex h-[46px] w-[46px] items-center justify-center rounded-full border border-[var(--nt-line)] bg-[var(--nt-surface)] transition active:scale-95"
              >
                <NightIcon name={menuOpen ? "close" : "plus"} size={20} />
              </button>
              {menuOpen && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setMenuOpen(false)} />
                  <div className="absolute bottom-[56px] left-0 z-40 max-h-[60dvh] w-[232px] overflow-y-auto rounded-[22px] border border-[var(--nt-line)] bg-[var(--nt-raise)] p-1.5 shadow-2xl">
                    {menu.map(([icon, words, act, danger]) => (
                      <button
                        key={words}
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          act();
                        }}
                        className={`flex w-full items-center gap-[13px] rounded-[14px] px-3 py-[11px] text-left text-[14.5px] font-medium ${danger ? "text-[var(--nt-error)]" : ""}`}
                      >
                        <NightIcon name={icon} size={19} className={danger ? "" : "text-[var(--nt-soft)]"} />
                        <span className="min-w-0 truncate">{words}</span>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
            <div
              className={`flex min-h-[46px] min-w-0 flex-1 items-center rounded-[23px] border bg-[var(--nt-surface)] pr-1 ${voiceActive ? "border-[var(--nt-error)]" : "border-[var(--nt-line)]"}`}
            >
              {!voiceActive && (
                <>
                  {/* 🙂 the box shows emotes as pictures (EmoteEditor); Enter sends. */}
                  <EmoteEditor
                    ref={inputRef}
                    value={text}
                    onChange={(v) => {
                      const next = v.replace(/\u200B/g, "").replace(/\r/g, "").slice(0, 2000);
                      setText(next);
                      if (next.trim()) markTyping();
                    }}
                    newLineOnEnter
                    // 🖼 a GIF / sticker from the keyboard (or a pasted picture) → the same as a photo
                    onImage={(f) => setPendingPhoto(f)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        send();
                      }
                    }}
                    placeholder={`Message ${friend}`}
                    className="my-3 h-5 min-w-0 flex-1 resize-none overflow-y-auto bg-transparent pl-4 pr-1 text-[15px] leading-5 outline-none"
                  />
                  <span className="flex h-[44px] shrink-0 items-center self-end">
                    <EmojiPicker inputRef={inputRef} value={text} onChange={setText} inline night dockTo={emoteSlot} onSticker={sendSticker} />
                  </span>
                </>
              )}
              <span className={`flex shrink-0 items-center ${voiceActive ? "min-w-0 flex-1" : "h-[44px] self-end"}`}>
                {!voiceActive && (text.trim() || pendingPhoto) ? (
                  <button
                    type="button"
                    onPointerDown={(e) => e.preventDefault()}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={send}
                    aria-label="Send"
                    className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#3D7BFF] to-[#8B5CFF] text-white active:scale-95"
                  >
                    <NightIcon name="send" size={18} />
                  </button>
                ) : (
                  <VoiceRecorder disabled={self || blocked || blockedMe || uploading} onSend={sendVoice} onError={setError} onActive={setVoiceActive} />
                )}
              </span>
            </div>
          </div>
          <div className="pb-safe" />
        </div>
        <div ref={setEmoteSlot} />
      </div>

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
      {askDelete && (
        <DeleteChatAsk
          friend={friend}
          onNo={() => setAskDelete(false)}
          onYes={() => {
            const latest = messages.reduce((a, m) => Math.max(a, m.createdAtMs), 0);
            if (user) deleteChat(user.uid, username, friend, latest);
            setClearedAt((c) => Math.max(c, latest));
            setAskDelete(false);
            leaveChat();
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

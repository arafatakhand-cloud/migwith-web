"use client";

// 🌙 Chats tab → Chats (who I talked to, newest first) and Rooms (my open rooms),
// like the app's NightChatsPage.
import { useEffect, useState } from "react";
import Link from "next/link";
import { collection, getCountFromServer, getDocs, limit, orderBy, query, Timestamp, where } from "../../../lib/cloud";
import { db } from "../../../lib/firebase";
import { useSession } from "../AppSession";
import { useFriendRequests } from "../../../lib/friends";
import { useFriendInfo } from "../../../lib/friendInfo";
import { chatHref, privateChatId, useUnreadChats } from "../../../lib/privateChat";
import { useOpenChats } from "../../../lib/openChats";
import { useOpenRooms } from "../../../lib/openRooms";
import { chatsSeeded, readRecentChats, rememberRecentChats, setChatsSeeded } from "../../../lib/recentChats";
import { useMessagesPart } from "../../../lib/chatPart";
import { chatClearedAt, deleteChat } from "../../../lib/chatDelete";
import { useHold } from "../../../lib/useHold";
import { DeleteChatAsk, DeleteChatSheet } from "./DeleteChat";
import { useSenderColors } from "../../../lib/senderColors";
import { ROOM_PRESENCE_STALE_MS, roomHref, roomListName } from "../../../lib/rooms";
import { ChatsHead } from "./ChatsHead";
import { nightAgo } from "./AskRows";
import { NIGHT_PRIMARY, NightAvatar, NightCount, NightEmpty, NightPersonRow, presenceColor } from "./parts";

type Line = { text: string; at: number; mine: boolean };
// the last line of each chat (lower-case name), kept while the site is open
const lines: Record<string, Line> = {};

async function lastLine(me: string, friend: string, after = 0): Promise<Line | null> {
  const snap = await getDocs(query(collection(db, "private_messages"), where("chatId", "==", privateChatId(me, friend)), orderBy("createdAt", "desc"), limit(1))).catch(() => null);
  const d = snap?.docs[0];
  if (!d) return null;
  const at = d.get("createdAt")?.toMillis?.() ?? 0;
  if (after > 0 && at <= after) return null; // cleared on this browser
  const words = String(d.get("text") || d.get("message") || "").replace(/\s+/g, " ").trim();
  return {
    text: words || (d.get("imageUrl") ? "📷 Photo" : "New message"),
    at,
    mine: String(d.get("fromUsername") || "").toLowerCase() === me.toLowerCase(),
  };
}

export function NightChats() {
  const { user, username, badges } = useSession();
  const uid = user?.uid;
  const part = useMessagesPart();
  const fr = useFriendRequests(username);
  const friends = useFriendInfo(uid, fr.friends);
  const unread = useUnreadChats(username);
  const openChats = useOpenChats(uid);
  const [searching, setSearching] = useState(false);
  const [find, setFind] = useState("");
  const [, setTick] = useState(0);
  const redraw = () => setTick((t) => t + 1);
  // press and hold a chat → "Delete chat" → asked once more
  const [held, setHeld] = useState("");
  const [deleting, setDeleting] = useState("");
  const hold = useHold(setHeld);

  const seenName = new Set<string>();
  const names = [...unread.map((u) => u.from), ...openChats, ...(uid ? readRecentChats(uid) : [])].filter(
    (n) => n && n.toLowerCase() !== username.toLowerCase() && !seenName.has(n.toLowerCase()) && !!seenName.add(n.toLowerCase())
  );
  const namesKey = names.map((n) => n.toLowerCase()).sort().join("|");

  // the last line of every chat in the list, read again each time the page opens
  useEffect(() => {
    if (!username) return;
    let gone = false;
    names
      .filter((n) => !unread.some((u) => u.from.toLowerCase() === n.toLowerCase()))
      .forEach((n) => {
        const cleared = chatClearedAt(privateChatId(username, n));
        lastLine(username, n, cleared).then((l) => {
          if (gone) return;
          if (l) lines[n.toLowerCase()] = l;
          else if (cleared > 0 && (lines[n.toLowerCase()]?.at ?? 0) <= cleared) delete lines[n.toLowerCase()];
          else return;
          redraw();
        });
      });
    return () => {
      gone = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [username, namesKey]);

  // the first time on this browser: which friends did I already talk to?
  const friendsKey = fr.friends.join("|");
  useEffect(() => {
    if (!uid || !username || !fr.friendsLoaded || !fr.friends.length || chatsSeeded(uid)) return;
    setChatsSeeded(uid);
    Promise.all(
      fr.friends.slice(0, 40).map(async (f) => {
        const l = await lastLine(username, f, chatClearedAt(privateChatId(username, f)));
        if (l) lines[f.toLowerCase()] = l;
        return l ? { f, at: l.at } : null;
      })
    ).then((found) => {
      rememberRecentChats(uid, found.filter((x): x is { f: string; at: number } => !!x).sort((a, b) => b.at - a.at).map((x) => x.f));
      redraw();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, username, fr.friendsLoaded, friendsKey]);

  useSenderColors(names);
  const unreadOf = (n: string) => unread.find((u) => u.from.toLowerCase() === n.toLowerCase());
  const lineOf = (n: string): Line | undefined => {
    const u = unreadOf(n);
    const l = lines[n.toLowerCase()];
    return u && (!l || u.lastMs >= l.at) ? { text: u.last || "New message", at: u.lastMs, mine: false } : l;
  };
  const rows = [...names].sort((a, b) => Number(!!unreadOf(b)) - Number(!!unreadOf(a)) || (lineOf(b)?.at ?? 0) - (lineOf(a)?.at ?? 0));
  const info = (n: string) => friends.find((f) => f.name.toLowerCase() === n.toLowerCase());
  const q = find.trim().toLowerCase();
  // the search also finds friends I have no chat with yet
  const others = q ? fr.friends.filter((f) => !rows.some((r) => r.toLowerCase() === f.toLowerCase())).sort((a, b) => a.localeCompare(b)) : [];
  const shown = [...rows, ...others].filter((n) => !q || n.toLowerCase().includes(q));
  const onlineNow = friends.filter((f) => f.online).sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div data-night="" className="nt mx-auto min-h-dvh max-w-[520px] pb-6">
      <ChatsHead part={part} unread={badges.messages} asking={fr.incoming.length} searching={searching} onSearching={setSearching} find={find} onFind={setFind} hint="Search a name" />

      {part === "rooms" ? (
        <OpenRooms uid={uid} />
      ) : (
        <>
          {onlineNow.length > 0 && !searching && (
            <>
              <div className="no-scrollbar flex gap-3 overflow-x-auto px-[18px] pb-2.5" data-noswipe="">
                {onlineNow.map((f) => (
                  <Link key={f.name} href={chatHref(f.name)} className="w-[62px] shrink-0 text-center">
                    <span className="mx-auto flex h-[58px] w-[58px] items-center justify-center rounded-full border-2 border-[#22C98A]">
                      <NightAvatar name={f.name} size={50} photo={f.photo} />
                    </span>
                    <span data-notranslate className="mt-[5px] block truncate text-[12px] font-medium text-[var(--nt-soft)]">{f.name}</span>
                  </Link>
                ))}
              </div>
              <div className="mx-5 mb-1.5 h-px bg-[var(--nt-line)]" />
            </>
          )}
          {shown.map((n) => {
            const count = unreadOf(n)?.count || 0;
            const line = lineOf(n);
            const f = info(n);
            return (
              <div key={n.toLowerCase()} {...(rows.includes(n) ? hold(n) : {})}>
              <NightPersonRow
                plain
                name={n}
                photo={f?.photo}
                dot={f?.online ? presenceColor(true, f.presence) : undefined}
                strong={count > 0}
                line={line ? (line.mine ? "You: " : "") + line.text : "Say hi 👋"}
                href={chatHref(n)}
                end={
                  <span className="flex shrink-0 flex-col items-end">
                    <span className={`text-[12px] font-medium ${count > 0 ? "text-[#FF7A1A]" : "text-[var(--nt-muted)]"}`}>{nightAgo(line?.at ?? 0)}</span>
                    <span className="mt-1 flex h-[19px]">
                      <NightCount n={count} />
                    </span>
                  </span>
                }
              />
              </div>
            );
          })}
          {q && shown.length === 0 && <p className="px-5 py-10 text-center text-[14.5px] text-[var(--nt-muted)]">No chat found.</p>}
          {!q && rows.length === 0 && (
            <NightEmpty title="No chats yet" text="Say hi to a friend and your chat shows up here.">
              <Link href="/friends" data-nodark="" className={`${NIGHT_PRIMARY} h-12 px-8 text-[15px]`}>Find friends</Link>
            </NightEmpty>
          )}
        </>
      )}

      {held && <DeleteChatSheet friend={held} onClose={() => setHeld("")} onDelete={() => { setDeleting(held); setHeld(""); }} />}
      {deleting && (
        <DeleteChatAsk
          friend={deleting}
          onNo={() => setDeleting("")}
          onYes={() => {
            const key = deleting.toLowerCase();
            if (uid) {
              // the newest message of this chat, so only what is there now gets hidden
              lastLine(username, deleting).then((l) => {
                deleteChat(uid, username, deleting, l?.at ?? lines[key]?.at ?? 0);
                delete lines[key];
                redraw();
              });
            }
            setDeleting("");
          }}
        />
      )}
    </div>
  );
}

/** The rooms I have open, with how many are in each. */
function OpenRooms({ uid }: { uid: string | undefined }) {
  const rooms = useOpenRooms(uid);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const key = rooms.join("|");
  useEffect(() => {
    rooms.forEach((r) => {
      getCountFromServer(query(collection(db, "room_presence", r, "users"), where("lastSeen", ">=", Timestamp.fromMillis(Date.now() - ROOM_PRESENCE_STALE_MS))))
        .then((c) => setCounts((m) => ({ ...m, [r]: c.data().count })))
        .catch(() => {});
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  if (!rooms.length) return <p className="px-5 py-10 text-center text-[14.5px] text-[var(--nt-muted)]">Rooms you have open show up here.</p>;
  return (
    <>
      {rooms.map((r) => {
        const title = roomListName(r);
        const n = counts[r] || 0;
        return (
          <Link key={r} href={roomHref(r)} className="flex items-center gap-[13px] px-5 py-2.5">
            <span className="min-w-0 flex-1">
              <span data-notranslate className="block truncate text-[16px] font-semibold">{title}</span>
              <span className="block truncate text-[13.5px] text-[var(--nt-muted)]">Open now</span>
            </span>
            <span className={`text-[12.5px] font-medium ${n > 0 ? "text-[var(--nt-soft)]" : "text-[var(--nt-muted)]"}`}>{n > 0 ? `${n} in room` : "Quiet"}</span>
          </Link>
        );
      })}
    </>
  );
}

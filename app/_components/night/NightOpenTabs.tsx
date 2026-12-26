"use client";

// 🌙 The open rooms and chats on a Night tab page (the app shows its tab strip there
// only while something is open, to go back to it). A dot = something new.
import Link from "next/link";
import { useSession } from "../AppSession";
import { CallTabPill } from "../CallTabPill";
import { useOpenRooms } from "../../../lib/openRooms";
import { useOpenChats } from "../../../lib/openChats";
import { roomHref, roomListName } from "../../../lib/rooms";
import { useRoomsGlow } from "../../../lib/roomGlowStore";
import { useUnreadBySender } from "../../../lib/privateChat";
import { NightIcon } from "./parts";

export function NightOpenTabs() {
  const { user, username } = useSession();
  const rooms = useOpenRooms(user?.uid);
  const chats = useOpenChats(user?.uid);
  const glow = useRoomsGlow();
  const unread = useUnreadBySender(username);
  const news = new Set(Object.entries(unread).filter(([, n]) => n > 0).map(([name]) => name.toLowerCase()));
  const tabs = [
    ...rooms.map((r) => ({ key: `r_${r}`, label: roomListName(r), icon: "room" as const, href: roomHref(r), dot: glow.has(r) })),
    ...chats.map((f) => ({ key: `c_${f}`, label: f, icon: "chat" as const, href: `/chat/${encodeURIComponent(f)}`, dot: news.has(f.toLowerCase()) })),
  ];
  return (
    <div className="nt no-scrollbar mx-auto flex max-w-[520px] items-center gap-[7px] overflow-x-auto border-b border-[var(--nt-line)] px-3 py-2 empty:hidden" data-noswipe="">
      <CallTabPill />
      {tabs.map((t) => (
        <Link
          key={t.key}
          href={t.href}
          className="flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-[var(--nt-line)] bg-[var(--nt-surface)] px-3 text-[13px] font-semibold text-[var(--nt-soft)] transition active:scale-95"
        >
          <NightIcon name={t.icon} size={15} />
          <span data-notranslate className="max-w-[120px] truncate">{t.label}</span>
          {t.dot && <span className="h-[7px] w-[7px] rounded-full bg-[#FF7A1A]" />}
        </Link>
      ))}
    </div>
  );
}

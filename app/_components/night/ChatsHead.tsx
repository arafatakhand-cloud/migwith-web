"use client";

// 🌙 The head of the Chats tab (the app's NightChatsPage / NightFriendsTab):
// "Chats", search, add friends, and the chips Chats · Friends · Requests · Rooms.
import { useRouter, usePathname } from "next/navigation";
import { setChatPart, type ChatPart } from "../../../lib/chatPart";
import { NightChip, NightIcon, NightRound } from "./parts";

export function ChatsHead({ part, unread, asking, searching, onSearching, find, onFind, hint }: {
  part: ChatPart;
  unread: number;
  asking: number;
  searching: boolean;
  onSearching: (v: boolean) => void;
  find: string;
  onFind: (v: string) => void;
  hint: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const open = (next: ChatPart) => {
    setChatPart(next);
    const href = next === "chats" || next === "rooms" ? "/messages" : "/";
    if (pathname !== href) router.push(href);
  };
  return (
    <>
      <div className="flex items-center gap-2.5 pb-3 pl-5 pr-[18px] pt-2.5">
        <h1 className="nt-display flex-1 text-[30px] font-extrabold leading-tight">Chats</h1>
        <NightRound icon={searching ? "close" : "search"} label={searching ? "Close search" : "Search"} onClick={() => (onSearching(!searching), onFind(""))} />
        <button
          type="button"
          data-nodark=""
          onClick={() => router.push("/friends")}
          aria-label="Add friends"
          title="Add friends"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#3D7BFF] to-[#8B5CFF] text-white transition active:scale-95"
        >
          <NightIcon name="userplus" size={20} />
        </button>
      </div>
      {searching && (
        <div className="mx-[18px] mb-3 flex h-12 items-center gap-2.5 rounded-full border-[1.5px] border-[#3D7BFF] bg-[var(--nt-surface)] px-4">
          <NightIcon name="search" size={18} className="text-[var(--nt-muted)]" />
          <input
            autoFocus
            value={find}
            onChange={(e) => onFind(e.target.value.slice(0, 40))}
            placeholder={hint}
            className="h-full min-w-0 flex-1 bg-transparent text-[15px] text-[var(--nt-ink)] outline-none placeholder:text-[var(--nt-muted)]"
          />
        </div>
      )}
      <div className="no-scrollbar flex gap-2 overflow-x-auto px-[18px] pb-3.5" data-noswipe="">
        <NightChip text={unread > 0 ? `Chats ${unread}` : "Chats"} on={part === "chats"} onClick={() => open("chats")} />
        <NightChip text="Friends" on={part === "friends"} onClick={() => open("friends")} />
        <NightChip text={asking > 0 ? `Requests ${asking}` : "Requests"} on={part === "asks"} onClick={() => open("asks")} />
        <NightChip text="Rooms" on={part === "rooms"} onClick={() => open("rooms")} />
      </div>
    </>
  );
}

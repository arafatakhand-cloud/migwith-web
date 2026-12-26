"use client";

// 🌙 Chats tab → Friends and Requests (the app's NightFriendsTab): Online, Away,
// Busy, Offline; a new message stands in for the status line; a tap on a photo
// opens the friend's card.
import { useState } from "react";
import Link from "next/link";
import { useSession } from "../AppSession";
import { InstallHint } from "../InstallHint";
import { useFriendRequests } from "../../../lib/friends";
import { useFriendInfo, type FriendInfo } from "../../../lib/friendInfo";
import { chatHref, useUnreadChats } from "../../../lib/privateChat";
import { useHomePart, setChatPart } from "../../../lib/chatPart";
import { useSenderColors } from "../../../lib/senderColors";
import { ChatsHead } from "./ChatsHead";
import { AskNote, AskRows, nightAgo, useAskActions } from "./AskRows";
import { NIGHT_PRIMARY, NIGHT_SECONDARY, NightAvatar, NightCount, NightEmpty, NightIcon, NightPersonRow, presenceColor } from "./parts";
import type { NightIconName } from "../../../lib/nightIcons";

const word = (f: FriendInfo) => (!f.online ? "Offline" : f.presence === "AWAY" ? "Away" : f.presence === "BUSY" ? "Busy" : "Online");
const GROUPS = [["Online", "text-[#17925F]"], ["Away", "text-[#B48A12]"], ["Busy", "text-[#E0445E]"], ["Offline", "text-[var(--nt-muted)]"]] as const;

export function NightFriends() {
  const { user, username, badges } = useSession();
  const part = useHomePart();
  const fr = useFriendRequests(username);
  const friends = useFriendInfo(user?.uid, fr.friends);
  const unreadChats = useUnreadChats(username);
  const act = useAskActions();
  useSenderColors([...fr.incoming.map((r) => r.from), ...fr.sent.map((r) => r.to)]); // their photos
  const [searching, setSearching] = useState(false);
  const [find, setFind] = useState("");
  const [card, setCard] = useState<FriendInfo | null>(null);

  const newsOf = (name: string) => unreadChats.find((u) => u.from.toLowerCase() === name.toLowerCase());
  const q = find.trim().toLowerCase();
  // whoever just wrote comes to the top of their group
  const shown = (q ? friends.filter((f) => f.name.toLowerCase().includes(q)) : part === "friends" ? friends : [])
    .slice()
    .sort((a, b) => (newsOf(b.name)?.lastMs ?? -1) - (newsOf(a.name)?.lastMs ?? -1) || a.name.localeCompare(b.name));
  const incoming = fr.incoming.map((r) => r.from);

  const invite = async () => {
    const url = window.location.origin;
    try {
      if (navigator.share) await navigator.share({ title: "miGlife", text: "Join me on miGlife!", url });
      else {
        await navigator.clipboard.writeText(url);
        window.alert("Link copied: " + url);
      }
    } catch {
      // share sheet closed
    }
  };

  return (
    <div data-night="" className="nt mx-auto min-h-dvh max-w-[520px] pb-6">
      <ChatsHead part={part} unread={badges.messages} asking={incoming.length} searching={searching} onSearching={setSearching} find={find} onFind={setFind} hint="Search your friends" />
      <AskNote act={act} />

      {part === "friends" && !searching && incoming.length > 0 && (
        <button type="button" onClick={() => setChatPart("asks")} className="mx-[18px] mb-1 flex w-[calc(100%-36px)] items-center gap-3 rounded-3xl border border-[var(--nt-line)] bg-[var(--nt-surface)] py-[13px] pl-4 pr-[13px] text-left">
          <span className="flex">
            {incoming.slice(0, 3).map((n, i) => (
              <span key={n} className={`rounded-full ring-2 ring-[var(--nt-surface)] ${i ? "-ml-3" : ""}`}>
                <NightAvatar name={n} size={34} />
              </span>
            ))}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[15.5px] font-semibold">{incoming.length === 1 ? "1 friend request" : `${incoming.length} friend requests`}</span>
            <span data-notranslate className="block truncate text-[13px] text-[var(--nt-soft)]">
              {incoming.length === 1 ? incoming[0] : incoming.length === 2 ? `${incoming[0]} and ${incoming[1]}` : `${incoming[0]} and ${incoming.length - 1} others`}
            </span>
          </span>
          <span data-nodark="" className={`${NIGHT_PRIMARY} h-10 px-5 text-[14px]`}>Review</span>
        </button>
      )}

      {part === "asks" && !q ? (
        <>
          <AskRows fr={fr} act={act} />
          {fr.incoming.length === 0 && fr.sent.length === 0 && (
            <NightEmpty title="No friend requests" text="When someone wants to be your friend, it shows up here.">
              <Link href="/friends" data-nodark="" className={`${NIGHT_PRIMARY} h-[50px] w-full text-[15px]`}>Find friends</Link>
            </NightEmpty>
          )}
        </>
      ) : (
        <>
          {GROUPS.map(([g, tint]) => {
            const list = shown.filter((f) => word(f) === g);
            if (!list.length) return null;
            return (
              <div key={g}>
                <p className={`px-5 pb-1 pt-4 text-[14px] font-semibold ${tint}`}>{g}</p>
                {list.map((f) => {
                  const news = newsOf(f.name);
                  return (
                    <NightPersonRow
                      key={f.name}
                      name={f.name}
                      photo={f.photo}
                      level={f.level}
                      dot={presenceColor(f.online, f.presence)}
                      strong={!!news}
                      line={news ? news.last || (news.count === 1 ? "New message" : `${news.count} new messages`) : f.status || (f.online ? g : f.lastMs ? `Offline · ${nightAgo(f.lastMs)}` : g)}
                      href={chatHref(f.name)}
                      onPhoto={() => setCard(f)}
                      end={
                        <Link href={chatHref(f.name)} aria-label={`Chat with ${f.name}`} className="relative flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-full border border-[var(--nt-line)] bg-[var(--nt-surface)]">
                          <NightIcon name="chat" size={19} />
                          <NightCount n={news?.count || 0} className="absolute -right-1 -top-1" />
                        </Link>
                      }
                    />
                  );
                })}
              </div>
            );
          })}
          {shown.length === 0 &&
            (q ? (
              <p className="px-5 py-10 text-center text-[15px] text-[var(--nt-muted)]">No friend with that name.</p>
            ) : friends.length === 0 && !fr.friendsLoaded ? (
              <p className="px-5 py-10 text-center text-[15px] text-[var(--nt-muted)]">Loading…</p>
            ) : friends.length === 0 ? (
              <NightEmpty title="No friends yet" text="Join a room and say hi, or search for someone's miG ID.">
                <Link href="/friends" data-nodark="" className={`${NIGHT_PRIMARY} h-[50px] w-full text-[15px]`}>Find friends</Link>
                <button type="button" onClick={invite} className={`${NIGHT_SECONDARY} mt-2.5 h-[50px] w-full text-[15px]`}>Invite friends</button>
              </NightEmpty>
            ) : null)}
        </>
      )}

      <InstallHint />

      {card && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 p-6" onClick={() => setCard(null)}>
          <div className="nt w-[300px] max-w-full rounded-[28px] border border-[var(--nt-line)] bg-[var(--nt-surface)] p-3 text-center" onClick={(e) => e.stopPropagation()}>
            <Link href={`/profile/${encodeURIComponent(card.name)}`} data-nodark="" className="relative flex aspect-[1.15] items-center justify-center overflow-hidden rounded-[20px] bg-gradient-to-br from-[#3D7BFF] to-[#8B5CFF]">
              <span className="nt-display text-[80px] font-extrabold text-white">{card.name.slice(0, 1).toUpperCase()}</span>
              {card.photo && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={card.photo} alt="" className="absolute inset-0 h-full w-full object-cover" />
              )}
            </Link>
            <p data-notranslate className="nt-display mt-3.5 truncate text-[22px] font-bold">{card.name}</p>
            <p className="mt-0.5 flex items-center justify-center gap-[7px] text-[14px] font-medium text-[var(--nt-soft)]">
              <span className="h-2 w-2 rounded-full" style={{ background: presenceColor(card.online, card.presence) }} />
              {[word(card), card.level > 0 ? `Lv ${card.level}` : "", card.country].filter(Boolean).join(" · ")}
            </p>
            <div className="mt-3.5 flex pb-1">
              {(
                [
                  ["chat", "Chat", chatHref(card.name)],
                  ["mail", "Mail", `/mail?to=${encodeURIComponent(card.name)}`],
                  ["wallet", "Send coins", `/wallet?to=${encodeURIComponent(card.name)}`],
                  ["user", "Profile", `/profile/${encodeURIComponent(card.name)}`],
                ] as [NightIconName, string, string][]
              ).map(([icon, label, href]) => (
                <Link key={label} href={href} className="flex flex-1 flex-col items-center py-1.5">
                  <span data-nodark={icon === "chat" ? "" : undefined} className={`flex h-[46px] w-[46px] items-center justify-center rounded-full ${icon === "chat" ? "bg-gradient-to-br from-[#3D7BFF] to-[#8B5CFF] text-white" : "bg-[var(--nt-raise)]"}`}>
                    <NightIcon name={icon} size={20} />
                  </span>
                  <span className="mt-[5px] text-[12px] font-medium text-[var(--nt-soft)]">{label}</span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

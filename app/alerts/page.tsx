"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { RenewDecider } from "../_components/MentorRenew";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { db, functions } from "../../lib/firebase";
import { loadWholeGiftCatalog } from "../_components/GiftPanel";
import { useCurrentUser } from "../../lib/useCurrentUser";
import { roomHref } from "../../lib/rooms";
import { chatHref } from "../../lib/privateChat";
import { chatLockedFor, lockedChatText } from "../../lib/privacy";
import { PageShell } from "../_components/PageShell";
import { PushToggle } from "../_components/PushToggle";
import { BackButton } from "../_components/BackButton";
import { withEmotes } from "../_components/Emote";
import { GiftImg } from "../_components/GiftImg";

// The app's Alerts page (MainActivity.kt AlertsPage): the NEWEST 100 alerts,
// grouped by day, filter chips on top, a coloured card per type, and the
// request cards (tag requests, Style Studio) answered right here.

type Alert = {
  id: string;
  type: string;
  text: string;
  read: boolean;
  roomName: string;
  requestId: string;
  fromUsername: string;
  resolution: string;
  amount: number;
  rate: number;
  colorName: string;
  price: number;
  durationDays: number;
  createdAtMs: number;
  /** 🎁 gift alerts: the gift's own icon + name; a Gift Shower one is not shown */
  giftIcon: string;
  giftName: string;
  /** 💬 the message the sender wrote with the gift ("" when none) */
  giftMessage: string;
  shower: boolean;
  /** ⏳ renewal alerts: whose term, when it ends, and one key per term */
  role: string;
  untilMs: number;
  renewKey: string;
  renewed: boolean;
  mentorUsername: string;
  merchantUsername: string;
  /** 📰 Mig alerts (comments, reactions, replies, mentions, shared to a story): tap opens the Mig */
  postId: string;
  /** 🛡 moderation alerts: kick / ban / unban / suspend / unsuspend, and whom */
  modAction: string;
  targetUsername: string;
};

function toAlert(d: { id: string; get: (f: string) => any }): Alert {
  return {
    id: d.id,
    type: String(d.get("type") || ""),
    text: String(d.get("message") || d.get("text") || "You have a new alert."),
    read: d.get("read") === true,
    roomName: String(d.get("roomName") || ""),
    postId: String(d.get("postId") || ""),
    modAction: String(d.get("modAction") || ""),
    targetUsername: String(d.get("targetUsername") || ""),
    requestId: String(d.get("requestId") || ""),
    fromUsername: String(d.get("fromUsername") || ""),
    resolution: String(d.get("resolution") || ""),
    amount: Number(d.get("amount") || 5000),
    rate: Number(d.get("rate") || 2.5),
    colorName: String(d.get("colorName") || ""),
    price: Number(d.get("price") || 0),
    durationDays: Number(d.get("durationDays") || 0),
    createdAtMs: d.get("createdAt")?.toMillis?.() ?? 0,
    giftIcon: String(d.get("giftIcon") || "").trim(),
    giftName: String(d.get("giftName") || "").trim(),
    giftMessage: String(d.get("giftMessage") || "").trim(),
    shower: d.get("shower") === true,
    role: String(d.get("role") || ""),
    untilMs: Number(d.get("untilMs") || 0),
    renewKey: String(d.get("renewKey") || ""),
    renewed: d.get("renewed") === true,
    mentorUsername: String(d.get("mentorUsername") || ""),
    merchantUsername: String(d.get("merchantUsername") || ""),
  };
}

type Style = { icon: string; title: string; top: string; bottom: string; group: string };

function styleFor(type: string): Style {
  switch (type) {
    case "report":
      return { icon: "🚩", title: "New report", top: "#FF7A7A", bottom: "#D32F2F", group: "all" };
    case "birthday":
      return { icon: "🎂", title: "Birthday Card", top: "#FF7A59", bottom: "#E0457B", group: "all" };
    case "birthday_wish":
      return { icon: "🎂", title: "Birthday wish", top: "#FF8FB1", bottom: "#D6336C", group: "social" };
    case "gift":
      return { icon: "🎁", title: "Gift received", top: "#FF6FA8", bottom: "#D6336C", group: "gifts" };
    case "gift_contest_win":
      return { icon: "🎁", title: "Gift contest win", top: "#FF6FA8", bottom: "#D6336C", group: "gifts" };
    case "luxury_festival_reward":
      return { icon: "💎", title: "Luxury Festival reward", top: "#B07CFF", bottom: "#5B2BA8", group: "coins" };
    case "luxury_festival_payout":
      return { icon: "💎", title: "Luxury Festival payouts", top: "#B07CFF", bottom: "#5B2BA8", group: "coins" };
    case "game_reward":
      return { icon: "🏆", title: "Daily reward", top: "#FFD36E", bottom: "#C98A00", group: "coins" };
    case "mentor_coin_grant":
      return { icon: "💰", title: "Mentor coins", top: "#3DDC97", bottom: "#16955E", group: "coins" };
    case "game_reward_summary":
      return { icon: "🏆", title: "Daily rewards paid", top: "#B07CFF", bottom: "#5B2BA8", group: "coins" };
    case "coin_transfer":
    case "transfer":
      return { icon: "💰", title: "Coins received", top: "#FFC94A", bottom: "#E08A00", group: "coins" };
    case "welcome_bonus":
      return { icon: "🎉", title: "Welcome bonus", top: "#FFC94A", bottom: "#E08A00", group: "coins" };
    case "trail_settlement":
    case "mentor_earning":
      return { icon: "💼", title: "Team bonus", top: "#3DDC97", bottom: "#16955E", group: "coins" };
    case "luxury_bet_refund":
    case "lowcard_entry_refund":
    case "refund":
      return { icon: "↩️", title: "Refund", top: "#3FD0D4", bottom: "#12848C", group: "coins" };
    case "mentor_recharge":
      return { icon: "💼", title: "Coins from Mentor", top: "#FFC94A", bottom: "#E08A00", group: "coins" };
    case "coin_adjustment":
      return { icon: "💰", title: "Coins removed", top: "#FF8A80", bottom: "#C62828", group: "coins" };
    case "role_change":
      return { icon: "🎖️", title: "New role", top: "#7C8CFF", bottom: "#3949AB", group: "all" };
    case "entry_effect":
      return { icon: "✨", title: "Entry Effect", top: "#FF9E6B", bottom: "#E0457B", group: "all" };
    case "special_color":
      return { icon: "🌈", title: "VIP color", top: "#B57BFF", bottom: "#7443D1", group: "requests" };
    case "friend_request":
      return { icon: "🤝", title: "Friend request", top: "#6FA8FF", bottom: "#2F63D6", group: "social" };
    case "friend_request_accepted":
      return { icon: "💙", title: "New friend", top: "#6FA8FF", bottom: "#2F63D6", group: "social" };
    case "moderation":
      return { icon: "🛡", title: "Moderation", top: "#FF8A80", bottom: "#C62828", group: "moderation" };
    case "profile_view":
      return { icon: "👀", title: "Profile view", top: "#5BD0E0", bottom: "#1287A0", group: "social" };
    case "friend_removed":
      return { icon: "💔", title: "Friend removed", top: "#FF8A9A", bottom: "#D6336C", group: "social" };
    case "mention":
      return { icon: "💬", title: "Mention", top: "#B57BFF", bottom: "#7443D1", group: "social" };
    case "feel":
      return { icon: "💭", title: "FeelMig", top: "#7FB2FF", bottom: "#2563EB", group: "social" };
    case "game_invite":
    case "tp_invite":
      return { icon: "🎴", title: "Game invite", top: "#9B5DE5", bottom: "#5B2A86", group: "games" };
    case "color_purchase_request":
      return { icon: "🎨", title: "Style Studio request", top: "#2EC5D6", bottom: "#0E7C9A", group: "requests" };
    case "color_purchase_result":
      return { icon: "🎨", title: "Style Studio", top: "#2EC5D6", bottom: "#0E7C9A", group: "requests" };
    case "mentor_renewal":
      return { icon: "⏳", title: "Mentorship renewal", top: "#FFB74D", bottom: "#E65100", group: "requests" };
    case "merchant_renewal":
      return { icon: "⏳", title: "Merchant renewal", top: "#FFB74D", bottom: "#E65100", group: "requests" };
    case "mentor_renew_request":
      return { icon: "🔁", title: "Renewal request", top: "#FFD35A", bottom: "#E0A100", group: "requests" };
    case "mentor_renew_declined":
      return { icon: "✖", title: "Mentorship renewal", top: "#FF8A80", bottom: "#C62828", group: "requests" };
    case "merchant_tag_request":
    case "mentor_tag_request":
    case "mentor_request":
    case "merchant_tag_request_approved":
    case "mentor_tag_request_approved":
      return { icon: "🏷️", title: "Request", top: "#7C8CFF", bottom: "#4254C9", group: "requests" };
    default:
      return { icon: "🔔", title: "Notification", top: "#8A9BC4", bottom: "#55658F", group: "all" };
  }
}

const FILTERS: [string, string][] = [
  ["all", "All"],
  ["gifts", "🎁 Gifts"],
  ["coins", "💰 Coins"],
  ["social", "💬 Social"],
  ["requests", "🏷️ Requests"],
  ["games", "🎮 Games"],
  // 🛡 who kicked / banned / suspended whom (miglife; a private room's owner for their room)
  ["moderation", "🛡 Moderation"],
];

const dayKey = (ms: number) => new Date(ms).toDateString();
function dayLabel(ms: number): string {
  if (ms <= 0) return "Earlier";
  const now = Date.now();
  if (dayKey(ms) === dayKey(now)) return "Today";
  if (dayKey(ms) === dayKey(now - 86_400_000)) return "Yesterday";
  return new Date(ms).toLocaleDateString(undefined, { weekday: "long", day: "2-digit", month: "short" });
}

function shortTime(ms: number): string {
  if (ms <= 0) return "…";
  const diff = Date.now() - ms;
  if (diff < 60_000) return "now";
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m`;
  if (dayKey(ms) === dayKey(Date.now())) return new Date(ms).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  if (diff < 7 * 86_400_000) return new Date(ms).toLocaleDateString(undefined, { weekday: "short" });
  return new Date(ms).toLocaleDateString(undefined, { day: "2-digit", month: "short" });
}

function fullTime(ms: number): string {
  if (!ms) return "";
  const d = new Date(ms);
  return `${d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })} • ${d.toLocaleDateString(undefined, { day: "2-digit", month: "short" })}`;
}

// "/invite" alerts carry the room only inside the text: … join "Room Name"!
function inviteRoom(a: Alert): string {
  if (a.roomName) return a.roomName;
  const m = a.text.match(/invited you to join "(.+)"!?$/);
  return m ? m[1] : "";
}

function IconBubble({ s, size = 46 }: { s: Style; size?: number }) {
  return (
    <span
      className="flex shrink-0 items-center justify-center rounded-full"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.45,
        background: `linear-gradient(135deg, ${s.top}, ${s.bottom})`,
        boxShadow: `0 3px 8px ${s.bottom}55`,
      }}
    >
      {s.icon}
    </span>
  );
}

function FancyCard({ top, bottom, children }: { top: string; bottom: string; children: ReactNode }) {
  return (
    <div
      className="relative my-1 overflow-hidden rounded-[20px] border border-white/20 p-1 text-white"
      style={{ background: `linear-gradient(135deg, ${top}, ${bottom})`, boxShadow: `0 6px 14px ${bottom}55` }}
    >
      <span className="pointer-events-none absolute -right-10 -top-10 h-[110px] w-[110px] rounded-full bg-white/[0.08]" />
      <span className="pointer-events-none absolute -bottom-8 right-0 h-[60px] w-[60px] rounded-full bg-white/[0.06]" />
      <div className="relative p-3">{children}</div>
    </div>
  );
}

// 🎂 miGlife's Birthday Card (sent by the server at 12 AM on the day)
function BirthdayCard({ a }: { a: Alert }) {
  return (
    <div
      className="relative my-[3px] overflow-hidden rounded-[22px] border-[1.5px] border-white/70 p-[18px] text-white shadow-[0_12px_26px_rgba(255,79,139,.35)]"
      style={{ background: "linear-gradient(135deg,#ff7a59,#ff4f8b 50%,#a855f7)" }}
    >
      <span className="pointer-events-none absolute -right-2 -top-3 text-[86px] opacity-25">🎂</span>
      <p className="relative text-[11px] font-black tracking-[2px]">🎉 BIRTHDAY CARD · miGlife</p>
      <p className="relative mt-1.5 whitespace-pre-wrap text-[15px] font-semibold leading-[21px]">{withEmotes(a.text, 15)}</p>
      <p className="relative mt-2 text-[11px] opacity-80">{fullTime(a.createdAtMs)}</p>
    </div>
  );
}

function AlertRow({ a, isNew, href }: { a: Alert; isNew: boolean; href?: string }) {
  const base = styleFor(a.type);
  // a gift alert shows the gift's own icon and name (like the app)
  const s =
    a.type === "gift" && a.giftIcon && Array.from(a.giftIcon).length <= 8
      ? { ...base, icon: a.giftIcon, title: a.giftName ? `Gift · ${a.giftName}` : base.title }
      : base;
  const body = (
    <div
      className="relative my-[3px] overflow-hidden rounded-[18px] border bg-white"
      style={{ borderColor: isNew ? `${s.bottom}8C` : "#E1E6F0", boxShadow: isNew ? "0 4px 12px rgba(0,0,0,.12)" : "0 1px 3px rgba(0,0,0,.08)" }}
    >
      <span
        className="absolute left-0 top-1/2 h-16 w-1 -translate-y-1/2 rounded-r"
        style={{ background: `linear-gradient(${s.top}, ${s.bottom})` }}
      />
      <div className="flex items-center gap-3 py-3 pl-4 pr-3.5">
        <IconBubble s={s} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="flex-1 truncate text-xs font-extrabold" style={{ color: s.bottom }}>
              {s.title}
            </span>
            <span className="text-[11px] text-gray-500">{shortTime(a.createdAtMs)}</span>
            {isNew && <span className="h-2 w-2 rounded-full" style={{ background: s.bottom }} />}
          </div>
          <p className={`mt-0.5 whitespace-pre-wrap break-words text-sm leading-[19px] text-[#0B1F3A] ${isNew ? "font-semibold" : ""}`}>
            {withEmotes(a.text, 14)}
          </p>
        </div>
      </div>
    </div>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}

// 🖼 Each gift's own picture (miglife: "every gift's logo is the same"): the
// alert only keeps the emoji (🎁 for most picture gifts), so the picture is
// looked up by the gift's name in gift_catalog — read once per visit.
let giftPicsCache: Promise<Map<string, string>> | null = null;
function loadGiftPics(): Promise<Map<string, string>> {
  if (!giftPicsCache) {
    // 🎁 the server's memory copy of the catalog (GiftPanel's loadWholeGiftCatalog)
    giftPicsCache = loadWholeGiftCatalog()
      .then((gifts) => {
        const m = new Map<string, string>();
        gifts.forEach((g) => {
          const name = g.name.toLowerCase();
          if (name && /^https:\/\//i.test(g.imageUrl)) m.set(name, g.imageUrl);
        });
        return m;
      })
      .catch(() => {
        giftPicsCache = null;
        return new Map<string, string>();
      });
  }
  return giftPicsCache;
}
function useGiftPic(name: string): string {
  const key = name.trim().toLowerCase();
  const [pic, setPic] = useState("");
  useEffect(() => {
    if (!key) return;
    let alive = true;
    loadGiftPics().then((m) => alive && setPic(m.get(key) || ""));
    return () => {
      alive = false;
    };
  }, [key]);
  return pic;
}

// 🎁 A gift you got: a pink card with the gift big, the sender's message in a
// chat bubble, the room it was sent in, and 💝 Say thanks (opens a private
// chat with the sender).
function GiftAlertCard({ a, isNew, me }: { a: Alert; isNew: boolean; me: string }) {
  const [lockedNote, setLockedNote] = useState("");
  const icon = a.giftIcon && Array.from(a.giftIcon).length <= 8 ? a.giftIcon : "🎁";
  const pic = useGiftPic(a.giftName);
  return (
    <div
      // 🤍 H2: a light white card with a pink line on the left (was all pink)
      className="gift-alert relative my-1 overflow-hidden rounded-[22px] border bg-white py-3.5 pl-[19px] pr-3.5 text-[#0B1F3A]"
      style={{
        borderColor: isNew ? "#F7B8CE" : "#F3D3DF",
        boxShadow: isNew ? "0 6px 14px #D6336C26" : "0 2px 6px #D6336C14",
      }}
    >
      <span className="pointer-events-none absolute inset-y-0 left-0 w-[5px] bg-[#FF6FA8]" />
      <span className="pointer-events-none absolute -right-10 -top-10 h-[130px] w-[130px] rounded-full bg-[#FF6FA8]/[0.08]" />
      <div className="relative flex items-center gap-3">
        <span className="flex h-[58px] w-[58px] shrink-0 items-center justify-center rounded-[18px] bg-[#FFF0F5] text-[34px] shadow-[0_2px_6px_rgba(0,0,0,.08)]">
          {pic ? <GiftImg src={pic} fallback={icon} className="h-[44px] w-[44px] object-contain" /> : icon}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-extrabold">{a.fromUsername}</p>
          <p className="text-[13px] text-[#5B6B8C]">
            sent you <b>{a.giftName || "a gift"}</b>
          </p>
        </div>
        <span className="flex items-center gap-1.5 self-start text-[11px] text-[#8A94A6]">
          {shortTime(a.createdAtMs)}
          {isNew && <span className="h-2 w-2 rounded-full bg-[#FF6FA8]" />}
        </span>
      </div>
      {a.giftMessage && (
        <p className="relative mt-3 whitespace-pre-wrap break-words rounded-[4px_16px_16px_16px] bg-[#FFF0F5] px-3 py-2.5 text-sm italic leading-5 text-[#0B1F3A]">
          <span className="mr-1.5 not-italic">💬</span>
          {withEmotes(a.giftMessage, 14)}
        </p>
      )}
      <div className="relative mt-3 flex items-center gap-2">
        {a.roomName && (
          <Link href={roomHref(a.roomName)} className="min-w-0 truncate rounded-full bg-[#F4F7FB] px-2.5 py-1 text-xs font-bold text-[#15589B]">
            🏠 {a.roomName} room
          </Link>
        )}
        <SayThanksButton me={me} from={a.fromUsername} onLocked={setLockedNote} />
      </div>
      {lockedNote && <p className="relative mt-2 rounded-xl bg-[#FFF0F5] px-3 py-2 text-xs font-bold text-[#B0245A]">{lockedNote}</p>}
    </div>
  );
}

// 💝 Say thanks → the private chat — unless the sender locked their profile and
// I am not their friend (🔒 privacy: then it only says so).
function SayThanksButton({ me, from, onLocked }: { me: string; from: string; onLocked: (t: string) => void }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        const locked = await chatLockedFor(me, from);
        setBusy(false);
        if (locked) onLocked(lockedChatText(from));
        else router.push(chatHref(from));
      }}
      className="ml-auto shrink-0 rounded-full bg-[#FFE3EE] px-3.5 py-2 text-[13px] font-extrabold text-[#B0245A] disabled:opacity-70"
    >
      {busy ? "…" : "💝 Say thanks"}
    </button>
  );
}


// ⏳ Mentorship / Merchant renewal: a countdown card — a ring with the days
// left (of the last 5), the end date, a 5-step bar, and one tap to act:
// a mentor opens the Mentor Dashboard (or messages miglife for their own
// Mentorship), a merchant messages their mentor. Green once renewed.
function RenewalCard({ a, isNew, me }: { a: Alert; isNew: boolean; me: string }) {
  const merchantTerm = a.type === "merchant_renewal";
  const fromText = Number(a.text.match(/ends in (\d+) day/)?.[1] || 0);
  const until = a.untilMs;
  const days = until ? Math.ceil((until - Date.now()) / 86_400_000) : a.text.startsWith("⛔") ? 0 : fromText;
  const renewed = a.renewed || a.text.startsWith("✅");
  const ended = !renewed && days <= 0;
  const amMentor = a.role ? a.role === "mentor" : me.toLowerCase() === a.mentorUsername.toLowerCase();
  const grad = renewed ? "from-[#34C77B] to-[#12845A]" : ended ? "from-[#FF6B6B] to-[#C62828]" : days <= 2 ? "from-[#FF8A5B] to-[#E0457B]" : "from-[#FFB74D] to-[#E65100]";
  const title = merchantTerm ? "Merchant renewal" : "Mentorship renewal";
  const date = until ? new Date(until).toLocaleDateString("en-GB", { timeZone: "Asia/Dhaka", day: "numeric", month: "short", year: "numeric" }) : "";
  const shownDays = Math.max(0, Math.min(5, days));
  const action = renewed
    ? null
    : amMentor
      ? merchantTerm
        ? { href: "/mentor", label: "💼 Renew in Mentor Dashboard" }
        : { href: "/mentor", label: "🔁 Request renewal" }
      : a.mentorUsername
        ? { href: chatHref(a.mentorUsername), label: `💬 Message ${a.mentorUsername}` }
        : null;
  return (
    <div className={`relative my-1.5 overflow-hidden rounded-[22px] bg-gradient-to-br ${grad} p-4 text-white ${isNew ? "shadow-[0_10px_22px_rgba(230,81,0,.35)]" : "shadow-md"}`}>
      <span className="pointer-events-none absolute -right-10 -top-12 h-36 w-36 rounded-full bg-white/10" />
      <div className="relative flex items-center gap-3.5">
        {/* ring: days left of the last 5 */}
        <span
          className="flex h-[66px] w-[66px] shrink-0 items-center justify-center rounded-full"
          style={{ background: renewed ? "rgba(255,255,255,.95)" : `conic-gradient(#fff 0 ${shownDays * 20}%, rgba(255,255,255,.25) 0)` }}
        >
          <span className="flex h-[54px] w-[54px] flex-col items-center justify-center rounded-full bg-black/15 leading-none">
            {renewed ? (
              <span className="text-[26px]">✅</span>
            ) : (
              <>
                <span className="text-[22px] font-black">{ended ? "!" : days}</span>
                <span className="mt-0.5 text-[9px] font-bold uppercase tracking-wide">{ended ? "ended" : days === 1 ? "day" : "days"}</span>
              </>
            )}
          </span>
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-extrabold uppercase tracking-[1px] text-white/85">⏳ {title}</span>
            <span className="ml-auto text-[11px] text-white/80">{shortTime(a.createdAtMs)}</span>
            {isNew && <span className="h-2 w-2 rounded-full bg-white" />}
          </div>
          <p className="mt-0.5 text-[15px] font-extrabold leading-5">
            {renewed ? "Renewed — all good! 🎉" : ended ? "Term has ended" : days === 1 ? "Ends tomorrow" : `Ends in ${days} days`}
          </p>
          {date && <p className="text-[12px] text-white/85">{renewed ? "Runs until" : "Last day"}: {date}</p>}
        </div>
      </div>
      {!renewed && (
        <div className="relative mt-3 flex gap-1">
          {[5, 4, 3, 2, 1].map((n) => (
            <span key={n} className={`h-1.5 flex-1 rounded-full ${days >= n ? "bg-white" : "bg-white/25"}`} />
          ))}
        </div>
      )}
      <p className="relative mt-3 whitespace-pre-wrap break-words rounded-2xl bg-white/15 px-3 py-2 text-[13px] leading-[18px]">{a.text}</p>
      {merchantTerm && !amMentor && !renewed && a.mentorUsername && <RenewRequestButton me={me} mentor={a.mentorUsername} />}
      {action && (
        <Link
          href={action.href}
          className={`relative mt-2.5 block rounded-full py-2 text-center text-[13px] font-extrabold shadow ${
            merchantTerm && !amMentor ? "border border-white/60 bg-white/10 text-white" : "bg-white text-[#C2410C]"
          }`}
        >
          {action.label}
        </Link>
      )}
    </div>
  );
}

// 🔄 Merchant → "Renew": sends a renewal request to the mentor (a
// mentor_requests entry they approve in Mentor Dashboard › Requests, plus an
// alert so they see it). Shows "sent" while one is still waiting.
function RenewRequestButton({ me, mentor }: { me: string; mentor: string }) {
  const [state, setState] = useState<"checking" | "ready" | "sending" | "sent">("checking");
  const [error, setError] = useState("");
  useEffect(() => {
    getDocs(query(collection(db, "mentor_requests"), where("fromUsername", "==", me), where("toMentor", "==", mentor), where("status", "==", "pending"), limit(1)))
      .then((s) => setState(s.empty ? "ready" : "sent"))
      .catch(() => setState("ready"));
  }, [me, mentor]);
  const send = async () => {
    setState("sending");
    setError("");
    try {
      const ref = await addDoc(collection(db, "mentor_requests"), { fromUsername: me, toMentor: mentor, note: "Renewal", status: "pending", createdAt: serverTimestamp() });
      await addDoc(collection(db, "alerts"), {
        toUsername: mentor,
        fromUsername: me,
        requestId: ref.id,
        type: "mentor_request",
        message: `🔄 @${me} asks you to renew their Merchant term.`,
        read: false,
        createdAt: serverTimestamp(),
      }).catch(() => {});
      setState("sent");
    } catch (e: any) {
      setError(e?.message || "Could not send the request.");
      setState("ready");
    }
  };
  return (
    <>
      <button
        type="button"
        disabled={state !== "ready"}
        onClick={send}
        className={`relative mt-3 flex w-full items-center justify-center gap-1.5 rounded-full py-2.5 text-[14px] font-black shadow-lg transition ${
          state === "sent" ? "bg-white/25 text-white" : "bg-white text-[#C2410C] active:scale-[.98]"
        }`}
      >
        {state === "checking" ? "…" : state === "sending" ? "Sending…" : state === "sent" ? `✅ Renewal request sent to ${mentor}` : `🔄 Renew — send request to ${mentor}`}
      </button>
      {error && <p className="relative mt-1.5 text-xs font-bold text-white">{error}</p>}
    </>
  );
}

const approveColorPurchase = httpsCallable<{ requestId: string }, { status?: string }>(functions, "approveColorPurchase");
const rejectColorPurchase = httpsCallable<{ requestId: string }, { status?: string }>(functions, "rejectColorPurchase");
const approveTagRequest = httpsCallable<{ kind: string; requestId: string }, { ok?: boolean; result?: string }>(functions, "approveTagRequest");

// 🎨 Style Studio purchase request (migwith accepts or rejects it here).
function ColorRequestCard({ a }: { a: Alert }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [local, setLocal] = useState<string | null>(null);
  const [live, setLive] = useState<string | null>(null);
  useEffect(
    () => onSnapshot(doc(db, "color_purchase_requests", a.requestId), (s) => setLive(s.get("status") || null), () => {}),
    [a.requestId]
  );
  const result = a.resolution || (live === "approved" || live === "rejected" ? live : null) || local;
  // 🔁 2026-11-27: a short server hiccup ("unavailable": busy or just waking up) is
  // tried once more by itself; then a clear message with the code.
  const act = async (approve: boolean) => {
    setBusy(true);
    setError("");
    const call = () => (approve ? approveColorPurchase : rejectColorPurchase)({ requestId: a.requestId });
    const transient = (e: any) => /unavailable|deadline-exceeded|internal/i.test(String(e?.code || ""));
    try {
      let res;
      try {
        res = await call();
      } catch (e: any) {
        if (!transient(e)) throw e;
        await new Promise((r) => setTimeout(r, 1500));
        res = await call();
      }
      setLocal(res.data?.status || (approve ? "approved" : "rejected"));
    } catch (e: any) {
      const code = String(e?.code || "").replace(/^functions\//, "");
      // the server's own reason when it sent one (not just the bare code word)
      const msg = String(e?.message || "").trim();
      const real = msg && msg.toLowerCase() !== code.toLowerCase() && msg.toLowerCase() !== "internal";
      setError(real ? msg : `Server is busy — please tap again in a moment (${code || "error"}).`);
    } finally {
      setBusy(false);
    }
  };
  return (
    <FancyCard top="#2EC5D6" bottom="#0B4F6C">
      <div className="flex items-center gap-2.5">
        <IconBubble s={styleFor("color_purchase_request")} size={40} />
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-extrabold">Style Studio Request</p>
          <p className="text-[11px] text-[#BFEAF2]">{fullTime(a.createdAtMs)}</p>
        </div>
      </div>
      <p className="mt-2 text-sm font-semibold">
        @{a.fromUsername} wants {a.colorName || "a color"}
      </p>
      {a.price > 0 && (
        <p className="text-xs font-bold text-[#FFD66B]">
          💰 {a.price.toLocaleString()} coins{a.durationDays > 0 ? ` · ⏳ ${a.durationDays} days` : ""}
        </p>
      )}
      <div className="mt-2.5">
        {result === "approved" ? (
          <span className="inline-block rounded-full bg-[#2EC27E] px-3.5 py-1.5 text-[13px] font-extrabold">✅ Accepted</span>
        ) : result === "rejected" ? (
          <span className="inline-block rounded-full bg-[#E5484D] px-3.5 py-1.5 text-[13px] font-extrabold">❌ Rejected</span>
        ) : (
          <div className="flex gap-2">
            <button type="button" disabled={busy} onClick={() => act(true)} className="flex-1 rounded-full bg-[#2EC27E] py-2 text-sm font-bold disabled:opacity-60">
              {busy ? "…" : "ACCEPT"}
            </button>
            <button type="button" disabled={busy} onClick={() => act(false)} className="flex-1 rounded-full bg-[#E5484D] py-2 text-sm font-bold disabled:opacity-60">
              {busy ? "…" : "REJECT"}
            </button>
          </div>
        )}
      </div>
      {error && <p className="mt-1.5 text-xs text-[#FFC2C2]">{error}</p>}
    </FancyCard>
  );
}

// 🏪 Merchant / 💼 Mentor tag request: same Firestore writes as the app.
function TagRequestCard({ a, username, uid }: { a: Alert; username: string; uid: string }) {
  const merchant = a.type === "merchant_tag_request";
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(a.resolution);
  const [error, setError] = useState("");

  // 🔒 The server checks the request and creates the tag (approveTagRequest) —
  // tags can no longer be written from a phone or the web.
  const approve = async () => {
    setBusy(true);
    setError("");
    try {
      const { data } = await approveTagRequest({ kind: merchant ? "merchant" : "mentor", requestId: a.requestId });
      const result = String(data?.result || "");
      if (result === "approved" || result === "blocked" || result === "cancelled") {
        const res = result === "approved" ? "approved" : "cancelled";
        await updateDoc(doc(db, "alerts", a.id), { read: true, resolved: true, resolution: res }).catch(() => {});
        setDone(res);
        if (result === "blocked") setError("You are already tagged by another mentor or merchant.");
      }
    } catch (e: any) {
      setError(e?.message || "Could not approve. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const cancel = async () => {
    setBusy(true);
    setError("");
    try {
      await updateDoc(doc(db, merchant ? "merchant_tag_requests" : "mentor_tag_requests", a.requestId), {
        status: "cancelled",
        cancelledAt: serverTimestamp(),
      });
      await updateDoc(doc(db, "alerts", a.id), { read: true, resolved: true, resolution: "cancelled" }).catch(() => {});
      setDone("cancelled");
    } catch (e: any) {
      setError(e?.message || "Could not cancel. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <FancyCard top="#2B5FD9" bottom="#1B2A5C">
      <p className="text-sm font-bold">{merchant ? "🏪 Merchant Tag Request" : "💼 Tag Request"}</p>
      <p className="mt-1 text-[13px]">@{a.fromUsername} wants to tag you.</p>
      <p className="text-xs font-bold text-[#FFC04A]">
        Tag amount: {a.amount} coins{merchant ? ` · Merchant bonus: ${a.rate}%` : ""}
      </p>
      <div className="mt-2">
        {done === "approved" ? (
          <p className="text-[13px] font-bold text-[#32A852]">✅ Approved</p>
        ) : done === "cancelled" ? (
          <p className="text-[13px] font-bold text-[#FF8A80]">❌ Cancelled</p>
        ) : (
          <div className="flex gap-2">
            <button type="button" disabled={busy} onClick={approve} className="flex-1 rounded-full bg-[#32A852] py-2 text-sm font-bold disabled:opacity-60">
              {busy ? "…" : "APPROVE"}
            </button>
            <button type="button" disabled={busy} onClick={cancel} className="flex-1 rounded-full border border-white/40 bg-white/10 py-2 text-sm font-bold text-[#FF8A80] disabled:opacity-60">
              CANCEL
            </button>
          </div>
        )}
      </div>
      {error && <p className="mt-1.5 text-xs text-[#FFC2C2]">{error}</p>}
    </FancyCard>
  );
}

// 🤝 Friend request — accept or reject it right here (like the app). Reads the
// live request(s) from this person, so one already answered on the Friends
// page shows its result instead of buttons. Duplicates are all closed.
function FriendRequestCard({ a, username }: { a: Alert; username: string }) {
  const requester = a.fromUsername.trim();
  const [docs, setDocs] = useState<{ id: string; status: string }[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(
    () =>
      onSnapshot(
        query(collection(db, "friend_requests"), where("fromUsername", "==", requester), where("toUsername", "==", username)),
        (snap) => setDocs(snap.docs.map((d) => ({ id: d.id, status: String(d.get("status") || "") }))),
        () => setDocs([])
      ),
    [requester, username]
  );
  const statuses = (docs || []).map((d) => d.status);
  const pending = (docs || []).filter((d) => d.status === "pending");
  const result =
    docs === null
      ? "loading"
      : statuses.includes("accepted")
        ? "accepted"
        : pending.length
          ? "pending"
          : statuses.includes("cancelled") && !statuses.includes("rejected")
            ? "cancelled"
            : "rejected";
  const answer = async (accept: boolean) => {
    if (!pending.length) return;
    setBusy(true);
    setError("");
    try {
      // only ONE friendship document is left: the first is accepted, the rest closed
      await Promise.all(
        pending.map((d, i) =>
          updateDoc(doc(db, "friend_requests", d.id), {
            status: accept && i === 0 ? "accepted" : "rejected",
            updatedAt: serverTimestamp(),
          })
        )
      );
      updateDoc(doc(db, "alerts", a.id), { read: true }).catch(() => {});
      if (accept) {
        addDoc(collection(db, "alerts"), {
          toUsername: requester,
          fromUsername: username,
          message: `${username} accepted your friend request.`,
          type: "friend_request_accepted",
          read: false,
          createdAt: serverTimestamp(),
        }).catch(() => {});
      }
    } catch (e: any) {
      setError(e?.message || "Could not answer the request.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <FancyCard top="#6FA8FF" bottom="#2F63D6">
      <div className="flex items-center gap-2.5">
        <IconBubble s={styleFor("friend_request")} size={40} />
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-extrabold">Friend request</p>
          <p className="text-[11px] text-[#D6E6FF]">{fullTime(a.createdAtMs)}</p>
        </div>
      </div>
      <p className="mt-2 text-sm font-semibold">@{requester} sent you a friend request.</p>
      <div className="mt-2.5">
        {result === "loading" ? (
          <p className="text-[13px]">…</p>
        ) : result === "accepted" ? (
          <span className="inline-block rounded-full bg-[#2EC27E] px-3.5 py-1.5 text-[13px] font-extrabold">✅ Friends now</span>
        ) : result === "pending" ? (
          <div className="flex gap-2">
            <button type="button" disabled={busy} onClick={() => answer(true)} className="flex-1 rounded-full bg-[#2EC27E] py-2 text-sm font-bold disabled:opacity-60">
              {busy ? "…" : "ACCEPT"}
            </button>
            <button type="button" disabled={busy} onClick={() => answer(false)} className="flex-1 rounded-full bg-[#E5484D] py-2 text-sm font-bold disabled:opacity-60">
              {busy ? "…" : "REJECT"}
            </button>
          </div>
        ) : result === "cancelled" ? (
          <span className="inline-block rounded-full bg-white/20 px-3.5 py-1.5 text-[13px] font-extrabold">↩ Cancelled</span>
        ) : (
          <span className="inline-block rounded-full bg-[#E5484D] px-3.5 py-1.5 text-[13px] font-extrabold">❌ Rejected</span>
        )}
      </div>
      {error && <p className="mt-1.5 text-xs text-[#FFC2C2]">{error}</p>}
    </FancyCard>
  );
}

export default function AlertsPage() {
  const router = useRouter();
  const { user, username, loading } = useCurrentUser();
  const [alerts, setAlerts] = useState<Alert[] | null>(null);
  const [filter, setFilter] = useState("all");
  // Which alerts were unread when the page opened: they keep their "new" look
  // for this visit even after being marked read.
  const [initialUnread, setInitialUnread] = useState<Set<string> | null>(null);
  const marked = useRef(new Set<string>());

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  // The NEWEST 100. Needs an index (toUsername + createdAt); until it exists
  // the unordered 100 are used and sorted here, like the app. Those 100 are
  // NOT the newest once someone has more than 100 alerts, so the unread ones
  // (no index needed) are added on top — a new gift always shows. Kept for
  // this visit even after they are marked read.
  const [loadError, setLoadError] = useState("");
  useEffect(() => {
    if (!username) return;
    setLoadError("");
    let fallback: (() => void) | null = null;
    let unread: (() => void) | null = null;
    const off = onSnapshot(
      query(collection(db, "alerts"), where("toUsername", "==", username), orderBy("createdAt", "desc"), limit(100)),
      (snap) => setAlerts(snap.docs.map(toAlert)),
      (err) => {
        console.error("Newest-first alerts need an index:", err);
        if (fallback) return;
        const some = new Map<string, Alert>();
        const fresh = new Map<string, Alert>();
        const show = () => setAlerts([...new Map([...some, ...fresh]).values()].sort((a, b) => b.createdAtMs - a.createdAtMs));
        fallback = onSnapshot(
          query(collection(db, "alerts"), where("toUsername", "==", username), limit(100)),
          (snap) => {
            some.clear();
            snap.docs.forEach((d) => some.set(d.id, toAlert(d)));
            show();
          },
          (e) => {
            setLoadError(e?.message || String(e));
            setAlerts([]);
          }
        );
        unread = onSnapshot(
          query(collection(db, "alerts"), where("toUsername", "==", username), where("read", "==", false), limit(200)),
          (snap) => {
            snap.docs.forEach((d) => fresh.set(d.id, toAlert(d)));
            show();
          },
          () => {}
        );
      }
    );
    return () => {
      off();
      fallback?.();
      unread?.();
    };
  }, [username]);

  // Mark every unread alert read (clears the 🔔 badge), new ones included;
  // they keep the "new" look for this visit.
  useEffect(() => {
    if (!username) return;
    return onSnapshot(
      query(collection(db, "alerts"), where("toUsername", "==", username), where("read", "==", false), limit(2000)),
      (snap) => {
        const docs = snap.docs.filter((d) => !marked.current.has(d.id));
        setInitialUnread((prev) => new Set([...(prev || []), ...docs.map((d) => d.id)]));
        if (docs.length === 0) return;
        (async () => {
          for (let i = 0; i < docs.length; i += 450) {
            const batch = writeBatch(db);
            docs.slice(i, i + 450).forEach((d) => {
              marked.current.add(d.id);
              batch.update(d.ref, { read: true });
            });
            await batch.commit();
          }
        })().catch((err) => console.error("could not mark alerts read", err));
      },
      (err) => console.error("unread alerts listener failed", err)
    );
  }, [username]);

  if (loading || !user) {
    return (
      <PageShell light>
        <p className="py-20 text-center text-sm text-[#5B6B8C]">Loading…</p>
      </PageShell>
    );
  }

  // 🎁 Gift Shower alerts are not shown (one shower filled everyone's Alerts)
  // ⏳ one card per renewal term: only the newest alert of each renewKey stays
  const seenRenew = new Set<string>();
  const list = (alerts || []).filter((a) => {
    if (a.type === "gift" && a.shower) return false;
    if (a.renewKey) {
      if (seenRenew.has(a.renewKey)) return false;
      seenRenew.add(a.renewKey);
    }
    return true;
  });
  const shown = filter === "all" ? list : list.filter((a) => styleFor(a.type).group === filter);
  const newCount = initialUnread?.size ?? list.filter((a) => !a.read).length;

  return (
    <PageShell light>
      <section data-keep-color="" className="mx-auto max-w-2xl pb-8">
        {/* Gradient header, like the app */}
        <div className="relative overflow-hidden rounded-b-[26px] bg-gradient-to-br from-[#2B5FD9] via-[#0B1F3A] to-[#5B2A86] px-2 pb-3.5 pt-1 text-white sm:mt-3 sm:rounded-[26px]">
          <span className="pointer-events-none absolute -right-14 -top-16 h-[150px] w-[150px] rounded-full bg-white/[0.07]" />
          <div className="relative flex items-center gap-1">
            <BackButton variant="dark" onClick={() => router.back()} className="mr-1.5" />
            <div className="min-w-0 flex-1">
              <h1 className="text-[22px] font-extrabold">🔔 Alerts</h1>
              <p className="text-xs text-white/80">
                {newCount > 0 ? `${newCount} new` : list.length > 0 ? "You're all caught up ✨" : "Nothing here yet"}
              </p>
            </div>
            {newCount > 0 && (
              <span className="mr-2 rounded-full bg-[#FFC94A] px-2.5 py-1 text-xs font-extrabold text-[#14213D]">
                {newCount > 99 ? "99+" : newCount}
              </span>
            )}
          </div>
          <div className="no-scrollbar relative mt-2.5 flex gap-2 overflow-x-auto px-1.5">
            {FILTERS.map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setFilter(k)}
                className={`shrink-0 rounded-full border px-3.5 py-[7px] text-xs ${
                  k === filter
                    ? "border-transparent bg-white font-extrabold text-[#14213D]"
                    : "border-white/25 bg-white/[0.14] font-semibold text-white"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="px-3.5 pt-2">
          <PushToggle />
          {loadError && (
            <p className="mb-2 rounded-xl bg-[#FDECEA] px-3 py-2 text-xs font-semibold text-[#B3261E]">⚠️ Alerts could not load: {loadError}</p>
          )}
          {alerts === null ? (
            <p className="py-10 text-center text-sm text-[#6B7A99]">Loading…</p>
          ) : shown.length === 0 ? (
            <div className="flex flex-col items-center pt-14 text-center">
              <span className="flex h-24 w-24 items-center justify-center rounded-full bg-gradient-to-br from-[#2B5FD9]/20 to-[#9B5DE5]/20 text-[42px]">
                🔕
              </span>
              <p className="mt-3.5 text-base font-bold text-[#0B1F3A]">
                {filter === "all" ? "No alerts yet" : "No alerts in this category"}
              </p>
              <p className="mt-1 text-xs text-gray-500">Gifts, coins, invites and requests will show up here.</p>
            </div>
          ) : (
            shown.map((a, i) => {
              const day = dayLabel(a.createdAtMs);
              const header = i === 0 || dayLabel(shown[i - 1].createdAtMs) !== day;
              const isNew = initialUnread?.has(a.id) === true;
              const room = a.type === "game_invite" ? inviteRoom(a) : "";
              let card: ReactNode;
              if (a.type === "game_invite" && room) {
                card = (
                  <FancyCard top="#9B5DE5" bottom="#2A0F45">
                    <div className="flex items-center gap-2.5">
                      <IconBubble s={styleFor("game_invite")} size={40} />
                      <div className="min-w-0 flex-1">
                        <p className="text-[15px] font-extrabold text-[#FFD66B]">Game invite</p>
                        <p className="text-[11px] text-[#D9C6F0]">{fullTime(a.createdAtMs)}</p>
                      </div>
                    </div>
                    <p className="mt-2 text-sm leading-[19px]">{a.text}</p>
                    <Link href={roomHref(room)} className="mt-2.5 inline-block rounded-full bg-[#2EC27E] px-5 py-2 text-sm font-bold">
                      ▶ Open table
                    </Link>
                  </FancyCard>
                );
              } else if (a.type === "blog_mate_req" && a.postId) {
                card = <MateRequestCard a={a} isNew={isNew} />;
              } else if (a.type === "birthday") {
                card = <BirthdayCard a={a} />;
              } else if (a.type === "color_purchase_request" && a.requestId) {
                card = <ColorRequestCard a={a} />;
              } else if ((a.type === "merchant_tag_request" || a.type === "mentor_tag_request") && a.requestId) {
                card = <TagRequestCard a={a} username={username} uid={user.uid} />;
              } else if (a.type === "mentor_renew_request" && a.requestId) {
                card = (
                  <div className={`my-1.5 rounded-[20px] border-2 border-[#FFD35A] bg-white p-3.5 text-[#16264A] ${isNew ? "shadow-[0_8px_18px_rgba(224,161,0,.3)]" : "shadow-sm"}`}>
                    <div className="flex items-center gap-2">
                      <span className="text-[14px] font-extrabold">🔁 Renewal request</span>
                      <span className="ml-auto text-[11px] text-[#8A96AB]">{shortTime(a.createdAtMs)}</span>
                      {isNew && <span className="rounded-full bg-[#FFF4D6] px-2 py-0.5 text-[10px] font-extrabold text-[#8A5A00]">NEW</span>}
                    </div>
                    <p className="mt-1 whitespace-pre-wrap break-words text-[13px] leading-[18px] text-[#2E3B4E]">{a.text}</p>
                    <RenewDecider uid={a.requestId} />
                  </div>
                );
              } else if (a.type === "mentor_renewal" || a.type === "merchant_renewal") {
                card = <RenewalCard a={a} isNew={isNew} me={username} />;
              } else if (a.type === "moderation") {
                card = <ModerationCard a={a} isNew={isNew} />;
              } else if (a.type === "gift" && a.fromUsername.trim()) {
                card = <GiftAlertCard a={a} isNew={isNew} me={username} />;
              } else if (a.type === "friend_request" && a.fromUsername.trim()) {
                card = <FriendRequestCard a={a} username={username} />;
              } else if (a.type === "mentor_request" && a.requestId) {
                card = (
                  <FancyCard top="#2B5FD9" bottom="#1B2A5C">
                    <p className="text-sm font-bold">💼 Mentor Tag Request</p>
                    <p className="mt-1 text-[13px]">@{a.fromUsername} sent you a tag request.</p>
                    <Link href="/mentor" className="text-xs text-[#8FA0C9] underline">
                      Review and accept or cancel it from your Mentor Dashboard → Requests tab.
                    </Link>
                  </FancyCard>
                );
              } else {
                // 💭 a /feel with me (and @mentions): tap → that room
                const mentionRoom = a.type === "mention" || a.type === "feel" ? inviteRoom(a) : "";
                const href =
                  a.type === "friend_request" || a.type === "friend_request_accepted" || a.type === "friend_removed"
                    ? "/friends"
                    : a.type === "report"
                      ? "/secret/reports"
                      : mentionRoom
                      ? roomHref(mentionRoom)
                      : a.type === "blog" && a.postId
                      ? `/feed/${encodeURIComponent(a.postId)}`
                      : a.type === "profile_view" && a.fromUsername.trim()
                      ? `/profile/${encodeURIComponent(a.fromUsername.trim())}`
                      : undefined;
                card = <AlertRow a={a} isNew={isNew} href={href} />;
              }
              return (
                <div key={a.id}>
                  {header && (
                    <div className="flex items-center gap-2.5 pb-0.5 pl-1 pt-2.5">
                      <span className="text-[11px] font-extrabold uppercase tracking-[1.2px] text-[#55658F]">{day}</span>
                      <span className="h-px flex-1 bg-[#D5DCEB]" />
                    </div>
                  )}
                  {card}
                </div>
              );
            })
          )}
        </div>
      </section>
    </PageShell>
  );
}

// 🛡 who kicked / banned / suspended whom (miglife 2026-12-04): their profiles, the room, Unsuspend
const ipAdminCall = httpsCallable<{ action: string; username: string; suspended: boolean }, { ok?: boolean }>(functions, "ipAdmin");
function ModerationCard({ a, isNew }: { a: Alert; isNew: boolean }) {
  const [undone, setUndone] = useState("");
  const look: Record<string, [string, string, string, string]> = {
    kick: ["👢", "Kick", "#FFB74D", "#E65100"],
    ban: ["⛔", "Room ban", "#FF8A80", "#C62828"],
    suspend: ["🚫", "ID suspended", "#9B5DE5", "#5B2A86"],
    unsuspend: ["✅", "ID unsuspended", "#5EE08F", "#14A044"],
    unban: ["✅", "Unban", "#5EE08F", "#14A044"],
  };
  const [icon, title, top, bottom] = look[a.modAction] || ["🛡", "Moderation", "#FF8A80", "#C62828"];
  const pill = "rounded-full bg-[#EEF4FF] px-2.5 py-1 text-[11.5px] font-extrabold text-[#2F63D6]";
  const unsuspend = async () => {
    if (undone) return;
    setUndone("…");
    try {
      await ipAdminCall({ action: "suspend", username: a.targetUsername, suspended: false });
      setUndone("✓ Unsuspended");
    } catch (e: any) {
      setUndone(`✕ ${String(e?.message || "Failed").slice(0, 40)}`);
    }
  };
  return (
    <div className="relative my-[3px] overflow-hidden rounded-[18px] border bg-white px-4 py-3" style={{ borderColor: isNew ? `${bottom}8C` : "#E1E6F0", boxShadow: isNew ? "0 4px 12px rgba(0,0,0,.12)" : "0 1px 3px rgba(0,0,0,.08)" }}>
      <span aria-hidden className="absolute left-0 top-1/2 h-16 w-1 -translate-y-1/2 rounded-r" style={{ background: `linear-gradient(${top},${bottom})` }} />
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[20px]" style={{ background: `linear-gradient(${top},${bottom})` }}>{icon}</span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center">
            <b className="flex-1 text-[12px] font-black" style={{ color: bottom }}>{title}</b>
            <span className="text-[11px] text-gray-400">{new Date(a.createdAtMs).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
          </div>
          <p className="mt-0.5 text-[14px] leading-[19px] text-[#1B2440]">{a.text}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {a.targetUsername && <Link href={`/profile/${encodeURIComponent(a.targetUsername)}`} className={pill}>👤 {a.targetUsername}</Link>}
            {a.fromUsername && <Link href={`/profile/${encodeURIComponent(a.fromUsername)}`} className={pill}>👤 {a.fromUsername}</Link>}
            {a.roomName && <Link href={roomHref(a.roomName)} className={pill}>🏠 Room</Link>}
            {a.modAction === "suspend" && a.targetUsername && (
              <button type="button" onClick={unsuspend} className="rounded-full bg-[#FDE2E4] px-2.5 py-1 text-[11.5px] font-extrabold text-[#C62828]">{undone || "↩ Unsuspend"}</button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// 🤝 "anima wants to add you as a MigMate" — ✓ Join / ✕ No thanks (blog mateRespond)
const blogMateCall = httpsCallable<Record<string, unknown>, { ok?: boolean; changed?: boolean }>(functions, "blog");
function MateRequestCard({ a, isNew }: { a: { id: string; text: string; postId: string; createdAtMs: number }; isNew: boolean }) {
  const [done, setDone] = useState<"" | "yes" | "no">("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const answer = async (accept: boolean) => {
    setBusy(true);
    setErr("");
    try {
      await blogMateCall({ action: "mateRespond", postId: a.postId, accept });
      setDone(accept ? "yes" : "no");
      await updateDoc(doc(db, "alerts", a.id), { read: true }).catch(() => {});
    } catch (e) {
      setErr(String((e as { message?: string })?.message || "Something went wrong."));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className={`my-1.5 rounded-[20px] border-2 border-[#BFD7F2] bg-white p-3.5 text-[#16264A] ${isNew ? "shadow-[0_8px_18px_rgba(37,99,235,.25)]" : "shadow-sm"}`}>
      <div className="flex items-center gap-2">
        <span className="text-[14px] font-extrabold">🤝 MigMates</span>
        <span className="ml-auto text-[11px] text-[#8A96AB]">{new Date(a.createdAtMs).toLocaleString()}</span>
        {isNew && <span className="rounded-full bg-[#EEF4FF] px-2 py-0.5 text-[10px] font-extrabold text-[#2563EB]">NEW</span>}
      </div>
      <p className="mt-1 whitespace-pre-wrap break-words text-[13px] leading-[18px] text-[#2E3B4E]">{a.text}</p>
      {done ? (
        <p className="mt-2 text-[13px] font-bold text-[#15803D]">{done === "yes" ? "✓ You joined — your name shows on this Mig." : "✕ Not added."}</p>
      ) : (
        <div className="mt-2.5 flex gap-2">
          <button type="button" disabled={busy} onClick={() => answer(true)} className="flex-1 rounded-xl bg-gradient-to-b from-[#4ADE80] to-[#16A34A] py-2 text-[13px] font-black text-white shadow-[0_3px_0_#15803D] disabled:opacity-50">
            ✓ Join
          </button>
          <button type="button" disabled={busy} onClick={() => answer(false)} className="flex-1 rounded-xl bg-gradient-to-b from-white to-[#FEE2E2] py-2 text-[13px] font-black text-[#DC2626] shadow-[0_3px_0_#F5B4B4] disabled:opacity-50">
            ✕ No thanks
          </button>
        </div>
      )}
      <Link href={`/feed/${encodeURIComponent(a.postId)}`} className="mt-2 inline-block text-[12px] font-bold text-[#2563EB]">
        See the Mig ›
      </Link>
      {err && <p className="mt-1 text-[12px] font-bold text-[#DC2626]">{err}</p>}
    </div>
  );
}

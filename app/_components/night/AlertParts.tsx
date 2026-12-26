"use client";

// 🌙 The rows of Alerts, like the app's NightAlerts.kt. app/alerts/page.tsx loads the
// alerts, marks them read and answers the requests; this file only draws.
import Link from "next/link";
import { NightAvatar, NightIcon, NIGHT_PRIMARY, NIGHT_SECONDARY } from "./parts";
import { withEmotes } from "../Emote";
import type { NightIconName } from "../../../lib/nightIcons";

/** "Just now", "2 min ago", "3 h ago", "Yesterday, 9:14 PM", "4 Dec, 9:14 PM" */
export function alertTime(ms: number): string {
  if (ms <= 0) return "Just now";
  const now = Date.now();
  const min = Math.floor((now - ms) / 60_000);
  if (min < 1) return "Just now";
  if (min < 60) return `${min} min ago`;
  const d = new Date(ms);
  const clock = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  if (d.toDateString() === new Date(now).toDateString()) return `${Math.floor(min / 60)} h ago`;
  if (d.toDateString() === new Date(now - 86_400_000).toDateString()) return `Yesterday, ${clock}`;
  return `${d.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}, ${clock}`;
}

/** An alert's line icon and its round colour. */
function lookOf(type: string): [NightIconName, string] {
  const blue = "linear-gradient(135deg,#3D7BFF,#8B5CFF)";
  const warm = "linear-gradient(135deg,#FF9A3D,#FF4D7D)";
  const gold = "linear-gradient(135deg,#FFD25E,#F09A1A)";
  const green = "linear-gradient(135deg,#35D79B,#159A86)";
  const red = "linear-gradient(135deg,#FF7A8E,#D02947)";
  switch (type) {
    case "blog": return ["news", green];
    case "feel": return ["heart", blue];
    case "story_reaction": return ["smile", warm];
    case "report": return ["flag", red];
    case "birthday": case "birthday_wish": return ["cake", warm];
    case "gift": case "gift_contest_win": return ["gift", warm];
    case "coin_transfer": case "transfer": case "mentor_recharge": return ["coinIn", gold];
    case "welcome_bonus": return ["sparkles", gold];
    case "level_change": return ["star", blue];
    case "trail_settlement": case "mentor_earning": return ["work", green];
    case "luxury_bet_refund": case "lowcard_entry_refund": case "refund": return ["ret", green];
    case "coin_adjustment": return ["wallet", red];
    case "role_change": return ["shield", blue];
    case "entry_effect": return ["sparkles", warm];
    case "special_color": case "special_color_request": return ["crown", gold];
    case "friend_request": return ["userplus", blue];
    case "friend_request_accepted": return ["usercheck", blue];
    case "profile_view": return ["eye", blue];
    case "kick": return ["boot", warm];
    case "ban": case "suspend": return ["ban", red];
    case "unban": case "unsuspend": return ["check", green];
    case "moderation": return ["shield", red];
    case "mention": return ["at", blue];
    case "game_invite": case "tp_invite": return ["games", blue];
    case "color_purchase_request": case "color_purchase_result": return ["palette", green];
    case "mentor_renewal": case "merchant_renewal": case "mentor_renew_request": return ["hourglass", gold];
    case "mentor_renew_declined": return ["close", red];
    case "merchant_tag_request": case "mentor_tag_request": case "mentor_request":
    case "merchant_tag_request_approved": case "mentor_tag_request_approved": return ["tag", blue];
    default: return ["bell", "linear-gradient(135deg,#6F69A0,#4F4977)"];
  }
}

/** Alerts that are about a person show the person's photo. */
export const ALERT_PEOPLE = new Set(["friend_request", "friend_request_accepted", "profile_view", "mention", "blog", "story_reaction", "birthday_wish", "feel", "blog_mate_req", "merchant_tag_request", "mentor_tag_request", "mentor_request", "color_purchase_request"]);

export const ALERT_KINDS: [string, string][] = [
  ["all", "All"], ["gifts", "Gifts"], ["friends", "Friends"], ["mentions", "Mentions"], ["coins", "Coins"],
  ["requests", "Requests"], ["games", "Games"], ["moderation", "Moderation"], ["system", "System"],
];

/** Which chip on top of Alerts shows this kind. */
export function alertKind(type: string): string {
  if (["gift", "gift_contest_win"].includes(type)) return "gifts";
  if (["friend_request", "friend_request_accepted", "profile_view", "birthday_wish"].includes(type)) return "friends";
  if (["blog", "blog_mate_req", "feel", "story_reaction", "mention"].includes(type)) return "mentions";
  if (["coin_transfer", "transfer", "welcome_bonus", "trail_settlement", "mentor_earning", "luxury_bet_refund", "lowcard_entry_refund", "refund", "mentor_recharge", "coin_adjustment"].includes(type)) return "coins";
  if (["special_color", "special_color_request", "color_purchase_request", "color_purchase_result", "mentor_renewal", "merchant_renewal", "mentor_renew_request", "mentor_renew_declined", "merchant_tag_request", "mentor_tag_request", "mentor_request", "merchant_tag_request_approved", "mentor_tag_request_approved"].includes(type)) return "requests";
  if (["game_invite", "tp_invite"].includes(type)) return "games";
  if (type === "moderation") return "moderation";
  return "system";
}

/** The round picture already says it: "🚫 rafi was banned" → "rafi was banned". */
const noLeadEmoji = (text: string) => text.replace(/^[\p{So}\p{Emoji_Modifier}\u200D\uFE0F\s]+/u, "") || text;

/** The names in the line stand out: the first time each shows up as a whole word. */
function boldNames(text: string, bold: string[]): React.ReactNode {
  const marks: [number, number][] = [];
  const low = text.toLowerCase();
  const word = (c: string | undefined) => !!c && /[\p{L}\p{N}_]/u.test(c);
  for (const w of new Set(bold.map((b) => b.trim()).filter((b) => b.length > 1))) {
    let i = low.indexOf(w.toLowerCase());
    while (i >= 0) {
      const end = i + w.length;
      if (!word(text[i - 1]) && !word(text[end])) {
        if (!marks.some(([a, b]) => i < b && end > a)) marks.push([i, end]);
        break;
      }
      i = low.indexOf(w.toLowerCase(), i + 1);
    }
  }
  marks.sort((a, b) => a[0] - b[0]);
  const out: React.ReactNode[] = [];
  let at = 0;
  marks.forEach(([a, b], n) => {
    if (a > at) out.push(<span key={`t${n}`}>{withEmotes(text.slice(at, a), 15)}</span>);
    out.push(<b key={`b${n}`} className="font-bold">{text.slice(a, b)}</b>);
    at = b;
  });
  if (at < text.length) out.push(<span key="end">{withEmotes(text.slice(at), 15)}</span>);
  return out;
}

type RowProps = {
  type: string;
  who: string;
  text: string;
  at: number;
  isNew: boolean;
  /** other words that stand out (a room, a gift) */
  bold?: string[];
  pic?: React.ReactNode;
  emoji?: string;
  /** where the line itself leads (only for rows without buttons) */
  href?: string;
  /** buttons, a gift's words … */
  children?: React.ReactNode;
};

export function AlertRow({ type, who, text, at, isNew, bold = [], pic, emoji, href, children }: RowProps) {
  const [icon, colors] = lookOf(type);
  const circle =
    who && ALERT_PEOPLE.has(type) ? (
      <NightAvatar name={who} size={44} />
    ) : (
      <span data-nodark="" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[21px] text-white" style={{ background: colors }}>
        {pic || emoji || <NightIcon name={icon} size={20} />}
      </span>
    );
  const words = (
    <>
      <p data-notranslate="" className="whitespace-pre-wrap break-words text-[15px] leading-[21px]">
        {boldNames(noLeadEmoji(text), [who, ...bold])}
      </p>
      <p className="mt-px text-[13px] text-[var(--nt-muted)]">{alertTime(at)}</p>
    </>
  );
  return (
    <div className="px-5">
      <div className="flex gap-[13px] border-b border-[var(--nt-line)] py-[13px]">
        {who ? (
          <Link href={`/profile/${encodeURIComponent(who)}`} aria-label={who} className="h-11 shrink-0 rounded-full">
            {circle}
          </Link>
        ) : (
          circle
        )}
        <div className="min-w-0 flex-1">
          {href ? (
            <Link href={href} className="block">
              {words}
            </Link>
          ) : (
            words
          )}
          {children}
        </div>
        {isNew && <span aria-label="New" className="mt-[7px] h-2 w-2 shrink-0 rounded-full bg-[#FF7A1A]" />}
      </div>
    </div>
  );
}

/** An alert that waits for my yes or no. result null = still open; "loading" = not known yet. */
export function AlertAsk({
  sub, result, yes = "Accept", no = "Decline", done = "Accepted", busy, error, linkText, linkHref, onYes, onNo, ...row
}: Omit<RowProps, "children" | "href"> & {
  sub?: string;
  result: string | null;
  yes?: string;
  no?: string;
  done?: string;
  busy: boolean;
  error?: string;
  linkText?: string;
  linkHref?: string;
  onYes: () => void;
  onNo: () => void;
}) {
  const good = result === "approved" || result === "accepted";
  return (
    <AlertRow {...row}>
      {sub && <p className="mt-1 text-[13.5px] font-medium text-[var(--nt-soft)]">{sub}</p>}
      {result === "loading" ? (
        <div className="h-1" />
      ) : result === null ? (
        <div className="mb-[3px] mt-2.5 flex gap-[9px]">
          <button type="button" disabled={busy} onClick={onYes} className={`${NIGHT_PRIMARY} h-[38px] px-5 text-[14px]`}>
            {busy ? "…" : yes}
          </button>
          <button type="button" disabled={busy} onClick={onNo} className={`${NIGHT_SECONDARY} h-[38px] px-5 text-[14px]`}>
            {busy ? "…" : no}
          </button>
        </div>
      ) : (
        <p className={`mt-2 flex items-center gap-[7px] text-[14px] font-semibold ${good ? "text-[#22C98A]" : "text-[var(--nt-muted)]"}`}>
          <NightIcon name={good ? "check" : "close"} size={16} />
          {good ? done : result === "cancelled" ? "Cancelled" : "Declined"}
        </p>
      )}
      {error && <p className="mt-1.5 text-[13px] font-medium text-[var(--nt-error)]">{error}</p>}
      {linkText && linkHref && (
        <Link href={linkHref} className="mt-1 inline-block py-1 text-[14px] font-semibold text-[var(--nt-link)]">
          {linkText}
        </Link>
      )}
    </AlertRow>
  );
}

/** A small button under an alert ("Say thanks", a room, "Unsuspend"). */
export function AlertChip({ icon, text, tint = "var(--nt-ink)", href, onClick, disabled }: {
  icon: NightIconName; text: string; tint?: string; href?: string; onClick?: () => void; disabled?: boolean;
}) {
  const cls = "inline-flex h-9 min-w-0 items-center gap-[7px] rounded-full bg-[var(--nt-raise)] px-[13px] text-[13.5px] font-semibold disabled:opacity-60";
  const body = (
    <>
      <NightIcon name={icon} size={15} />
      <span className="truncate">{text}</span>
    </>
  );
  if (href) return <Link href={href} className={cls} style={{ color: tint }}>{body}</Link>;
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={cls} style={{ color: tint }}>
      {body}
    </button>
  );
}

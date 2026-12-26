"use client";

import { useEffect, useRef, useState } from "react";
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
import { NightChip, NightEmpty, NightIcon, NightRound, NIGHT_PRIMARY, NIGHT_SECONDARY } from "../_components/night/parts";
import { AlertAsk, AlertChip, AlertRow, ALERT_KINDS, ALERT_PEOPLE, alertKind } from "../_components/night/AlertParts";
import { useSenderColors } from "../../lib/senderColors";
import { withEmotes } from "../_components/Emote";
import { GiftImg } from "../_components/GiftImg";

// The app's Alerts page (AlertsPage): the NEWEST 100 alerts, Today / Earlier,
// filter chips on top, one row per alert, and the requests (friend, tag,
// Style Studio) answered right here. The rows are in night/AlertParts.tsx.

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

const dayKey = (ms: number) => new Date(ms).toDateString();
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

// 🎁 A gift you got: the gift's own picture, the sender's words, the room it was
// sent in and Say thanks (opens a private chat with the sender — unless they locked
// their profile and I am not their friend: then it only says so).
function GiftAlert({ a, isNew, me }: { a: Alert; isNew: boolean; me: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [lockedNote, setLockedNote] = useState("");
  const icon = a.giftIcon && Array.from(a.giftIcon).length <= 8 ? a.giftIcon : "🎁";
  const pic = useGiftPic(a.giftName);
  const from = a.fromUsername.trim();
  const name = a.giftName || "a gift";
  return (
    <AlertRow
      type="gift"
      who={from}
      text={`${from} sent you ${name}`}
      at={a.createdAtMs}
      isNew={isNew}
      bold={[name]}
      emoji={icon}
      pic={pic ? <GiftImg src={pic} fallback={icon} className="h-[31px] w-[31px] object-contain" /> : undefined}
    >
      {a.giftMessage && (
        <p data-notranslate="" className="mt-[9px] w-fit max-w-full whitespace-pre-wrap break-words rounded-[5px_17px_17px_17px] bg-[var(--nt-raise)] px-[13px] py-[9px] text-[14.5px] leading-5">
          {withEmotes(a.giftMessage, 14)}
        </p>
      )}
      <div className="mb-0.5 mt-2.5 flex gap-2">
        <AlertChip
          icon="heart"
          text={busy ? "…" : "Say thanks"}
          tint="#FF4D7D"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            const locked = await chatLockedFor(me, from);
            setBusy(false);
            if (locked) setLockedNote(lockedChatText(from));
            else router.push(chatHref(from));
          }}
        />
        {a.roomName && <AlertChip icon="door" text={a.roomName} href={roomHref(a.roomName)} />}
      </div>
      {lockedNote && <p className="mt-[7px] text-[13px] font-medium text-[var(--nt-soft)]">{lockedNote}</p>}
    </AlertRow>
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
function ColorRequestCard({ a, isNew }: { a: Alert; isNew: boolean }) {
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
    <AlertAsk
      type={a.type}
      who={a.fromUsername}
      text={`${a.fromUsername} wants ${a.colorName || "a color"} from the Style Studio`}
      at={a.createdAtMs}
      isNew={isNew}
      sub={a.price > 0 ? `${a.price.toLocaleString("en-US")} coins${a.durationDays > 0 ? ` · ${a.durationDays} days` : ""}` : ""}
      result={result}
      busy={busy}
      error={error}
      onYes={() => act(true)}
      onNo={() => act(false)}
    />
  );
}

const founderSpecialColor = httpsCallable<{ action: "approve" | "reject"; id: string }, { ok?: boolean }>(functions, "founderSpecialColor");

// 🌈 VIP Subscription request (miglife only gets it): Approve / Reject here, like
// the app. The server takes the coins on Approve and asks for the open Secret.
function VipRequestCard({ a, isNew }: { a: Alert; isNew: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [locked, setLocked] = useState(false);
  const [local, setLocal] = useState<string | null>(null);
  const [live, setLive] = useState<string | null>(null);
  useEffect(
    () => onSnapshot(doc(db, "special_color_requests", a.requestId), (s) => setLive(s.get("status") || null), () => {}),
    [a.requestId]
  );
  const result = a.resolution || (live === "approved" || live === "rejected" ? live : null) || local;
  const act = async (approve: boolean) => {
    setBusy(true);
    setError("");
    setLocked(false);
    try {
      await founderSpecialColor({ action: approve ? "approve" : "reject", id: a.requestId });
      setLocal(approve ? "approved" : "rejected");
      // (the alerts rule takes "approved" / "cancelled" only)
      await updateDoc(doc(db, "alerts", a.id), { read: true, resolved: true, resolution: approve ? "approved" : "cancelled" }).catch(() => {});
    } catch (e: any) {
      const msg = String(e?.message || "");
      const secret = msg.includes("Open miGlife secret first");
      setLocked(secret);
      setError(secret ? "🔒 Open miGlife secret first, then tap again." : msg || "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <AlertAsk
      type={a.type}
      who={a.fromUsername}
      text="VIP Subscription request"
      at={a.createdAtMs}
      isNew={isNew}
      sub={a.text.replace(/^🌈 VIP Subscription request: /, "")}
      result={result === "cancelled" ? "rejected" : result}
      yes="Approve"
      no="Reject"
      done="Approved"
      busy={busy}
      error={error}
      linkText={locked ? "Open miGlife secret" : undefined}
      linkHref={locked ? "/secret" : undefined}
      onYes={() => act(true)}
      onNo={() => act(false)}
    />
  );
}

// 🏪 Merchant / 💼 Mentor tag request: same Firestore writes as the app.
function TagRequestCard({ a, isNew }: { a: Alert; isNew: boolean }) {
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
    <AlertAsk
      type={a.type}
      who={a.fromUsername}
      text={`${a.fromUsername} wants to tag you`}
      at={a.createdAtMs}
      isNew={isNew}
      sub={`Tag amount ${a.amount} coins${merchant ? ` · Merchant bonus ${a.rate}%` : ""}`}
      result={done === "approved" || done === "cancelled" ? done : null}
      yes="Approve"
      no="Cancel"
      done="Approved"
      busy={busy}
      error={error}
      onYes={approve}
      onNo={cancel}
    />
  );
}

// 🤝 Friend request — accept or reject it right here (like the app). Reads the
// live request(s) from this person, so one already answered on the Friends
// page shows its result instead of buttons. Duplicates are all closed.
function FriendRequestCard({ a, isNew, username }: { a: Alert; isNew: boolean; username: string }) {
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
    <AlertAsk
      type={a.type}
      who={requester}
      text={`${requester} wants to be your friend`}
      at={a.createdAtMs}
      isNew={isNew}
      result={result === "pending" ? null : result}
      done="You are friends now"
      busy={busy}
      error={error}
      onYes={() => answer(true)}
      onNo={() => answer(false)}
    />
  );
}

export default function AlertsPage() {
  const router = useRouter();
  const { user, username, loading } = useCurrentUser();
  const [alerts, setAlerts] = useState<Alert[] | null>(null);
  const [filter, setFilter] = useState("all");
  // photos for the alerts that are about a person
  useSenderColors((alerts || []).filter((a) => ALERT_PEOPLE.has(a.type)).map((a) => a.fromUsername.trim()).filter(Boolean));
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
      <PageShell light pale noTopBar>
        <div data-night="" data-nodark="" className="nt mx-auto min-h-dvh max-w-[520px]">
          <p className="py-20 text-center text-[15px] text-[var(--nt-muted)]">Loading…</p>
        </div>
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
  const shown = filter === "all" ? list : list.filter((a) => alertKind(a.type) === filter);
  const newCount = initialUnread?.size ?? list.filter((a) => !a.read).length;
  const groupOf = (a: Alert) => (a.createdAtMs <= 0 || dayKey(a.createdAtMs) === dayKey(Date.now()) ? "Today" : "Earlier");

  const row = (a: Alert) => {
    const isNew = initialUnread?.has(a.id) === true;
    const from = a.fromUsername.trim();
    const room = a.type === "game_invite" ? inviteRoom(a) : "";
    const plain = { type: a.type, who: from, text: a.text, at: a.createdAtMs, isNew };
    if (a.type === "game_invite" && room)
      return (
        <AlertRow {...plain} bold={[room]}>
          <Link href={roomHref(room)} className={`${NIGHT_PRIMARY} mb-[3px] mt-2.5 h-[38px] px-5 text-[14px]`}>
            Open the table
          </Link>
        </AlertRow>
      );
    if (a.type === "blog_mate_req" && a.postId) return <MateRequest a={a} isNew={isNew} />;
    if (a.type === "birthday") return <div className="px-[18px] py-1.5"><BirthdayCard a={a} /></div>;
    if (a.type === "color_purchase_request" && a.requestId) return <ColorRequestCard a={a} isNew={isNew} />;
    if (a.type === "special_color_request" && a.requestId) return <VipRequestCard a={a} isNew={isNew} />;
    if ((a.type === "merchant_tag_request" || a.type === "mentor_tag_request") && a.requestId) return <TagRequestCard a={a} isNew={isNew} />;
    if (a.type === "mentor_renew_request" && a.requestId)
      return (
        <div className="px-[18px] py-1.5">
          <div className="rounded-[22px] border border-[#FFC83D]/60 bg-[var(--nt-surface)] p-4">
            <div className="flex items-center gap-2">
              <NightIcon name="hourglass" size={17} className="text-[#F09A1A]" />
              <span className="min-w-0 flex-1 text-[14.5px] font-bold">Renewal request</span>
              <span className="text-[12px] text-[var(--nt-muted)]">{shortTime(a.createdAtMs)}</span>
              {isNew && <span aria-label="New" className="h-2 w-2 rounded-full bg-[#FF7A1A]" />}
            </div>
            <p className="mt-1.5 whitespace-pre-wrap break-words text-[13.5px] leading-[19px] text-[var(--nt-soft)]">{a.text}</p>
            <RenewDecider uid={a.requestId} />
          </div>
        </div>
      );
    if (a.type === "mentor_renewal" || a.type === "merchant_renewal") return <div className="px-[18px]"><RenewalCard a={a} isNew={isNew} me={username} /></div>;
    if (a.type === "moderation") return <ModerationAlert a={a} isNew={isNew} />;
    if (a.type === "gift" && from) return <GiftAlert a={a} isNew={isNew} me={username} />;
    if (a.type === "friend_request" && from) return <FriendRequestCard a={a} isNew={isNew} username={username} />;
    if (a.type === "mentor_request" && a.requestId)
      return (
        <AlertRow {...plain} text={`${from} sent you a mentor tag request`}>
          <Link href="/mentor" className="mt-1 block text-[13.5px] text-[var(--nt-soft)] underline underline-offset-2">
            Answer it in your Mentor Dashboard, in the Requests tab.
          </Link>
        </AlertRow>
      );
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
              : a.type === "profile_view" && from
                ? `/profile/${encodeURIComponent(from)}`
                : undefined;
    // a gift alert shows the gift itself (its own icon)
    const giftIcon = a.type === "gift" && a.giftIcon && Array.from(a.giftIcon).length <= 8 ? a.giftIcon : "";
    return <AlertRow {...plain} bold={[a.roomName]} emoji={giftIcon} href={href} />;
  };

  return (
    <PageShell light pale noTopBar>
      {/* 🌙 Night look, like the app */}
      <section data-night="" data-nodark="" className="nt mx-auto min-h-dvh max-w-[520px] pb-7">
        <div className="flex items-center gap-[13px] px-[18px] pb-3.5 pt-[max(10px,env(safe-area-inset-top))]">
          <NightRound icon="back" label="Back" onClick={() => (window.history.length > 1 ? router.back() : router.push("/me"))} />
          <h1 className="nt-display min-w-0 flex-1 truncate text-[27px] font-extrabold">Alerts</h1>
          {newCount > 0 && (
            <button type="button" onClick={() => setInitialUnread(new Set())} className="rounded-xl p-1.5 text-[14.5px] font-semibold text-[var(--nt-link)]">
              Mark all read
            </button>
          )}
        </div>
        <div className="no-scrollbar flex gap-2 overflow-x-auto px-[18px]">
          {ALERT_KINDS.map(([k, label]) => (
            <NightChip key={k} text={label} on={k === filter} onClick={() => setFilter(k)} />
          ))}
        </div>

        <div className="pt-1">
          <div className="px-[18px]">
            <PushToggle />
          </div>
          {loadError && <p className="mx-[18px] mt-2 rounded-2xl bg-[var(--nt-raise)] px-3.5 py-2.5 text-[13.5px] font-medium text-[var(--nt-error)]">Alerts could not load: {loadError}</p>}
          {alerts === null ? (
            <p className="py-10 text-center text-[15px] text-[var(--nt-muted)]">Loading…</p>
          ) : shown.length === 0 ? (
            <NightEmpty title={filter === "all" ? "No alerts yet" : "Nothing here yet"} text="Gifts, coins, friend requests and invites show up here.">
              {filter !== "all" && (
                <button type="button" onClick={() => setFilter("all")} className={`${NIGHT_SECONDARY} h-11 px-6 text-[14.5px]`}>
                  See all alerts
                </button>
              )}
            </NightEmpty>
          ) : (
            shown.map((a, i) => (
              <div key={a.id}>
                {(i === 0 || groupOf(shown[i - 1]) !== groupOf(a)) && <p className="px-5 pb-1 pt-4 text-[14px] font-semibold text-[var(--nt-muted)]">{groupOf(a)}</p>}
                {row(a)}
              </div>
            ))
          )}
        </div>
      </section>
    </PageShell>
  );
}

// 🛡 who kicked / banned / suspended whom (miglife 2026-12-04): their profiles, the room, Unsuspend
const ipAdminCall = httpsCallable<{ action: string; username: string; suspended: boolean }, { ok?: boolean }>(functions, "ipAdmin");
function ModerationAlert({ a, isNew }: { a: Alert; isNew: boolean }) {
  const [undone, setUndone] = useState("");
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
    <AlertRow type={a.modAction || "moderation"} who="" text={a.text} at={a.createdAtMs} isNew={isNew} bold={[a.targetUsername, a.fromUsername, a.roomName]}>
      <div className="no-scrollbar mt-[9px] flex gap-2 overflow-x-auto">
        {a.targetUsername && <AlertChip icon="user" text={a.targetUsername} href={`/profile/${encodeURIComponent(a.targetUsername)}`} />}
        {a.fromUsername && <AlertChip icon="shield" text={a.fromUsername} href={`/profile/${encodeURIComponent(a.fromUsername)}`} />}
        {a.roomName && <AlertChip icon="door" text={a.roomName} href={roomHref(a.roomName)} />}
        {a.modAction === "suspend" && a.targetUsername && <AlertChip icon="ret" text={undone || "Unsuspend"} tint="var(--nt-error)" onClick={unsuspend} />}
      </div>
    </AlertRow>
  );
}

// 🤝 "anima wants to add you as a MigMate" — ✓ Join / ✕ No thanks (blog mateRespond)
const blogMateCall = httpsCallable<Record<string, unknown>, { ok?: boolean; changed?: boolean }>(functions, "blog");
function MateRequest({ a, isNew }: { a: Alert; isNew: boolean }) {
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
    <AlertAsk
      type="blog_mate_req"
      who={a.fromUsername.trim()}
      text={a.text}
      at={a.createdAtMs}
      isNew={isNew}
      result={done === "yes" ? "accepted" : done === "no" ? "rejected" : null}
      yes="Join"
      no="No thanks"
      done="You joined. Your name shows on this Mig"
      busy={busy}
      error={err}
      linkText="See the Mig"
      linkHref={`/feed/${encodeURIComponent(a.postId)}`}
      onYes={() => answer(true)}
      onNo={() => answer(false)}
    />
  );
}

"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { WalletSecuritySheet } from "../_components/WalletSecurity";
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
  startAfter,
  type QueryDocumentSnapshot,
  Timestamp,
  where,
  type DocumentData,
} from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { db, functions } from "../../lib/firebase";
import { transferCapFor, useTransferLimits } from "../../lib/transferLimits";
import { useCurrentUser } from "../../lib/useCurrentUser";
import { PageShell } from "../_components/PageShell";
import { latestGifts } from "../../lib/giftActivity";
import { isMainFounderName, useFounderPerms } from "../../lib/founder";
import { useIsClassic } from "../../lib/uiStyle";

// My Account / wallet, same data as the app's account page: users/{uid}.balance,
// users/{uid}/coin_transactions and gift_activity. Coins only ever move through
// the Cloud Functions (verifySecurityPin → transferCoins); the web never writes
// a balance.

const ensureCoinAccount = httpsCallable(functions, "ensureCoinAccount");
const getUserByUsername = httpsCallable<{ username: string }, { uid: string; username: string }>(
  functions,
  "getUserByUsername"
);
const verifySecurityPin = httpsCallable<{ pin: string }, { valid: boolean; locked?: boolean }>(
  functions,
  "verifySecurityPin"
);
const adminAdjustCoins = httpsCallable<{ targetUid: string; delta: number; reason: string; operationId: string }, unknown>(
  functions,
  "adminAdjustCoins"
);
const sendTagRequest = httpsCallable<{ toUsername: string; amount: number }, { ok?: boolean }>(functions, "sendTagRequest");
const getPinStatus = httpsCallable<Record<string, never>, { hasPin?: boolean; isDefault?: boolean }>(functions, "getPinStatus");
const transferCoins = httpsCallable<{ toUid: string; amount: number; operationId: string }, { success: boolean }>(
  functions,
  "transferCoins"
);


type ActCat = "gifts" | "games" | "transfers" | "others";
type Item = { key: string; timeMs: number; title: string; amount: number; icon: string; gift?: boolean; cat?: ActCat; round?: Round; refund?: boolean };
// 🎲 One game round in Activity (C, miglife 2026-12-04), the same as the app's WalletRound
type Round = { game: string; number: number; bets: [string, number][]; win: number; refund: number; winners: string[]; bidCount: number };

// 🗂 Activity categories (the pills above the list)
const ACT_CATS: { key: "all" | ActCat; label: string }[] = [
  { key: "all", label: "🪙 All" },
  { key: "games", label: "🎮 Games" },
  { key: "gifts", label: "🎁 Gifts" },
  { key: "transfers", label: "🤝 Transfers" },
  { key: "others", label: "✨ Other" },
];
const GAME_SOURCES = ["lowcard", "royale", "luxury", "luxury_bet", "teenpatti", "teen_patti", "ludo", "cricket", "twentynine", "29", "trivia", "game"];
function txCat(type: string, source: string): ActCat {
  if (type.startsWith("transfer")) return "transfers";
  if (source === "lucky_user" || source === "lucky_voucher") return "others";
  if (type === "bet" || type.includes("payout") || type.includes("refund") || type.includes("win") || GAME_SOURCES.includes(source)) return "games";
  return "others";
}

const num = (v: unknown) => (typeof v === "number" ? Math.trunc(v) : Number(String(v ?? "").trim()) || 0);
const ms = (v: any) => (v && typeof v.toMillis === "function" ? v.toMillis() : 0);
const lower = (v: unknown) => String(v ?? "").trim().toLowerCase();

function short(value: number): string {
  const a = Math.abs(value);
  // 2 decimals for millions (19.58M), so a 25K gift changes the number
  if (a >= 1_000_000) return `${(Math.trunc(value / 10_000) / 100).toFixed(2)}M`;
  if (a >= 1_000) return `${(value / 1_000).toFixed(1)}K`;
  return String(value);
}

function startOfToday(): number {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

// 🎁 A Gift Shower is ONE line with its total: the server writes all of a
// shower's gifts in one transaction, so they share the exact same time (and
// gift). Single gifts each have their own time.
function giftItems(gifts: { id: string; data: DocumentData }[]): Item[] {
  // 🗂 Folded: all gifts to the same person in the same room become ONE line
  // (count, total coins, the latest time), so a long list stays short.
  const groups = new Map<string, { id: string; time: number; room: string; to: string; total: number; count: number; names: Set<string> }>();
  const combos: Item[] = [];
  for (const g of gifts) {
    const time = ms(g.data.createdAt);
    if (time <= 0) continue;
    const room = String(g.data.roomId || "").startsWith("private_") || !g.data.roomId ? "private chat" : String(g.data.roomId);
    const to = String(g.data.toUsername || "user");
    // 🔥 2026-12-12: a Super Combo (count > 1, or a join) is its own line, not folded into "Sent Rose to …"
    const n = Number(g.data.count || 1);
    if (n > 1) {
      combos.push({
        key: `combo_${g.id}`,
        timeMs: time,
        title: `🔥 Combo ${String(g.data.giftName || "Gift")} ×${n} to ${to} in ${room}`,
        amount: -Math.abs(num(g.data.cost)),
        icon: "🔥",
        gift: true,
        cat: "gifts" as const,
      });
      continue;
    }
    const k = `${room}|${to.toLowerCase()}`;
    const cur = groups.get(k) || { id: g.id, time: 0, room, to, total: 0, count: 0, names: new Set<string>() };
    cur.total += Math.abs(num(g.data.cost));
    cur.count += 1;
    cur.names.add(String(g.data.giftName || "Gift"));
    if (time > cur.time) {
      cur.time = time;
      cur.id = g.id;
    }
    groups.set(k, cur);
  }
  const folded: Item[] = Array.from(groups.values()).map((v) => ({
    key: `gift_${v.room}_${v.to}`,
    timeMs: v.time,
    title:
      v.count === 1
        ? `Sent ${Array.from(v.names)[0]} to ${v.to} in ${v.room}`
        : `🎁 ${v.count} gifts to ${v.to} in ${v.room}`,
    amount: -v.total,
    icon: "🎁",
    gift: true,
    cat: "gifts" as const,
  }));
  return folded.concat(combos);
}

// Luxury Bot pays each winning character separately; shown as one line per round.
function luxuryPayoutRound(t: DocumentData): number {
  const type = lower(t.type);
  const source = lower(t.source);
  const isPayout = type === "payout" || type === "bot_payout" || type === "winning_payout";
  if (!isPayout || source === "lowcard" || source === "lucky_voucher") return 0;
  return num(t.roundNumber ?? t.round);
}

// 🎲 "Luxury Bet|1234" for a coin line that belongs to a game round, else null (same as the app).
function roundKey(t: DocumentData): string | null {
  const type = lower(t.type);
  const source = lower(t.source);
  const round = num(t.roundNumber ?? t.round);
  if (round <= 0) return null;
  const isPayout = type === "payout" || type === "bot_payout" || type === "winning_payout";
  if (!(type === "bet" || type === "win" || type === "refund" || isPayout)) return null;
  if (source === "luxurybet") return `Luxury Bet|${round}`;
  if (source === "lowcard") return `LowCard|${String(t.roomId || "")}|${round}`;
  if (source === "luxurybot") return `Luxury Bot|${round}`;
  if (!source && type !== "bet" && type !== "win" && String(t.reason || "").toLowerCase().includes("luxury bot")) return `Luxury Bot|${round}`;
  if (!source && isPayout && t.character != null) return `Luxury Bot|${round}`;
  return null;
}

function roundItems(txs: { id: string; data: DocumentData }[]): Item[] {
  const groups = new Map<string, DocumentData[]>();
  for (const t of txs) {
    const k = roundKey(t.data);
    if (k) groups.set(k, [...(groups.get(k) || []), t.data]);
  }
  const out: Item[] = [];
  for (const [k, list] of groups) {
    const time = Math.max(...list.map((t) => ms(t.createdAt)));
    if (!(time > 0)) continue;
    const bets = new Map<string, number>();
    let bidCount = 0;
    let win = 0;
    let refund = 0;
    const winners = new Set<string>();
    for (const t of [...list].sort((a, b) => ms(a.createdAt) - ms(b.createdAt))) {
      const type = lower(t.type);
      const amt = Math.abs(num(t.amount));
      if (type === "bet") {
        const who = String(t.character || "").trim() || "Bid";
        bets.set(who, (bets.get(who) || 0) + amt);
        bidCount++;
      } else if (type === "refund") refund += amt;
      else {
        win += amt;
        if (String(t.character || "").trim()) winners.add(String(t.character).trim());
        if (Array.isArray(t.characters)) for (const c of t.characters) if (String(c || "").trim()) winners.add(String(c).trim());
      }
    }
    const game = k.slice(0, k.indexOf("|"));
    const number = num(k.slice(k.lastIndexOf("|") + 1));
    const betTotal = Array.from(bets.values()).reduce((a, b) => a + b, 0);
    out.push({
      key: `round_${k}`,
      timeMs: time,
      title: `${game} #${number}`,
      amount: win + refund - betTotal,
      icon: "🎲",
      cat: "games",
      round: { game, number, bets: Array.from(bets.entries()), win, refund, winners: Array.from(winners), bidCount },
    });
  }
  return out;
}

// Same titles and signs as the app's ledger.
const SPENT_STORED_POSITIVE = ["bet", "transfer_out", "park", "vip_subscription", "admin_deduct"];

function txItem(id: string, t: DocumentData): Item | null {
  const time = ms(t.createdAt);
  if (!time) return null;
  const raw = num(t.amount);
  const type = lower(t.type);
  const source = lower(t.source);
  const round = num(t.roundNumber ?? t.round);
  const reason = String(t.reason || "");
  const charRaw = String(t.character || "");
  const character = (charRaw.includes(" ") ? charRaw.slice(charRaw.indexOf(" ") + 1) : charRaw).trim();
  const r = round > 0 ? ` #${round}` : "";

  let title: string;
  if (type === "bet" && source === "lowcard") title = `LowCard${r} — bid ${short(Math.abs(raw))} coins`;
  else if (type === "bet")
    title = `Luxury Bot${r} — bid ${character ? character + " " : ""}${short(Math.abs(raw))} coins`;
  else if (type === "payout" && source === "lowcard") title = "LowCard winning payout";
  else if (source === "lucky_user") title = "🍀 Lucky User reward";
  else if (source === "launch_bonus") title = "🎉 App Launch & Victory Day Bonus";
  else if (type === "payout" || type === "bot_payout" || type === "winning_payout") title = "Daily Luxury Bot winning payout";
  else if (type.includes("spin") || type.includes("daily_reward") || type === "reward")
    title = reason || `Daily spin reward: ${short(Math.abs(raw))} coins`;
  else if (type.includes("commission") || type.includes("trail")) title = reason || "Team bonus";
  else if (type === "transfer_out") title = `Transfer to ${t.toUsername || "another user"}`;
  else if (type === "transfer_in") title = `Coins received from ${t.fromUsername || "another user"}`;
  else if (type === "admin_adjustment") title = raw >= 0 ? "Coins added by admin" : "Coins deducted by admin";
  else if (type.includes("deposit") || type.includes("add_coins") || type === "credit") title = reason || "Coins added";
  else if (type.includes("withdraw") || type.includes("deduct") || type === "debit") title = reason || "Coins deducted";
  else title = reason || (type ? type.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()) : "Coin activity");

  const amount =
    // money going OUT that the server stores as a positive number: shown as minus
    // (🅿️ /park, 👑 VIP, coins taken by an admin, bets, transfers out)
    SPENT_STORED_POSITIVE.includes(type) && raw > 0 ? -raw : type === "transfer_in" && raw < 0 ? -raw : raw;
  const icon =
    type === "bet"
      ? "🎉"
      : type.includes("spin") || type.includes("reward")
        ? "🎁"
        : type.includes("commission") || type.includes("trail")
          ? "▣"
          : type.startsWith("transfer")
            ? "💸"
            : amount >= 0
              ? "↙"
              : "↗";
  // 🔄 2026-12-10 (miglife): a GAME refund gives a bet back — not income, it comes off "Out"
  const refund = type === "refund" && source !== "room_park" && (round > 0 || (source !== "" && source !== "color"));
  return { key: id, timeMs: time, title, amount, icon, cat: txCat(type, source), refund };
}

export default function WalletPage() {
  const router = useRouter();
  const { user, username, loading } = useCurrentUser();

  const [balance, setBalance] = useState<number | null>(null);
  const [role, setRole] = useState("");
  const [roles, setRoles] = useState<string[]>([]); // the second positions (roles list)
  const [liveTxs, setTxs] = useState<{ id: string; data: DocumentData }[]>([]);
  // 📜 older coin lines, read page by page when a category has too few entries
  // among the newest 30 (a busy player's newest 30 are all bets, so Other /
  // Transfers looked empty)
  const [olderTxs, setOlderTxs] = useState<{ id: string; data: DocumentData }[]>([]);
  const lastSnap = useRef<QueryDocumentSnapshot | null>(null);
  const [olderDone, setOlderDone] = useState(false);
  const [olderBusy, setOlderBusy] = useState(false);
  const autoPages = useRef(0);
  const txs = useMemo(() => {
    const seen = new Set(liveTxs.map((t) => t.id));
    return [...liveTxs, ...olderTxs.filter((t) => !seen.has(t.id))];
  }, [liveTxs, olderTxs]);
  const [gifts, setGifts] = useState<{ id: string; data: DocumentData }[]>([]);
  // 🎁 (miglife 2026-12-04) my newest 50 sent gifts first, 50 more per "Load older" (was 150 each open)
  const [giftLimit, setGiftLimit] = useState(50);
  const giftsMore = gifts.length >= giftLimit;
  const [todayTx, setTodayTx] = useState<DocumentData[]>([]);
  const [todayGifts, setTodayGifts] = useState<DocumentData[]>([]);
  const olderLoaded = useRef(false);
  const todayGiftParts = useRef<{ gift_activity: DocumentData[]; gift_activity_private: DocumentData[] }>({ gift_activity: [], gift_activity_private: [] });

  const [showTransfer, setShowTransfer] = useState(false);
  // 🔐 PIN status (checked when the wallet opens, so Transfer reacts at once):
  // null = not known; true = no own PIN yet (or still the sign-up PIN 123456).
  const [pinNeedsSetup, setPinNeedsSetup] = useState<boolean | null>(null);
  const [showPinPrompt, setShowPinPrompt] = useState(false);
  const [receiver, setReceiver] = useState("");
  const [amount, setAmount] = useState("");
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [showAdjust, setShowAdjust] = useState(false);
  const founderPerms = useFounderPerms();
  // ⚙ Admin coin adjustment: miGlife, or a founder with the Coin Control permission
  const isFounderName = isMainFounderName(username) || founderPerms.can("coin_control");
  // Mentor / merchant: tag the receiver too (5,000+ coins), like the app.
  const [tagAvailable, setTagAvailable] = useState<boolean | null>(null);
  const [tagChecked, setTagChecked] = useState(true);
  const amountIsTagPrice = (role === "mentor" || role === "merchant") && Number(amount) >= 5000;
  const wantsTag = amountIsTagPrice && tagChecked && tagAvailable === true;

  // "Send Credit" from a private chat opens the transfer with that person filled in.
  useEffect(() => {
    const to = new URLSearchParams(window.location.search).get("to");
    if (to) {
      setReceiver(to);
      setShowTransfer(true);
    }
  }, []);

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  useEffect(() => {
    if (!user) return;
    getPinStatus({})
      .then(({ data }) => setPinNeedsSetup(data?.hasPin !== true || data?.isDefault === true))
      .catch(() => setPinNeedsSetup(false)); // can't tell → don't block; the PIN box still guards the transfer
  }, [user]);

  useEffect(() => {
    if (!user || !username) return;
    const userRef = doc(db, "users", user.uid);
    const midnight = Timestamp.fromMillis(startOfToday());
    const offs = [
      onSnapshot(userRef, (s) => {
        setBalance(num(s.get("balance")));
        setRole(lower(s.get("role")));
        setRoles(((s.get("roles") as unknown[]) || []).map((r) => String(r || "").trim().toLowerCase()));
      }),
      onSnapshot(
        query(collection(userRef, "coin_transactions"), orderBy("createdAt", "desc"), limit(100)),
        (s) => {
          setTxs(s.docs.map((d) => ({ id: d.id, data: d.data() })));
          if (!olderLoaded.current) lastSnap.current = s.docs[s.docs.length - 1] ?? null;
          if (s.docs.length < 100) setOlderDone(true);
        },
        (e) => console.error("transactions", e)
      ),
      onSnapshot(
        query(collection(userRef, "coin_transactions"), where("createdAt", ">=", midnight)),
        (s) => setTodayTx(s.docs.map((d) => d.data())),
        (e) => console.error("today tx", e)
      ),
      // today's gifts: public + my private-chat gifts (both are spending)
      ...(["gift_activity", "gift_activity_private"] as const).map((name) =>
        onSnapshot(
          query(collection(db, name), where("fromUsername", "==", username), where("createdAt", ">=", midnight)),
          // the doc id rides along, so today's gifts also join the activity list
          (s) => {
            todayGiftParts.current[name] = s.docs.map((d) => ({ ...d.data(), __id: d.id }));
            setTodayGifts([...todayGiftParts.current.gift_activity, ...todayGiftParts.current.gift_activity_private]);
          },
          (e) => console.error("today gifts", name, e)
        )
      ),
    ];
    ensureCoinAccount({}).catch(() => {});
    return () => offs.forEach((off) => off());
  }, [user, username]);

  // My newest sent gifts (public + private chat). Today's gifts come live from their
  // own listener and join the list, so this is NOT read again for every new gift.
  useEffect(() => {
    if (!username) return;
    latestGifts("fromUsername", username, giftLimit, true)
      .then((docs) => setGifts(docs.map((d) => ({ id: d.id, data: d.data() }))))
      .catch((e) => console.error("gifts", e));
  }, [username, giftLimit]);

  // Today's numbers, counted the same way as the app.
  const { earnedToday, spentToday, transferredToday } = useMemo(() => {
    let earned = 0;
    let bets = 0;
    let refunded = 0;
    let out = 0;
    for (const t of todayTx) {
      const type = lower(t.type);
      const a = Math.abs(num(t.amount));
      const income =
        !type.includes("refund") &&
        ["payout", "win", "spin", "reward", "commission", "trail"].some((k) => type.includes(k));
      if (income) earned += a;
      if (type === "bet") bets += a;
      if (type.includes("refund")) refunded += a;
      if (type === "transfer_out") out += a;
    }
    const giftSpent = todayGifts.reduce((s, g) => s + Math.max(0, num(g.cost)), 0);
    return { earnedToday: earned, spentToday: Math.max(0, bets + giftSpent - refunded), transferredToday: out };
  }, [todayTx, todayGifts]);

  // 🎚 daily cap from miGlife secret → Transfer Limits (null = unlimited), the same rule as the server
  const limits = useTransferLimits(!!user);
  const cap = transferCapFor(limits, isMainFounderName(username) || ["superadmin", "ceo", "owner", "founder"].includes(role), role, roles);

  const items = useMemo(() => {
    const fromTx = txs
      .filter((t) => luxuryPayoutRound(t.data) === 0 && !roundKey(t.data))
      .map((t) => txItem(t.id, t.data))
      .filter((x): x is Item => !!x);

    const rounds = new Map<string, { round: number; time: number; total: number }>();
    for (const t of txs) {
      const round = luxuryPayoutRound(t.data);
      if (!round || roundKey(t.data)) continue;
      const k = `${t.data.roomName || t.data.roomId || ""}|${round}`;
      const cur = rounds.get(k) || { round, time: 0, total: 0 };
      cur.time = Math.max(cur.time, ms(t.data.createdAt));
      cur.total += num(t.data.amount);
      rounds.set(k, cur);
    }
    const fromRounds: Item[] = Array.from(rounds.entries())
      .filter(([, v]) => v.time > 0)
      .map(([k, v]) => ({
        key: `lux_${k}`,
        timeMs: v.time,
        title: `Luxury Bot #${v.round} — winning payout`,
        amount: v.total,
        icon: "🏆",
        cat: "games" as const,
      }));

    // 🎁 Gifts ALWAYS show: lots of bets used to push them out of the 30
    // newest lines. Every gift since the oldest loaded coin line (and all of
    // today's) is listed among them by time.
    const oldestTx = !olderDone && txs.length >= 100 ? Math.min(...txs.map((t) => ms(t.data.createdAt)).filter((t) => t > 0)) : 0;
    const today0 = startOfToday();
    // Today's gifts come live from their own listener, so a gift just sent is
    // always listed (the older-gifts read can miss the newest ones).
    const allGifts = new Map(gifts.map((g) => [g.id, g]));
    for (const g of todayGifts) if (g.__id) allGifts.set(String(g.__id), { id: String(g.__id), data: g });
    const fromGifts = giftItems(Array.from(allGifts.values())).filter((g) => g.timeMs >= oldestTx || g.timeMs >= today0);

    return [...fromTx, ...fromRounds, ...roundItems(txs), ...fromGifts].sort((a, b) => b.timeMs - a.timeMs);
  }, [txs, gifts, todayGifts, olderDone]);

  // 🔻 Spent Today → what the coins went on today: gifts and bets (refunds back).
  const [showSpent, setShowSpent] = useState(false);
  const spentItems = useMemo(() => {
    const bets = todayTx
      .map((t, i) => ({ t, i }))
      .filter(({ t }) => lower(t.type) === "bet" || lower(t.type).includes("refund"))
      .map(({ t, i }) => txItem(`today_${i}`, t))
      .filter((x): x is Item => !!x);
    const giftsToday = giftItems(todayGifts.map((data, i) => ({ id: `today_${i}`, data })));
    return [...giftsToday, ...bets].sort((a, b) => b.timeMs - a.timeMs);
  }, [todayTx, todayGifts]);
  const spentOnGifts = todayGifts.reduce((s, g) => s + Math.max(0, num(g.cost)), 0);

  // 🗂 the chosen category, and what it adds up to
  const [cat, setCat] = useState<"all" | ActCat>("all");
  const shownItems = useMemo(() => (cat === "all" ? items : items.filter((it) => it.cat === cat)), [items, cat]);

  // 📜 the next 100 older coin lines
  const loadOlder = async () => {
    if (!user || olderBusy || olderDone || !lastSnap.current) return;
    setOlderBusy(true);
    try {
      const s = await getDocs(
        query(collection(db, "users", user.uid, "coin_transactions"), orderBy("createdAt", "desc"), startAfter(lastSnap.current), limit(100))
      );
      olderLoaded.current = true;
      if (s.docs.length) lastSnap.current = s.docs[s.docs.length - 1];
      setOlderTxs((o) => [...o, ...s.docs.map((d) => ({ id: d.id, data: d.data() }))]);
      if (s.docs.length < 100) setOlderDone(true);
    } catch (e) {
      console.error("older transactions", e);
      setOlderDone(true);
    } finally {
      setOlderBusy(false);
    }
  };
  // a category (not gifts — they have their own list) with under 10 entries reads
  // older pages by itself, up to 5 pages (500 lines) each time a category is picked
  useEffect(() => {
    autoPages.current = 0;
  }, [cat]);
  useEffect(() => {
    if (cat === "all" || cat === "gifts" || olderBusy || olderDone || shownItems.length >= 10 || autoPages.current >= 5) return;
    autoPages.current += 1;
    loadOlder();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cat, shownItems.length, olderBusy, olderDone]);
  const summary = useMemo(() => {
    let inSum = 0;
    let outSum = 0;
    let refunds = 0;
    let since = Date.now();
    for (const it of shownItems) {
      // 🎲 a game round: its win in, its bids out — a refund comes off the bids (not spending)
      if (it.round) {
        const bets = it.round.bets.reduce((a, [, c]) => a + c, 0);
        inSum += it.round.win + Math.max(0, it.round.refund - bets);
        outSum += Math.max(0, bets - it.round.refund);
      } else if (it.refund && it.amount > 0) refunds += it.amount;
      else if (it.amount >= 0) inSum += it.amount;
      else outSum += -it.amount;
      since = Math.min(since, it.timeMs);
    }
    // 🔄 refunds come off "Out"; a refund for a bet older than this list goes to "In" (Net stays the same)
    inSum += Math.max(0, refunds - outSum);
    outSum = Math.max(0, outSum - refunds);
    return { inSum, outSum, net: inSum - outSum, since };
  }, [shownItems]);
  const grouped = useMemo(() => {
    const out: [string, Item[]][] = [];
    for (const it of shownItems) {
      const day = dayLabel(it.timeMs);
      const last = out[out.length - 1];
      if (last && last[0] === day) last[1].push(it);
      else out.push([day, [it]]);
    }
    return out;
  }, [shownItems]);

  useEffect(() => {
    const to = receiver.trim().replace(/^@/, "");
    if (!showTransfer || !(role === "mentor" || role === "merchant") || !to || !username) return setTagAvailable(null);
    const merchant = role === "merchant";
    let live = true;
    getDocs(
      query(
        collection(db, merchant ? "merchant_tagged" : "mentor_tagged"),
        where(merchant ? "merchantUsername" : "mentorUsername", "==", username),
        where("taggedUsername", "==", to),
        where("status", "==", "active"),
        limit(1)
      )
    )
      .then((snap) => live && setTagAvailable(snap.empty))
      .catch(() => live && setTagAvailable(null));
    return () => {
      live = false;
    };
  }, [showTransfer, role, receiver, username]);

  const transfer = async () => {
    setError("");
    setSuccess("");
    const to = receiver.trim().replace(/^@/, "");
    const coins = Number(amount);
    if (!to) return setError("Enter the receiver's MIG ID.");
    if (to.toLowerCase() === username.toLowerCase()) return setError("You can't transfer coins to yourself.");
    if (!Number.isInteger(coins) || coins <= 0) return setError("Enter a valid amount.");
    if (balance !== null && coins > balance) return setError("Not enough coins.");
    if (cap !== null && transferredToday + coins > cap)
      return setError(`Daily transfer limit reached — you can send up to ${cap.toLocaleString()} coins per day.`);
    if (!/^\d{4,6}$/.test(pin)) return setError("Enter your 4–6 digit Security PIN.");

    setBusy(true);
    try {
      const { data: target } = await getUserByUsername({ username: to });
      const toName = target.username || to;

      // Who may send to whom (same rule as the app): a mentor → anyone;
      // a merchant → anyone except a mentor; a normal user → anyone except a
      // Mentor or Merchant (miglife 2026-12-15).
      // 2026-12-19 (miglife): ALL positions count (same as the server) — a Merchant made Admin
      // is still a Merchant; Country Rep / Honor Member = a normal user here
      const mine = new Set([role, ...roles]);
      const iAmMerchant = mine.has("merchant") && !mine.has("mentor");
      const SPECIAL = ["mentor", "merchant", "admin", "administrator", "superadmin", "staff", "owner", "ceo", "executive", "executive_board"];
      const iAmPlain = !SPECIAL.some((r) => mine.has(r));
      if (!isMainFounderName(username) && (iAmMerchant || iAmPlain)) {
        const to2 = await getDoc(doc(db, "profiles", target.uid));
        const theirs = new Set([to2.get("role"), ...((to2.get("roles") as unknown[]) || [])].map((r) => String(r || "").trim().toLowerCase()));
        if (iAmMerchant && theirs.has("mentor")) throw new Error("Merchants can't transfer coins to a mentor.");
        if (iAmPlain && (theirs.has("mentor") || theirs.has("merchant"))) throw new Error("You can't transfer coins to a Mentor or Merchant.");
      }

      const { data: pinResult } = await verifySecurityPin({ pin });
      if (!pinResult?.valid) throw new Error("Incorrect Security PIN.");

      await transferCoins({ toUid: target.uid, amount: coins, operationId: crypto.randomUUID() });

      // The server writes the receiver's "sent you N Coins" alert.

      // A mentor / merchant sending 5,000+ can also ask to tag the person
      // (they get an alert to accept), like the app.
      // 🏷️ The server checks everything and writes the request + the
      // receiver's alert (+ push) — so it can't fail silently (sendTagRequest).
      let tagNote = "";
      if (wantsTag) {
        try {
          await sendTagRequest({ toUsername: toName, amount: coins });
          tagNote = ` · 🏷️ Tag request sent to @${toName}`;
        } catch (e: any) {
          tagNote = ` — but no tag request: ${e?.message || "try again"}`;
        }
      }

      setSuccess(`✅ Sent ${coins.toLocaleString()} coins to ${toName}.${tagNote}`);
      setReceiver("");
      setAmount("");
      setPin("");
      setShowTransfer(false);
    } catch (err: any) {
      setError(err?.message || "Transfer failed.");
    } finally {
      setBusy(false);
    }
  };

  if (loading || !user) {
    return (
      <PageShell light>
        <p className="py-20 text-center text-sm text-[#5B6B8C]">Loading…</p>
      </PageShell>
    );
  }

  const field =
    "w-full rounded-xl border border-[#D5E3F5] bg-white px-4 py-3 text-sm text-[#0B2A5B] outline-none placeholder:text-[#8A9BBC] focus:border-[#2F80ED]";
  const remaining = cap === null ? null : Math.max(0, cap - transferredToday);

  return (
    <PageShell light noTopBar>
      {/* The app's sub-page bar: ← Wallet */}
      <header className="wl-head sticky top-0 z-30 flex h-14 items-center bg-[#0B1A3A] px-2 text-white shadow">
        <button
          type="button"
          aria-label="Back"
          onClick={() => (window.history.length > 1 ? router.back() : router.push("/profile/me"))}
          className="wl-back flex h-10 w-10 items-center justify-center rounded-full bg-white/15"
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M19 12H5M11 5l-7 7 7 7" />
          </svg>
        </button>
        <h1 className="flex-1 pr-10 text-center text-lg font-bold">Wallet</h1>
      </header>

      <div className="wl-page min-h-[calc(100dvh-56px)]" style={{ background: "linear-gradient(180deg, #CDEBFB, #A9DAF5 55%, #86C8EE)" }}>
        <section className="mx-auto max-w-2xl px-3 pb-6 sm:px-6">
          <div className="pb-2 pt-2.5">
            <BalanceHeroCard
              balance={balance}
              menu={
                <div className="relative">
                  {/* ⋮ like the app: Refresh balance, and Add / Adjust Coins for the founder */}
                  <button
                    type="button"
                    onClick={() => setMenuOpen((v) => !v)}
                    aria-label="Account menu"
                    className="rounded-full px-3 text-[26px] font-bold leading-none text-[#0A1E63]"
                  >
                    ⋮
                  </button>
                  {menuOpen && (
                    <>
                      <div className="fixed inset-0 z-30" onClick={() => setMenuOpen(false)} />
                      <div className="absolute right-0 top-full z-40 w-52 overflow-hidden rounded-xl bg-white py-1 text-sm text-[#0B2A5B] shadow-xl">
                        {isFounderName && (
                          <button type="button" onClick={() => (setMenuOpen(false), setShowAdjust(true))} className="block w-full px-4 py-2.5 text-left hover:bg-[#F4F9FF]">
                            Add / Adjust Coins
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setMenuOpen(false);
                            ensureCoinAccount({}).catch(() => {});
                          }}
                          className="block w-full px-4 py-2.5 text-left hover:bg-[#F4F9FF]"
                        >
                          Refresh balance
                        </button>
                      </div>
                    </>
                  )}
                </div>
              }
            >
              <div className="grid grid-cols-3 gap-1.5">
                <button type="button" onClick={() => setShowSpent(true)} className="text-left active:scale-[.98]" aria-label="What I spent today">
                  <StatMiniCard tone="red" tint="#E5202E" top="#FFF1F3" bottom="#FFDCE2" icon="down" label="Spent Today" value={short(spentToday)} />
                </button>
                <StatMiniCard tone="grn" tint="#14A044" top="#F0FBF4" bottom="#D5F5E1" icon="up" label="Earned Today" value={short(earnedToday)} />
                <StatMiniCard
                  tone="pur"
                  tint="#4A1FD6"
                  top="#F5F2FF"
                  bottom="#E5DDFD"
                  icon="swap"
                  label="Transfer Limit"
                  value={cap === null ? "No limit" : short(cap)}
                  sub={remaining === null ? undefined : `(Remaining : ${short(remaining)})`}
                />
              </div>
            </BalanceHeroCard>
          </div>
          {showAdjust && <AdjustDialog onClose={() => setShowAdjust(false)} onDone={(m) => (setShowAdjust(false), setSuccess(m))} />}

          <button
            type="button"
            onClick={() => {
              if (pinNeedsSetup) return setShowPinPrompt(true);
              setShowTransfer(true);
              setSuccess("");
              setError("");
            }}
            className="wl-transfer h-[46px] w-full rounded-[15px] bg-[#70B6FF] text-sm font-bold text-white transition-transform active:translate-y-[3px]"
            style={{ boxShadow: "inset 0 2px 0 rgba(255,255,255,.5), inset 0 -3px 0 rgba(0,0,0,.14), 0 3px 0 #3F86D6, 0 5px 0 #2F6FC0, 0 9px 14px rgba(47,111,192,.35)" }}
          >
            ➤&nbsp;&nbsp;Transfer Coins
          </button>
          {success && <p className="mt-2 text-sm font-semibold text-emerald-700">{success}</p>}

          {/* 📜 Activity header, like Alerts: dark card, categories inside */}
          <div className="relative mt-3 overflow-hidden rounded-[26px] bg-gradient-to-br from-[#2B5FD9] via-[#0B1F3A] to-[#5B2A86] px-3 pb-3.5 pt-3 text-white">
            <span className="pointer-events-none absolute -right-14 -top-16 h-[150px] w-[150px] rounded-full bg-white/[0.07]" />
            <div className="relative flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <h2 className="text-[22px] font-extrabold leading-tight">🪙 Activity</h2>
                <p className="text-xs text-white/80">
                  {shownItems.length === 0
                    ? "Nothing here yet"
                    : `${shownItems.length} ${shownItems.length === 1 ? "entry" : "entries"} · since ${new Date(summary.since).toLocaleDateString([], { day: "numeric", month: "short" })}`}
                </p>
              </div>
              <span className="rounded-full bg-[#FFC94A] px-2.5 py-1 text-xs font-extrabold text-[#14213D]">{shownItems.length}</span>
            </div>
            <div className="no-scrollbar relative mt-2.5 flex gap-2 overflow-x-auto" data-noswipe>
              {ACT_CATS.map((c) => (
                <button
                  key={c.key}
                  type="button"
                  aria-pressed={cat === c.key}
                  onClick={() => setCat(c.key)}
                  className={`shrink-0 rounded-full border px-3.5 py-[7px] text-xs ${
                    cat === c.key ? "border-transparent bg-white font-extrabold text-[#14213D]" : "border-white/25 bg-white/[0.14] font-semibold text-white"
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
            {/* 📊 what the shown entries add up to */}
            {shownItems.length > 0 && (
              <div className="relative mt-2.5 grid grid-cols-3 gap-1.5 text-center">
                {(
                  [
                    ["In", `+${short(summary.inSum)}`, "text-[#5EE08F]"],
                    ["Out", `−${short(summary.outSum)}`, "text-[#FF8A8A]"],
                    ["Net", `${summary.net >= 0 ? "+" : "−"}${short(Math.abs(summary.net))}`, summary.net >= 0 ? "text-[#5EE08F]" : "text-[#FF8A8A]"],
                  ] as const
                ).map(([l, v, c]) => (
                  <div key={l} className="rounded-2xl border border-white/15 bg-white/[0.1] py-1.5">
                    <p className="text-[10px] font-bold text-white/70">{l}</p>
                    <p className={`text-[15px] font-extrabold ${c}`}>{v}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="h-[7px]" />

          {grouped.length === 0 ? (
            <p className="p-2.5 text-[13px] text-[#35507E]">
              {olderBusy ? "Looking further back…" : cat === "all" ? "No activity yet." : "Nothing in this category yet."}
            </p>
          ) : (
            grouped.map(([day, list]) => (
              <div key={day}>
                <p className="pb-0.5 pl-[3px] pt-1 text-[10px] font-bold tracking-[1.1px] text-[#35507E]">{day}</p>
                {list.map((it) => (
                  <ActivityCard key={it.key} item={it} />
                ))}
              </div>
            ))
          )}
          {/* 📜 older lines (the list starts with the newest 30) */}
          {((cat !== "gifts" && !olderDone) || ((cat === "all" || cat === "gifts") && giftsMore)) && (
            <button
              type="button"
              onClick={() => {
                if (cat !== "gifts" && !olderDone) loadOlder();
                if ((cat === "all" || cat === "gifts") && giftsMore) setGiftLimit((n) => n + 50);
              }}
              disabled={olderBusy}
              className="mx-auto mt-2 block rounded-full bg-white px-5 py-2 text-[13px] font-bold text-[#2B5FD9] shadow-[0_2px_0_#C9D8EE] disabled:opacity-60"
            >
              {olderBusy ? "Loading…" : "⬇ Load older"}
            </button>
          )}
        </section>
      </div>

      {showSpent && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/35 p-4" onClick={() => setShowSpent(false)}>
          <div onClick={(e) => e.stopPropagation()} className="flex max-h-[80vh] w-full max-w-[420px] flex-col overflow-hidden rounded-3xl bg-[#EEF5FD] shadow-2xl">
            <div className="flex items-center gap-2 bg-white px-4 py-3">
              <span className="flex-1">
                <span className="block text-[15px] font-extrabold text-[#0E1B3D]">Spent Today</span>
                <span className="block text-[11px] text-[#5B6B8C]">
                  {short(spentToday)} coins · 🎁 gifts {short(spentOnGifts)} · 🎮 bets {short(Math.max(0, spentToday - spentOnGifts))}
                </span>
              </span>
              <button type="button" onClick={() => setShowSpent(false)} aria-label="Close" className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F1F4F9] text-[#5B6B8C]">
                ✕
              </button>
            </div>
            <div className="overflow-y-auto p-2.5">
              {spentItems.length === 0 ? (
                <p className="p-3 text-center text-[13px] text-[#35507E]">Nothing spent today.</p>
              ) : (
                spentItems.map((it) => <ActivityCard key={it.key} item={it} />)
              )}
            </div>
          </div>
        </div>
      )}

      {/* 🛡️ (miglife "A"): one sheet over the Wallet — question, then PIN, then Transfer */}
      {showPinPrompt && (
        <WalletSecuritySheet
          onClose={() => setShowPinPrompt(false)}
          onDone={() => {
            setShowPinPrompt(false);
            setPinNeedsSetup(false);
            setShowTransfer(true);
          }}
        />
      )}

      {/* Transfer Coins dialog, like the app */}
      {showTransfer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4" onClick={() => !busy && setShowTransfer(false)}>
          <div className="w-full max-w-md space-y-3 rounded-3xl bg-white p-5 text-[#0B2A5B] shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-black">Transfer Coins</h2>
              <button type="button" onClick={() => !busy && setShowTransfer(false)} className="px-1 text-[#5B6B8C] hover:text-[#0B2A5B]">
                ✕
              </button>
            </div>
            <input value={receiver} onChange={(e) => setReceiver(e.target.value)} placeholder="Receiver MIG ID" className={field} />
            <input
              value={amount}
              onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))}
              inputMode="numeric"
              placeholder="Amount"
              className={field}
            />
            <input
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
              type="password"
              inputMode="numeric"
              autoComplete="off"
              placeholder="Security PIN"
              className={field}
            />
            {amountIsTagPrice && tagAvailable === true && (
              <label className="flex items-center gap-3 rounded-xl bg-[#16325C] px-3 py-2.5">
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-bold text-[#55DFA9]">
                    ✓ Available — tag this user to you ({role === "merchant" ? "Merchant" : "Mentor"} tag)
                  </span>
                  <span className="block text-[11px] text-[#8FA0C9]">Send tag request — they get a notification to accept</span>
                </span>
                <input type="checkbox" checked={tagChecked} onChange={(e) => setTagChecked(e.target.checked)} className="h-5 w-5 accent-[#55DFA9]" />
              </label>
            )}
            {amountIsTagPrice && tagAvailable === false && (
              <p className="text-[11px] text-[#8FA0C9]">User already tagged. Please try again later.</p>
            )}
            {error && <p className="text-sm text-rose-600">{error}</p>}
            <button
              type="button"
              onClick={transfer}
              disabled={busy}
              className="w-full rounded-2xl bg-[#2F80ED] py-3 font-black text-white disabled:opacity-50"
            >
              {busy ? "Sending…" : `Send${Number(amount) > 0 ? ` ${Number(amount).toLocaleString()} coins` : ""}`}
            </button>
            <p className="text-center text-xs text-[#6B7A99]">
              Forgot your PIN or want to change it?{" "}
              <Link href="/security" className="font-semibold text-[#2F80ED] hover:underline">
                🔐 Security PIN
              </Link>
            </p>
          </div>
        </div>
      )}
    </PageShell>
  );
}

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

/** "06 OCT 2026", like the app's activity date headers. */
function dayLabel(timeMs: number): string {
  const d = new Date(timeMs);
  return `${String(d.getDate()).padStart(2, "0")} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/** "18:46" */
function timeLabel(timeMs: number): string {
  const d = new Date(timeMs);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

// ---------- the app's AccountBalanceHeader ----------

// Rough world map; '#' = dot. Drawn on the right side of the hero card.
const WORLD_MASK = [
  "         ####  ######        ##                  ",
  "   ###########  ####        #   ##  ########     ",
  " ##############  ##      ########################",
  "   #############        ##########################",
  "    ###########         ######################## ",
  "     #########          # ####################   ",
  "      #######          ######################    ",
  "       ####           ##########  ###########    ",
  "        ###           ###########  ######  #     ",
  "          ##          ##########    ###    #     ",
  "           ####        ########      ##   ##     ",
  "           ######        #####        #  ##      ",
  "            ######       #####            ###    ",
  "             #####       ####            ######  ",
  "             ####         ###            ####### ",
  "             ###          ##               ###   ",
  "             ##                                  ",
  "             #                                   ",
];
const WORLD_COLS = Math.max(...WORLD_MASK.map((l) => l.length));
const WORLD_DOTS: { x: number; y: number; o: number }[] = WORLD_MASK.flatMap((line, y) =>
  Array.from(line).flatMap((ch, x) =>
    // fade in from the left so it doesn't crowd the balance text
    ch === "#" ? [{ x, y, o: Math.min(1, Math.max(0.35, (x / WORLD_COLS) * 2.2)) }] : []
  )
);

function BalanceHeroCard({ balance, menu, children }: { balance: number | null; menu: ReactNode; children: ReactNode }) {
  const amount = balance === null ? "…" : short(balance);
  // 📟 Classic: square white box, grey frame, no map / wave art.
  const classic = useIsClassic();
  return (
    <div
      className={`relative w-full overflow-hidden ${classic ? "rounded border border-[#C9D2DE]" : "wl-hero rounded-[22px] border-[1.5px] border-white/90"}`}
      style={
        classic
          ? { background: "linear-gradient(180deg, #FFFFFF, #F1F3F6)", boxShadow: "0 1px 2px rgba(90,160,240,.35)" }
          : { background: "linear-gradient(135deg, #EFF6FF, #D6E8FC 50%, #C4DDFA)", boxShadow: "0 4px 14px rgba(90,160,240,.45)" }
      }
    >
      {/* background art: dotted world map + waves (Modern only) */}
      {!classic && (
      <>
      <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
        <defs>
          <linearGradient id="hero-band" gradientUnits="userSpaceOnUse" x1="30" y1="66" x2="100" y2="39.6">
            <stop offset="0" stopColor="#9CCBFA" stopOpacity="0.7" />
            <stop offset="1" stopColor="#2E7FEC" />
          </linearGradient>
        </defs>
        <path d="M0,52.8 C28,44.9 52,67.3 100,52.8 L100,100 L0,100 Z" fill="#9FCBF8" fillOpacity="0.45" />
        <path d="M30,66 C62,64 86,55.4 100,38.3 L100,100 L30,100 Z" fill="url(#hero-band)" />
        <path d="M30,66 C62,64 86,55.4 100,38.3" fill="none" stroke="#fff" strokeOpacity="0.7" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
      </svg>
      <svg
        className="pointer-events-none absolute"
        style={{ left: "42%", width: "55%", top: "10%", height: "45%" }}
        viewBox={`0 0 ${WORLD_COLS} ${WORLD_MASK.length}`}
        preserveAspectRatio="xMidYMin meet"
        aria-hidden
      >
        {WORLD_DOTS.map((d) => (
          <circle key={`${d.x}_${d.y}`} cx={d.x + 0.5} cy={d.y + 0.5} r={0.32} fill="#3F8EEA" fillOpacity={0.42 * d.o} />
        ))}
      </svg>
      </>
      )}

      <div className="relative px-2.5 pb-2.5 pt-3">
        <div className="pl-2">
          <div className="flex items-center">
            <CoinLogo size={30} />
            <span className="ml-2 flex-1 text-[28px] font-black leading-tight tracking-[-0.5px]">
              <span className="text-[#0A1E63]">miG</span>
              <span className="text-[#1565E8]">life</span>
            </span>
            {menu}
          </div>
          <p className="mt-2.5 text-[15px] font-semibold text-[#0A1E63]">miGlife Balance</p>
          <p className={`whitespace-nowrap font-extrabold leading-tight tracking-[-0.5px] text-[#0A1E63] ${amount.length > 7 ? "text-[30px]" : "text-[36px]"}`}>
            {amount}
          </p>
          <p className="text-sm font-medium text-[#6B7A90]">Coins</p>
        </div>
        <div className="h-2.5" />
        {children}
      </div>
    </div>
  );
}

// Gold coin with an "M" in the middle.
function CoinLogo({ size }: { size: number }) {
  return (
    <span className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg className="absolute inset-0" width={size} height={size} viewBox="0 0 100 100" aria-hidden>
        <defs>
          <linearGradient id="coin-rim" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#FFE08A" />
            <stop offset="0.5" stopColor="#D99A12" />
            <stop offset="1" stopColor="#B57606" />
          </linearGradient>
          <radialGradient id="coin-face" cx="35" cy="32.5" r="60" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#FFE9A6" />
            <stop offset="0.5" stopColor="#F5C02E" />
            <stop offset="1" stopColor="#E0A11A" />
          </radialGradient>
        </defs>
        <circle cx="50" cy="50" r="50" fill="url(#coin-rim)" />
        <circle cx="50" cy="50" r="40" fill="url(#coin-face)" />
        <circle cx="50" cy="50" r="33" fill="none" stroke="#C98A0C" strokeWidth="3.5" />
        {/* shine: arc from 200° to 270° */}
        <path d="M8.65,34.95 A44,44 0 0 1 50,6" fill="none" stroke="#fff" strokeOpacity="0.55" strokeWidth="5" strokeLinecap="round" />
      </svg>
      <span className="relative text-[13px] font-black leading-none text-[#9A5F00]" style={{ fontSize: size * 0.43 }}>
        M
      </span>
    </span>
  );
}

function MiniIcon({ kind, color }: { kind: "down" | "up" | "swap"; color: string }) {
  return (
    <svg width="15" height="15" viewBox="0 0 100 100" aria-hidden>
      {kind === "down" && <path d="M36,8 L64,8 L64,50 L90,50 L50,94 L10,50 L36,50 Z" fill={color} />}
      {kind === "up" && <path d="M36,92 L64,92 L64,50 L90,50 L50,6 L10,50 L36,50 Z" fill={color} />}
      {kind === "swap" && (
        <g fill="none" stroke={color} strokeWidth="13" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12,32 L84,32 M62,12 L86,32 L62,52" />
          <path d="M88,70 L16,70 M38,50 L14,70 L38,90" />
        </g>
      )}
    </svg>
  );
}

function StatMiniCard({
  tone,
  tint,
  top,
  bottom,
  icon,
  label,
  value,
  sub,
}: {
  tone: "red" | "grn" | "pur";
  tint: string;
  top: string;
  bottom: string;
  icon: "down" | "up" | "swap";
  label: string;
  value: string;
  sub?: string;
}) {
  // 📟 Classic: square white tile with a coloured frame, no wave.
  const classic = useIsClassic();
  return (
    <div
      className={`relative overflow-hidden ${classic ? "rounded" : `wl-stat wl-${tone} rounded-xl border-[1.5px] border-white/95`}`}
      style={
        classic
          ? { background: "#FFFFFF", border: `1px solid color-mix(in srgb, ${tint} 45%, transparent)` }
          // 🫧 6D: stacked depth in the card's tint, a top shine
          : { background: `linear-gradient(180deg, color-mix(in srgb, ${top} 96%, white), color-mix(in srgb, ${top} 86%, transparent))`, boxShadow: `inset 0 2px 0 rgba(255,255,255,.9), 0 2px 0 color-mix(in srgb, ${tint} 35%, transparent), 0 4px 0 color-mix(in srgb, ${tint} 25%, transparent), 0 7px 0 color-mix(in srgb, ${tint} 16%, transparent), 0 10px 14px color-mix(in srgb, ${tint} 24%, transparent)` }
      }
    >
      {/* lower wave in the card's tint (Modern only) */}
      {!classic && (
      <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
        <defs>
          <linearGradient id={`mini-${icon}`} x1="0" y1="0.5" x2="0" y2="1">
            <stop offset="0" stopColor={bottom} stopOpacity="0.6" />
            <stop offset="1" stopColor={bottom} />
          </linearGradient>
        </defs>
        <path d="M0,62 C35,78 65,48 100,60 L100,100 L0,100 Z" fill={`url(#mini-${icon})`} />
      </svg>
      )}
      <div className="relative flex flex-col items-center px-1 py-1.5 text-center">
        <span
          className="wl-ic flex h-[26px] w-[26px] items-center justify-center rounded-full"
          style={{ background: `color-mix(in srgb, ${tint} 16%, transparent)` }}
        >
          <MiniIcon kind={icon} color={tint} />
        </span>
        <span className="mt-[3px] w-full truncate text-[10px] font-semibold leading-3 text-[#0E1B3D]">{label}</span>
        <span className={`whitespace-nowrap font-extrabold leading-[19px] ${value.length > 7 ? "text-[13px]" : "text-base"}`} style={{ color: tint }}>
          {value}
        </span>
        {sub && <span className="text-[9px] leading-[11px] text-[#5B6478]">{sub}</span>}
        <span className="text-[9px] leading-[11px] text-[#6B7A90]">Coins</span>
      </div>
    </div>
  );
}

function ActivityCard({ item }: { item: Item }) {
  if (item.round) return <RoundCard item={item} r={item.round} />;
  const positive = item.amount >= 0;
  const iconBorder = item.gift ? "#D27BC6" : positive ? "#6CC79B" : "#E2BC4A";
  // "Sent Rose to bob" → the name after to / in / from is shown in blue.
  const m = /\b(to|in|from)\s+(.+)$/i.exec(item.title);
  const before = m ? item.title.slice(0, m.index).trimEnd() : item.title;
  const highlighted = m ? m[0].slice(m[0].indexOf(" ") + 1).trim() : "";
  return (
    <div className="wl-row my-[3px] flex min-h-[58px] items-center rounded-[14px] border border-[#D3E4F8] bg-[#F6FAFF] px-2.5 py-[7px]">
      <span
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[11px] border"
        style={{ borderColor: iconBorder, background: `color-mix(in srgb, ${iconBorder} 12%, transparent)` }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icon-192.png" alt="" width={32} height={32} className="h-8 w-8 rounded-lg" />
      </span>
      <div className="ml-2.5 min-w-0 flex-1">
        <p className="line-clamp-2 text-[13px] font-bold leading-[17px] text-[#0E1B3D]">
          {highlighted ? (
            <>
              {before} <span className="text-[#1565E8]">{highlighted}</span>
            </>
          ) : (
            item.title
          )}
        </p>
        <p className="text-[10px] text-[#6B7A90]">{timeLabel(item.timeMs)}</p>
      </div>
      <span className={`ml-[5px] shrink-0 text-sm font-extrabold ${positive ? "text-[#14A044]" : "text-[#E5202E]"}`}>
        {positive ? `+${short(item.amount)}` : `−${short(Math.abs(item.amount))}`}
      </span>
    </div>
  );
}

// 🎲 C (miglife 2026-12-04): one game round. A green / red strip on the left, a WON / LOST
// badge, and a tap opens a bar for every character you bid on (the winners in green).
function RoundCard({ item, r }: { item: Item; r: Round }) {
  const [open, setOpen] = useState(false);
  const won = r.win > 0;
  const refunded = !won && r.refund > 0;
  const badge = won ? ["WON", "bg-[#DDF6E6] text-[#14A044]"] : refunded ? ["REFUNDED", "bg-[#E8EEF8] text-[#35507E]"] : ["LOST", "bg-[#FDE2E4] text-[#E5202E]"];
  const strip = won ? "#14A044" : refunded ? "#8DA2C0" : "#E5202E";
  const iconBorder = item.amount >= 0 ? "#6CC79B" : "#E2BC4A";
  const most = Math.max(1, ...r.bets.map(([, c]) => c));
  const signed = (n: number) => (n >= 0 ? `+${short(n)}` : `−${short(Math.abs(n))}`);
  return (
    <div className="wl-row relative my-[3px] overflow-hidden rounded-[14px] border border-[#D3E4F8] bg-[#F6FAFF]">
      <span aria-hidden className="absolute inset-y-0 left-0 w-[5px]" style={{ background: strip }} />
      <button type="button" onClick={() => setOpen((v) => !v)} className="flex min-h-[58px] w-full items-center py-[7px] pl-3.5 pr-2.5 text-left">
        <span
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[11px] border"
          style={{ borderColor: iconBorder, background: `color-mix(in srgb, ${iconBorder} 12%, transparent)` }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icon-192.png" alt="" width={32} height={32} className="h-8 w-8 rounded-lg" />
        </span>
        <span className="ml-2.5 min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            <span className="truncate text-[13px] font-bold leading-[17px] text-[#0E1B3D]">{item.title}</span>
            <span className={`shrink-0 rounded-md px-1.5 text-[9px] font-black ${badge[1]}`}>{badge[0]}</span>
          </span>
          <span className="block text-[10px] text-[#6B7A90]">
            {timeLabel(item.timeMs)} · {r.bidCount} bid{r.bidCount === 1 ? "" : "s"}
          </span>
        </span>
        <span className={`ml-[5px] shrink-0 text-sm font-extrabold ${item.amount >= 0 ? "text-[#14A044]" : "text-[#E5202E]"}`}>{signed(item.amount)}</span>
        <span className="ml-1 text-[10px] text-[#6B7A90]">{open ? "▲" : "▼"}</span>
      </button>
      {open && (
        <div className="pb-2.5 pl-4 pr-3">
          {r.bets.map(([who, coins]) => {
            const isWin = r.winners.includes(who);
            return (
              <div key={who} className="my-[5px] flex items-center gap-2 text-[12px] text-[#0E1B3D]">
                <span className="w-[96px] shrink-0 whitespace-nowrap font-bold">
                  {who}
                  {isWin && " 🏆"}
                </span>
                <span className="h-2.5 flex-1 overflow-hidden rounded-md bg-[#E5EDF8]">
                  <span
                    className={`block h-full rounded-md ${isWin ? "bg-gradient-to-r from-[#76DDA0] to-[#14A044]" : "bg-gradient-to-r from-[#70B6FF] to-[#2F80ED]"}`}
                    style={{ width: `${Math.max(4, (coins / most) * 100)}%` }}
                  />
                </span>
                <span className="w-[52px] shrink-0 text-right font-extrabold text-[#E5202E]">−{short(coins)}</span>
              </div>
            );
          })}
          <div className="mt-1.5 flex justify-between text-[12px] text-[#35507E]">
            <span>
              {refunded ? "Refund" : "Payout"} <b className="text-[#14A044]">+{short(r.win + r.refund)}</b>
            </span>
            <span>
              Net <b className={item.amount >= 0 ? "text-[#14A044]" : "text-[#E5202E]"}>{signed(item.amount)}</b>
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

// Admin Coin Adjustment (the server allows only the founder), like the app.
function AdjustDialog({ onClose, onDone }: { onClose: () => void; onDone: (message: string) => void }) {
  const [target, setTarget] = useState("");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const apply = async () => {
    const delta = Number(amount);
    if (!target.trim() || !Number.isInteger(delta) || delta === 0) return;
    setBusy(true);
    setError("");
    try {
      const { data } = await getUserByUsername({ username: target.trim() });
      if (!data?.uid) throw new Error("User not found");
      await adminAdjustCoins({
        targetUid: data.uid,
        delta,
        reason: reason.trim() || "Admin adjustment",
        operationId: crypto.randomUUID(),
      });
      onDone("🪙 Balance updated");
    } catch (e: any) {
      setError(`🪙 ${e?.message || "Permission denied"}`);
      setBusy(false);
    }
  };
  const field = "w-full rounded-xl border border-[#D5E3F5] bg-[#F4F9FF] px-4 py-3 text-base text-[#0B2A5B] outline-none focus:border-[#2F80ED]";
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => !busy && onClose()}>
      <div className="w-full max-w-md space-y-3 rounded-3xl bg-white p-5 text-[#0B2A5B]" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-lg font-black">Admin Coin Adjustment</h2>
        <p className="text-xs text-gray-500">miGlife / Coin Control permission only. Positive = add, negative = deduct.</p>
        <input value={target} onChange={(e) => setTarget(e.target.value)} placeholder="Target username" className={field} />
        <input
          value={amount}
          onChange={(e) => setAmount(e.target.value.replace(/[^\d-]/g, ""))}
          placeholder="Amount (+/-)"
          inputMode="numeric"
          className={field}
        />
        <input value={reason} onChange={(e) => setReason(e.target.value.slice(0, 120))} placeholder="Reason" className={field} />
        {error && <p className="text-sm text-rose-600">{error}</p>}
        <div className="flex justify-end gap-2 text-sm font-bold">
          <button type="button" disabled={busy} onClick={onClose} className="px-3 py-2 text-[#2F80ED]">
            CANCEL
          </button>
          <button type="button" disabled={busy} onClick={apply} className="rounded-full bg-[#2F80ED] px-5 py-2 text-white">
            {busy ? "Saving..." : "APPLY"}
          </button>
        </div>
      </div>
    </div>
  );
}

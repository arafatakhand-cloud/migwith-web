"use client";

import { useEffect, useMemo, useRef, useState } from "react";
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
} from "../../lib/cloud";
import { httpsCallable } from "../../lib/functions";
import { db, functions } from "../../lib/firebase";
import { transferCapFor, useTransferLimits } from "../../lib/transferLimits";
import { useCurrentUser } from "../../lib/useCurrentUser";
import { PageShell } from "../_components/PageShell";
import { latestGifts } from "../../lib/giftActivity";
import { isMainFounderName, useFounderPerms } from "../../lib/founder";
import { levelFromXp } from "../../lib/level";
import { NightIcon, NightRound, NIGHT_PRIMARY, NIGHT_SECONDARY } from "../_components/night/parts";
import { BalanceCard, LedgerRow, MerchantRow, RecentHead, SpentSheet, TodayTiles, WalletSheet, short, type ActCat, type Round, type WalletItem } from "../_components/night/WalletParts";
import { NightMerchants } from "../_components/night/NightMerchants";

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


type Item = WalletItem;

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
  else if (source === "lucky_voucher") title = "🎁 Gift Card reward";
  else if (source === "combo_lucky") title = "🍀 Combo lucky draw";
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
  const [level, setLevel] = useState(0);
  const [showMerchants, setShowMerchants] = useState(false);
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
        setLevel(s.get("xp") === undefined ? num(s.get("level")) : levelFromXp(num(s.get("xp"))));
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
      <PageShell light noTopBar>
        <p data-night="" className="nt min-h-dvh py-24 text-center text-[15px] text-[var(--nt-muted)]">Loading…</p>
      </PageShell>
    );
  }

  const field =
    "h-[52px] w-full rounded-full border border-[var(--nt-line)] bg-[var(--nt-raise)] px-[18px] text-[15px] text-[var(--nt-ink)] outline-none placeholder:text-[var(--nt-muted)] focus:border-[#3D7BFF]";
  const send = () => {
    if (pinNeedsSetup) return setShowPinPrompt(true);
    setShowTransfer(true);
    setSuccess("");
    setError("");
  };
  const closeSend = () => {
    if (busy) return;
    setShowTransfer(false);
    setReceiver("");
    setAmount("");
    setPin("");
    setTagAvailable(null);
    setTagChecked(true);
    setError("");
  };
  const more = (cat !== "gifts" && !olderDone) || ((cat === "all" || cat === "gifts") && giftsMore);

  return (
    <PageShell light noTopBar>
      {showMerchants ? (
        <NightMerchants me={username} onBack={() => setShowMerchants(false)} />
      ) : (
        <div data-night="" data-nodark="" className="nt mx-auto min-h-dvh max-w-[520px] pb-7">
          <div className="flex items-center gap-[13px] px-[18px] pb-3.5 pt-[max(10px,env(safe-area-inset-top))]">
            <NightRound icon="back" label="Back" onClick={() => (window.history.length > 1 ? router.back() : router.push("/me"))} />
            <h1 className="nt-display min-w-0 flex-1 truncate text-[27px] font-extrabold">Wallet</h1>
            {/* ⋮ like the app: Refresh balance, and Add / Adjust Coins for the founder */}
            <div className="relative">
              <NightRound icon="moreV" label="Account menu" onClick={() => setMenuOpen((v) => !v)} />
              {menuOpen && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setMenuOpen(false)} />
                  <div className="absolute right-0 top-full z-40 mt-1.5 w-52 overflow-hidden rounded-[20px] border border-[var(--nt-line)] bg-[var(--nt-surface)] py-1.5 text-[15px] font-medium shadow-2xl">
                    {isFounderName && (
                      <button type="button" onClick={() => (setMenuOpen(false), setShowAdjust(true))} className="block w-full px-4 py-2.5 text-left">
                        Add / Adjust Coins
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        ensureCoinAccount({}).catch(() => {});
                      }}
                      className="block w-full px-4 py-2.5 text-left"
                    >
                      Refresh balance
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>

          <div className="px-[18px]">
            <BalanceCard balance={balance} level={level} onBuy={() => setShowMerchants(true)} onSend={send} />
            <TodayTiles spent={spentToday} earned={earnedToday} cap={cap} sentToday={transferredToday} onSpent={() => setShowSpent(true)} />
            <MerchantRow onClick={() => setShowMerchants(true)} />
            {success && (
              <p className="mt-3 flex items-center gap-2.5 rounded-2xl bg-[#2EE59D]/15 px-3.5 py-2.5 text-[14px] font-medium">
                <NightIcon name="check" size={17} className="text-[#22C98A]" />
                <span className="min-w-0 flex-1">{success}</span>
              </p>
            )}

            <RecentHead cat={cat} onCat={setCat} count={shownItems.length} since={summary.since} inSum={summary.inSum} outSum={summary.outSum} />
            {shownItems.length === 0 ? (
              <p className="px-6 py-9 text-center text-[14.5px] text-[var(--nt-muted)]">
                {olderBusy ? "Looking further back…" : cat === "all" ? "No coins moved yet. Gifts, games and transfers show up here." : "Nothing of this kind yet."}
              </p>
            ) : (
              shownItems.map((it) => <LedgerRow key={it.key} item={it} />)
            )}
            {/* 📜 older lines */}
            {more && (
              <button
                type="button"
                onClick={() => {
                  if (cat !== "gifts" && !olderDone) loadOlder();
                  if ((cat === "all" || cat === "gifts") && giftsMore) setGiftLimit((n) => n + 50);
                }}
                disabled={olderBusy}
                className={`${NIGHT_SECONDARY} mx-auto mt-4 flex h-11 px-6 text-[14px]`}
              >
                {olderBusy ? "Loading…" : "Show older"}
              </button>
            )}
          </div>
        </div>
      )}

      {showAdjust && <AdjustDialog onClose={() => setShowAdjust(false)} onDone={(m) => (setShowAdjust(false), setSuccess(m))} />}
      {showSpent && <SpentSheet spent={spentToday} onGifts={spentOnGifts} items={spentItems} onClose={() => setShowSpent(false)} />}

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

      {/* Send coins, like the app. A tap beside the sheet only puts it away; × empties it. */}
      {showTransfer && (
        <WalletSheet title="Send coins" sub={balance === null ? undefined : `You have ${short(balance)} coins`} onAway={() => !busy && setShowTransfer(false)} onClose={closeSend}>
          <div className="space-y-2">
            <input value={receiver} onChange={(e) => setReceiver(e.target.value)} placeholder="Who gets them? (miG ID)" className={field} />
            <input value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))} inputMode="numeric" placeholder="How many coins" className={field} />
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
              <label className="flex items-center gap-2.5 rounded-[18px] bg-[var(--nt-raise)] px-3.5 py-[11px]">
                <span className="min-w-0 flex-1">
                  <span className="block text-[14.5px] font-semibold">Tag this user to you ({role === "merchant" ? "Merchant" : "Mentor"} tag)</span>
                  <span className="block text-[12.5px] text-[var(--nt-soft)]">They get a request to accept</span>
                </span>
                <input type="checkbox" checked={tagChecked} onChange={(e) => setTagChecked(e.target.checked)} className="h-5 w-5 accent-[#3D7BFF]" />
              </label>
            )}
            {amountIsTagPrice && tagAvailable === false && <p className="text-[13px] text-[var(--nt-muted)]">User already tagged. Please try again later.</p>}
            {error && <p className="text-[14px] font-medium text-[var(--nt-error)]">{error}</p>}
            <button type="button" onClick={transfer} disabled={busy} className={`${NIGHT_PRIMARY} !mt-3 h-[52px] w-full text-[16px]`}>
              {busy ? "Sending…" : `Send${Number(amount) > 0 ? ` ${Number(amount).toLocaleString()}` : ""} coins`}
            </button>
            <p className="pb-1 pt-1 text-center text-[12.5px] text-[var(--nt-muted)]">
              Forgot your PIN or want to change it?{" "}
              <Link href="/security" className="font-semibold text-[var(--nt-link)]">
                Security PIN
              </Link>
            </p>
          </div>
        </WalletSheet>
      )}
    </PageShell>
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

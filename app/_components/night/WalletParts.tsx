"use client";

// 🌙 The Wallet's drawing (the app's NightWallet.kt). Every coin rule stays in
// app/wallet/page.tsx; this file only draws.
import { useState } from "react";
import { NightChip, NightIcon, NightRound } from "./parts";

export type ActCat = "gifts" | "games" | "transfers" | "others";
// 🎲 One game round in the history, the same as the app's WalletRound
export type Round = { game: string; number: number; bets: [string, number][]; win: number; refund: number; winners: string[]; bidCount: number };
export type WalletItem = { key: string; timeMs: number; title: string; amount: number; icon: string; gift?: boolean; cat?: ActCat; round?: Round; refund?: boolean };

export const coinsFull = (n: number) => n.toLocaleString("en-US");

export function short(value: number): string {
  const a = Math.abs(value);
  // 2 decimals for millions (19.58M), so a 25K gift changes the number
  if (a >= 1_000_000) return `${(Math.trunc(value / 10_000) / 100).toFixed(2)}M`;
  if (a >= 1_000) return `${(value / 1_000).toFixed(1)}K`;
  return String(value);
}

// a line of the history says the exact number; only millions are shortened
const exact = (n: number) => (Math.abs(n) < 10_000_000 ? coinsFull(n) : short(n));
const signed = (n: number) => (n >= 0 ? `+${exact(n)}` : `−${exact(Math.abs(n))}`);
const GREEN = "text-[var(--nt-green)]";

/** "Today, 9:14", "Yesterday, 21:03", "4 Dec, 9:14" */
function when(at: number): string {
  const d = new Date(at);
  const clock = `${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
  const day = d.toDateString();
  if (day === new Date().toDateString()) return `Today, ${clock}`;
  if (day === new Date(Date.now() - 86_400_000).toDateString()) return `Yesterday, ${clock}`;
  return `${d.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}, ${clock}`;
}

/** The big gold coin of the balance card. */
function BigCoin() {
  return (
    <svg aria-hidden viewBox="0 0 100 100" width="118" height="118" className="pointer-events-none absolute -right-[10px] -top-3">
      <defs>
        <linearGradient id="nt-coin" x1="0.15" y1="0" x2="0.85" y2="1">
          <stop offset="0" stopColor="#FFE08A" />
          <stop offset="1" stopColor="#F0A83A" />
        </linearGradient>
      </defs>
      <circle cx="50" cy="50" r="50" fill="#B5730F" />
      <circle cx="51.5" cy="48.5" r="46.5" fill="url(#nt-coin)" />
      <circle cx="50" cy="50" r="38" fill="#CB8F31" />
      <circle cx="50" cy="50" r="31.5" fill="url(#nt-coin)" />
      <text x="50" y="65" textAnchor="middle" fontSize="50" fontWeight="800" fill="#8A5310" className="nt-display">
        m
      </text>
    </svg>
  );
}

/** Your balance, Buy coins and Send. */
export function BalanceCard({ balance, level, onBuy, onSend }: { balance: number | null; level: number; onBuy: () => void; onSend: () => void }) {
  const amount = balance === null ? "…" : coinsFull(balance);
  const size = amount.length > 13 ? 25 : amount.length > 10 ? 29 : amount.length > 7 ? 35 : 43;
  const button = "flex h-[47px] flex-1 items-center justify-center gap-[9px] rounded-full text-[15.5px] font-semibold transition active:scale-95";
  return (
    <div data-notranslate="" className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#3D7BFF] to-[#8B5CFF] px-5 pb-5 pt-[19px] text-white shadow-[0_14px_34px_-8px_#6B5CFF99]">
      <BigCoin />
      <p className="relative text-[15px] font-medium text-white/85">Your balance</p>
      <p className="nt-display relative whitespace-nowrap font-extrabold leading-tight" style={{ fontSize: size }}>
        {amount}
      </p>
      <p className="relative text-[14.5px] font-medium text-white/85">{level > 0 ? `coins · Level ${level}` : "coins"}</p>
      <div className="relative mt-5 flex gap-2.5">
        <button type="button" onClick={onBuy} className={`${button} bg-white text-[#2A1F66]`}>
          <NightIcon name="plus" size={18} />
          Buy coins
        </button>
        <button type="button" onClick={onSend} className={`${button} bg-white/[0.18]`}>
          <NightIcon name="arrows" size={18} />
          Send
        </button>
      </div>
    </div>
  );
}

/** Spent today (opens the list), Earned today, and how much I may still send today. */
export function TodayTiles({ spent, earned, cap, sentToday, onSpent }: { spent: number; earned: number; cap: number | null; sentToday: number; onSpent: () => void }) {
  const tile = (label: string, value: string, tint: string, sub: string) => (
    <>
      <span className="block truncate text-[12.5px] font-medium text-[var(--nt-muted)]">{label}</span>
      <span className={`nt-display mt-0.5 block truncate text-[18px] font-bold ${tint}`}>{value}</span>
      {sub && <span className="block truncate text-[11.5px] text-[var(--nt-muted)]">{sub}</span>}
    </>
  );
  const cls = "min-w-0 flex-1 rounded-[20px] border border-[var(--nt-line)] bg-[var(--nt-surface)] p-3 text-left";
  return (
    <div className="mt-4 flex gap-2.5">
      <button type="button" onClick={onSpent} className={`${cls} transition active:scale-95`}>
        {tile("Spent today", short(spent), "", "See the list")}
      </button>
      <div className={cls}>{tile("Earned today", short(earned), earned > 0 ? GREEN : "", "Wins, rewards")}</div>
      <div className={cls}>{tile("Send limit", cap === null ? "No limit" : short(cap), "", cap === null ? "" : `${short(Math.max(0, cap - sentToday))} left`)}</div>
    </div>
  );
}

/** The way to the sellers. */
export function MerchantRow({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="mt-3 flex w-full items-center rounded-3xl border border-[var(--nt-line)] bg-[var(--nt-surface)] px-[15px] py-3.5 text-left">
      <span className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-[14px] bg-[#FF4D7D]/15 text-[#FF4D7D]">
        <NightIcon name="store" size={20} />
      </span>
      <span className="ml-[13px] min-w-0 flex-1">
        <span className="block truncate text-[15.5px] font-semibold">Buy from a merchant</span>
        <span className="block truncate text-[13px] text-[var(--nt-soft)]">Only official sellers of miGlife</span>
      </span>
      <NightIcon name="chevron" size={20} />
    </button>
  );
}

const CATS: ["all" | ActCat, string][] = [["all", "All"], ["games", "Games"], ["gifts", "Gifts"], ["transfers", "Transfers"], ["others", "Other"]];

/** "Recent": the kinds, and what the shown lines add up to. */
export function RecentHead({ cat, onCat, count, since, inSum, outSum }: {
  cat: "all" | ActCat; onCat: (c: "all" | ActCat) => void; count: number; since: number; inSum: number; outSum: number;
}) {
  const net = inSum - outSum;
  return (
    <>
      <div className="mb-3 mt-[26px] flex items-center">
        <h2 className="nt-display flex-1 text-[21px] font-bold">Recent</h2>
        {count > 0 && <span className="text-[14px] font-medium text-[var(--nt-soft)]">Since {new Date(since).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</span>}
      </div>
      <div className="no-scrollbar flex gap-2 overflow-x-auto" data-noswipe="">
        {CATS.map(([k, label]) => (
          <NightChip key={k} text={label} on={cat === k} onClick={() => onCat(k)} />
        ))}
      </div>
      {count > 0 && (
        <div className="mb-1 mt-[13px] flex rounded-[20px] border border-[var(--nt-line)] bg-[var(--nt-surface)] py-[11px] text-center">
          {(
            [
              ["In", `+${short(inSum)}`, GREEN],
              ["Out", `−${short(outSum)}`, ""],
              ["Net", `${net >= 0 ? "+" : "−"}${short(Math.abs(net))}`, net >= 0 ? GREEN : "text-[var(--nt-error)]"],
            ] as const
          ).map(([l, v, c]) => (
            <div key={l} className="min-w-0 flex-1">
              <p className="text-[12.5px] font-medium text-[var(--nt-muted)]">{l}</p>
              <p className={`truncate text-[16px] font-semibold ${c}`}>{v}</p>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

/** One line of the history. A game round opens to a bar for every character I bid on. */
export function LedgerRow({ item }: { item: WalletItem }) {
  const [open, setOpen] = useState(false);
  const r = item.round;
  const most = r ? Math.max(1, ...r.bets.map(([, c]) => c)) : 1;
  const [tag, tagLook] = !r
    ? ["", ""]
    : r.win > 0
      ? ["Won", "bg-[#22C98A]/20 text-[var(--nt-green)]"]
      : r.refund > 0
        ? ["Refunded", "bg-[#3D7BFF]/20 text-[var(--nt-link)]"]
        : ["Lost", "bg-[#FF4D7D]/20 text-[var(--nt-rose)]"];
  const body = (
    <>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="line-clamp-2 text-[15.5px] font-semibold">{item.title}</span>
          {tag && <span className={`shrink-0 rounded-full px-2 text-[11px] font-bold leading-[18px] ${tagLook}`}>{tag}</span>}
        </span>
        <span className="block truncate text-[13px] text-[var(--nt-muted)]">
          {when(item.timeMs)}
          {r && ` · ${r.bidCount} bid${r.bidCount === 1 ? "" : "s"}`}
        </span>
      </span>
      <span className={`ml-3 shrink-0 text-[15.5px] font-semibold ${item.amount >= 0 ? GREEN : ""}`}>{signed(item.amount)}</span>
      {r && <NightIcon name={open ? "up" : "down"} size={16} className="ml-1.5 text-[var(--nt-muted)]" />}
    </>
  );
  return (
    <div className="border-b border-[var(--nt-line)]">
      {r ? (
        <button type="button" onClick={() => setOpen((v) => !v)} className="flex w-full items-center py-[11px] text-left">
          {body}
        </button>
      ) : (
        <div className="flex items-center py-[11px]">{body}</div>
      )}
      {r && open && (
        <div className="mb-3 rounded-[18px] bg-[var(--nt-raise)] px-3.5 py-[11px] text-[13px]">
          {r.bets.map(([who, coins]) => {
            const win = r.winners.includes(who);
            return (
              <div key={who} className="flex items-center py-1">
                <span className="w-24 shrink-0 truncate font-medium">{win ? `${who} 🏆` : who}</span>
                <span className="h-[7px] flex-1 overflow-hidden rounded-full bg-[var(--nt-line)]">
                  <span
                    className={`block h-full rounded-full bg-gradient-to-r ${win ? "from-[#55E0A8] to-[#22C98A]" : "from-[#3D7BFF] to-[#8B5CFF]"}`}
                    style={{ width: `${Math.max(4, (coins / most) * 100)}%` }}
                  />
                </span>
                <span className="w-[66px] shrink-0 text-right font-semibold text-[var(--nt-soft)]">−{exact(coins)}</span>
              </div>
            );
          })}
          <div className="flex justify-between pt-[7px]">
            <span className="font-medium text-[var(--nt-soft)]">
              {r.refund > 0 && r.win === 0 ? "Refund " : "Payout "}+{exact(r.win + r.refund)}
            </span>
            <span className={`font-semibold ${item.amount >= 0 ? GREEN : "text-[var(--nt-error)]"}`}>Net {signed(item.amount)}</span>
          </div>
        </div>
      )}
    </div>
  );
}

/** A sheet from the bottom: title, a line under it, ×. A tap beside it only puts it away. */
export function WalletSheet({ title, sub, onAway, onClose, children }: {
  title: string; sub?: string; onAway: () => void; onClose: () => void; children: React.ReactNode;
}) {
  return (
    <div data-nodark="" className="fixed inset-0 z-[90] flex items-end justify-center bg-black/55 sm:items-center sm:p-4" onClick={onAway}>
      <div className="nt flex max-h-[88dvh] w-full max-w-[520px] flex-col rounded-t-[28px] border border-[var(--nt-line)] bg-[var(--nt-surface)] pb-[max(14px,env(safe-area-inset-bottom))] pt-[17px] shadow-2xl sm:rounded-[28px]" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-3 px-[18px]">
          <span className="min-w-0 flex-1">
            <span className="nt-display block text-[21px] font-bold">{title}</span>
            {sub && <span className="block truncate text-[14px] font-medium text-[var(--nt-soft)]">{sub}</span>}
          </span>
          <NightRound icon="close" label="Close" onClick={onClose} />
        </div>
        <div className="min-h-0 overflow-y-auto px-[18px] pt-3">{children}</div>
      </div>
    </div>
  );
}

/** What today's coins went on. */
export function SpentSheet({ spent, onGifts, items, onClose }: { spent: number; onGifts: number; items: WalletItem[]; onClose: () => void }) {
  return (
    <WalletSheet title="Spent today" sub={`${short(spent)} coins`} onAway={onClose} onClose={onClose}>
      <div className="flex gap-2.5 pb-1.5">
        {(
          [
            ["gift", "Gifts", onGifts, "text-[#FF4D7D]"],
            ["games", "Bets", Math.max(0, spent - onGifts), "text-[var(--nt-link)]"],
          ] as const
        ).map(([icon, label, amount, tint]) => (
          <div key={label} className="flex flex-1 items-center gap-2.5 rounded-[18px] bg-[var(--nt-raise)] px-[13px] py-[11px]">
            <NightIcon name={icon} size={19} className={tint} />
            <span>
              <span className="block text-[12.5px] font-medium text-[var(--nt-soft)]">{label}</span>
              <span className="block text-[16px] font-semibold">{short(amount)}</span>
            </span>
          </div>
        ))}
      </div>
      {items.length === 0 ? (
        <p className="py-9 text-center text-[14.5px] text-[var(--nt-muted)]">Nothing spent today.</p>
      ) : (
        items.map((it) => <LedgerRow key={it.key} item={it} />)
      )}
    </WalletSheet>
  );
}

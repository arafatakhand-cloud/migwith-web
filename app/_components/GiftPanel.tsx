"use client";

import { useEffect, useState } from "react";
import { awardUserXp } from "../../lib/xp";
import { collection, doc, getDocs, onSnapshot } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { db, functions } from "../../lib/firebase";
import { GiftImg } from "./GiftImg";

export type Gift = { name: string; icon: string; imageUrl: string; price: number };

export type GiftResult = {
  giftName: string;
  giftIcon: string;
  recipient: string;
  message: string;
  /** The receiver's level from the server (sendGift's recipientLevel). */
  recipientLevel?: number;
  /** ⚡ true = the server already wrote the room line with the payment. */
  roomLinePosted?: boolean;
};

type SendGiftResponse = {
  giftName?: string;
  giftIcon?: string;
  recipient?: string;
  message?: string;
  recipientLevel?: number;
  roomLinePosted?: boolean;
};

const sendGiftCall = httpsCallable<
  { roomId: string; target: string; giftName: string; message: string; postRoomLine: boolean; count?: number },
  SendGiftResponse
>(functions, "sendGift");
// 🔥 Super Combo: the same gift N times in one go (full price each)
const COMBO_OPTIONS = [1, 10, 50, 100, 500];

// 🎁 (miglife 2026-12-04) The whole gift catalog from the server's memory copy
// (giftCatalogList — on miGlife's VPS one live watch keeps it fresh), instead of
// every visit reading every gift from Firestore. Kept 5 minutes per tab; Firestore
// is only the backup when the server can't answer.
export type CatalogGift = { name: string; icon: string; imageUrl: string; price: number; active: boolean };
const giftCatalogCall = httpsCallable<Record<string, never>, { gifts?: { name?: string; icon?: string; imageUrl?: string; price_coins?: number; active?: boolean }[] }>(
  functions,
  "giftCatalogList"
);
let catalogMemo: { at: number; p: Promise<CatalogGift[]> } | null = null;
export function loadWholeGiftCatalog(): Promise<CatalogGift[]> {
  if (catalogMemo && Date.now() - catalogMemo.at < 5 * 60_000) return catalogMemo.p;
  const p = giftCatalogCall({})
    .then(({ data }) =>
      (data?.gifts || []).map((g) => ({
        name: String(g.name || "").trim(),
        icon: String(g.icon || "🎁").trim() || "🎁",
        imageUrl: String(g.imageUrl || "").trim(),
        price: Number(g.price_coins || 0),
        active: g.active !== false,
      }))
    )
    .catch(async () =>
      (await getDocs(collection(db, "gift_catalog"))).docs.map((d) => ({
        name: String(d.get("name") || "").trim(),
        icon: String(d.get("icon") || "🎁").trim(),
        imageUrl: String(d.get("imageUrl") || "").trim(),
        price: Number(d.get("price_coins") || 0),
        active: d.get("active") !== false,
      }))
    );
  catalogMemo = { at: Date.now(), p };
  p.catch(() => (catalogMemo = null));
  return p;
}

// The active gift catalog, cheapest first. Shared with the chat so gift
// messages can show the gift's picture.
export async function loadGiftCatalog(): Promise<Gift[]> {
  return (await loadWholeGiftCatalog())
    .filter((g) => g.active)
    .map(({ name, icon, imageUrl, price }) => ({ name, icon, imageUrl, price }))
    .filter((g) => g.name && g.price > 0)
    .sort((a, b) => a.price - b.price || a.name.localeCompare(b.name));
}

export function GiftPanel({
  roomId,
  uid,
  gifts,
  people,
  initialTarget,
  fixedTarget = false,
  onClose,
  onSent,
  onNotInRoom,
  onShower,
}: {
  roomId: string;
  uid: string;
  gifts: Gift[];
  people: string[];
  initialTarget: string;
  /** Private chat: the recipient is the friend and can't be changed. */
  fixedTarget?: boolean;
  onClose: () => void;
  onSent: (result: GiftResult) => void;
  /** 🚪 the server said I am not in the room any more (2026-11) */
  onNotInRoom?: () => void;
  /** 🎉 "all": a Gift Shower to everyone in the room (the room sends it as "/gift all …") */
  onShower?: (giftName: string, message: string) => void;
}) {
  const [balance, setBalance] = useState<number | null>(null);
  const [target, setTarget] = useState(initialTarget);
  const [selected, setSelected] = useState<Gift | null>(null);
  const [message, setMessage] = useState("");
  const [combo, setCombo] = useState(1);   // 🔥 Super Combo ×N
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const ALL = "\u0000all";
  const toAll = target === ALL;
  // 🔍 2026-12-18 (miglife): gift search where the name chips were · 👥 Pick opens the people list
  const [giftQuery, setGiftQuery] = useState("");
  const [picker, setPicker] = useState(false);
  const [pickQuery, setPickQuery] = useState("");
  const gq = giftQuery.trim().toLowerCase();
  const shownGifts = gq ? gifts.filter((g) => g.name.toLowerCase().includes(gq)) : gifts;
  const pq = pickQuery.trim().toLowerCase();
  const shownPeople = pq ? people.filter((p) => p.toLowerCase().includes(pq)) : people;

  // Live coin balance (the server deducts it when a gift is sent).
  useEffect(
    () =>
      onSnapshot(doc(db, "users", uid), (snap) => {
        setBalance(Number(snap.get("balance") || 0));
      }),
    [uid]
  );

  const send = async () => {
    setError("");
    // 🎉 everyone in the room: a Gift Shower
    if (toAll && onShower) {
      if (!selected) return setError("Pick a gift.");
      const total = selected.price * Math.max(1, people.length);
      if (balance !== null && balance < total) return setError(`Not enough coins for a ${selected.name} shower (🪙 ${total.toLocaleString()}).`);
      onShower(selected.name, message.trim().slice(0, 200));
      onClose();
      return;
    }
    const cleanTarget = target.trim().replace(/^@/, "");

    if (!cleanTarget) {
      setError("Choose who gets the gift.");
      return;
    }
    if (!selected) {
      setError("Pick a gift.");
      return;
    }
    if (balance !== null && balance < selected.price * combo) {
      setError(combo > 1 ? `Not enough coins for ${selected.name} ×${combo}.` : `Not enough coins for ${selected.name}.`);
      return;
    }

    try {
      setSending(true);
      const { data } = await sendGiftCall({
        roomId,
        target: cleanTarget,
        giftName: selected.name,
        message: message.trim().slice(0, 200),
        // ⚡ in a room the server writes the gift line together with the payment
        postRoomLine: true,
        ...(combo > 1 ? { count: combo } : {}),
      });
      awardUserXp(uid, 5, "gift", 30_000); // +5 XP for a gift, like the app
      onSent({
        giftName: data?.giftName || selected.name,
        giftIcon: data?.giftIcon || selected.icon,
        recipient: data?.recipient || cleanTarget,
        message: data?.message ?? message.trim().slice(0, 200),
        recipientLevel: Number(data?.recipientLevel) || undefined,
        roomLinePosted: data?.roomLinePosted === true,
      });
      onClose();
    } catch (err: any) {
      console.error(err);
      // 🚪 taken out of the room: the room shows "You are not in this room" (nothing was sent)
      if (onNotInRoom && String(err?.message || "").includes("You are not in this room")) {
        onNotInRoom();
        return;
      }
      setError(err?.message || "Gift sending failed.");
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-2 pb-safe sm:items-center"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90dvh] w-full max-w-lg flex-col rounded-3xl border border-[#F1D5C0] bg-[#FFF9F5] p-4 text-[#431407] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-black">🎁 Send a Gift</h2>
          <div className="text-sm font-bold text-[#B45309]">
            🪙 {balance === null ? "…" : balance.toLocaleString()}
          </div>
        </div>

        {/* Recipient */}
        {fixedTarget ? (
          <p className="mt-3 text-sm text-[#9A6B4F]">
            To <span className="font-bold text-[#BE185D]">{target}</span>
          </p>
        ) : (
          <>
        <label className="mt-4 mb-1 block text-xs font-bold text-[#9A6B4F]">To</label>
        <div className="flex items-center gap-1.5 rounded-xl border-[1.5px] border-[#F1D5C0] bg-white pl-3 pr-1.5 focus-within:border-pink-400">
          <input
            value={toAll ? "Everyone in the room (Gift Shower)" : target}
            onChange={(e) => !toAll && setTarget(e.target.value)}
            readOnly={toAll}
            placeholder="MIG ID"
            className="min-w-0 flex-1 bg-transparent py-2.5 text-sm text-[#111] outline-none placeholder:text-[#BBA89A]"
          />
          {toAll && (
            <button type="button" onClick={() => setTarget("")} className="px-1.5 text-sm text-[#9CA3AF]">✕</button>
          )}
          {people.length > 0 && (
            <button
              type="button"
              onClick={() => { setPickQuery(""); setPicker(true); }}
              className="shrink-0 rounded-full bg-gradient-to-b from-[#34D399] to-[#10B981] px-3 py-1.5 text-[12.5px] font-extrabold text-white"
            >
              👥 Pick
            </button>
          )}
        </div>
          </>
        )}

        {/* 🔍 gift search */}
        <div className="mt-2.5 flex items-center gap-2 rounded-xl border-[1.5px] border-[#F1D5C0] bg-white px-3 focus-within:border-pink-400">
          <span className="text-sm">🔍</span>
          <input
            value={giftQuery}
            onChange={(e) => setGiftQuery(e.target.value.slice(0, 30))}
            placeholder="Search gift…"
            className="min-w-0 flex-1 bg-transparent py-2 text-sm text-[#111] outline-none placeholder:text-[#BBA89A]"
          />
          {giftQuery && (
            <button type="button" onClick={() => setGiftQuery("")} className="px-1 text-sm text-[#9CA3AF]">✕</button>
          )}
        </div>

        {/* Gifts */}
        <div className="mt-3 grid min-h-0 flex-1 grid-cols-3 gap-2 overflow-y-auto pr-1 sm:grid-cols-4">
          {gifts.length === 0 && (
            <p className="col-span-full py-6 text-center text-sm text-[#9A6B4F]">Loading gifts…</p>
          )}
          {gifts.length > 0 && shownGifts.length === 0 && (
            <p className="col-span-full py-6 text-center text-sm text-[#9A6B4F]">No gift named &quot;{giftQuery.trim()}&quot;</p>
          )}
          {shownGifts.map((g) => {
            const sel = selected?.name === g.name;
            const cantAfford = balance !== null && balance < g.price;
            return (
              <button
                key={g.name}
                type="button"
                onClick={() => setSelected(g)}
                className={`flex flex-col items-center rounded-2xl border p-2 text-center transition ${
                  sel
                    ? "border-2 border-pink-400 bg-[#FDF2F8]"
                    : "border-[#F6DCCB] bg-white hover:bg-[#FFF7F0]"
                } ${cantAfford ? "opacity-45" : ""}`}
              >
                {g.imageUrl ? (
                  <GiftImg src={g.imageUrl} alt={g.name} fallback={<span className="text-3xl leading-10">{g.icon}</span>} className="h-10 w-10 object-contain" />
                ) : (
                  <span className="text-3xl leading-10">{g.icon}</span>
                )}
                <span className="mt-1 w-full truncate text-xs font-semibold text-[#3B2A20]">{g.name}</span>
                <span className="text-[11px] text-[#B45309]">🪙 {g.price.toLocaleString()}</span>
              </button>
            );
          })}
        </div>

        {/* 🔥 Super Combo (not for a Gift Shower) */}
        {!toAll && (<>
        <p className="mt-3 text-[11px] font-black tracking-wider text-[#C2410C]">🔥 SUPER COMBO</p>
        <div className="mt-1.5 flex gap-1.5">
          {COMBO_OPTIONS.map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setCombo(n)}
              className={`flex-1 rounded-xl py-2 text-sm font-black ${combo === n ? "bg-gradient-to-r from-amber-400 to-orange-500 text-white" : "bg-[#FFEDD5] text-[#C2410C]"}`}
            >
              ×{n}
            </button>
          ))}
        </div>
        </>)}

        {/* Message */}
        <input
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          maxLength={200}
          placeholder="Message (optional)"
          className="mt-3 w-full rounded-xl border-[1.5px] border-[#F1D5C0] bg-white px-3 py-2.5 text-sm text-[#111] outline-none placeholder:text-[#BBA89A] focus:border-pink-400"
        />

        {error && (
          <div className="mt-3 rounded-xl border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-xl border border-[#F1D5C0] bg-white py-3 text-sm font-semibold text-[#7C5A46] hover:bg-[#FFF7F0]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={send}
            disabled={sending || !selected || !target.trim()}
            className="flex-[2] rounded-xl bg-gradient-to-r from-pink-500 to-fuchsia-500 py-3 text-sm font-bold text-white disabled:opacity-40"
          >
            {sending
              ? "Sending…"
              : selected
                ? toAll
                  ? `Gift Shower ${selected.name} · 🪙 ${(selected.price * Math.max(1, people.length)).toLocaleString()}`
                  : combo > 1
                  ? `Send combo ×${combo} 🔥 · 🪙 ${(selected.price * combo).toLocaleString()}`
                  : `Send ${selected.name} · 🪙 ${selected.price.toLocaleString()}`
                : "Pick a gift"}
          </button>
        </div>
      </div>

      {/* 👥 who gets it: everyone in the room (a Gift Shower) or one person */}
      {picker && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/40" onClick={() => setPicker(false)}>
          <div
            className="flex max-h-[75vh] w-full max-w-md flex-col rounded-t-3xl bg-white p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center">
              <h3 className="flex-1 text-base font-black text-[#431407]">👥 Who gets it?</h3>
              <button type="button" onClick={() => setPicker(false)} className="px-2 text-lg text-[#9CA3AF]">✕</button>
            </div>
            <input
              value={pickQuery}
              onChange={(e) => setPickQuery(e.target.value.slice(0, 30))}
              placeholder="🔍 Search name…"
              className="mt-2 w-full rounded-xl border-[1.5px] border-[#F1D5C0] bg-[#FFFBF8] px-3 py-2.5 text-sm text-[#111] outline-none placeholder:text-[#BBA89A] focus:border-pink-400"
            />
            <div className="mt-2 min-h-0 flex-1 overflow-y-auto">
              {onShower && !pq && (
                <PickRow badge="🎉" name="All in the room" note={`· ${people.length} ${people.length === 1 ? "person" : "people"}`} on={toAll} bold
                  onClick={() => { setTarget(ALL); setPicker(false); setError(""); }} />
              )}
              {shownPeople.map((p) => (
                <PickRow key={p} badge={p.slice(0, 1).toUpperCase()} name={p} on={!toAll && target.toLowerCase() === p.toLowerCase()}
                  onClick={() => { setTarget(p); setPicker(false); setError(""); }} />
              ))}
              {shownPeople.length === 0 && (
                <p className="py-4 text-center text-sm text-[#9A6B4F]">Nobody named &quot;{pickQuery.trim()}&quot; here</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function PickRow({ badge, name, note, on, bold, onClick }: { badge: string; name: string; note?: string; on: boolean; bold?: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex w-full items-center gap-2.5 border-b border-[#F5EDE6] px-1 py-2.5 text-left hover:bg-[#FFF7F0]">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FDE2C8] text-[13px] font-extrabold text-[#9A3412]">{badge}</span>
      <span className={`truncate text-[14.5px] text-[#431407] ${bold ? "font-bold" : ""}`} data-notranslate>{name}</span>
      {note && <span className="shrink-0 text-xs text-[#9A6B4F]">{note}</span>}
      <span className="flex-1" />
      <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 text-[11px] font-bold text-white ${on ? "border-[#10B981] bg-[#10B981]" : "border-[#E7D2BF] bg-white"}`}>{on ? "✓" : ""}</span>
    </button>
  );
}

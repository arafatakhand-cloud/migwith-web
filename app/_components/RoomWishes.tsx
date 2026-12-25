"use client";

// 🎉 Smart Wishes: the 🎉 button next to the message box, the wish list, and the card in
// the chat — the same as the app (RoomWishes.kt).
import { useState } from "react";
import { createPortal } from "react-dom";
import { WISH_CATS, WISH_SHARE, WISH_SHARE_OPTIONAL, sendRoomWish, wishOfToday, type WishLine } from "../../lib/wishes";
import { WISH_ITEMS } from "../../lib/wishItems";

const BRUSH: Record<string, string> = {
  birthday: "linear-gradient(135deg,#FF7A59,#F43F5E)",
  love: "linear-gradient(135deg,#EC4899,#BE185D)",
  marriage: "linear-gradient(135deg,#D946EF,#9333EA)",
  islamic: "linear-gradient(135deg,#0E9F6E,#047857)",
  bangladesh: "linear-gradient(135deg,#059669,#DC2626)",
  bangla: "linear-gradient(135deg,#059669,#DC2626)",
  world: "linear-gradient(135deg,#2563EB,#1E3A8A)",
  friendship: "linear-gradient(135deg,#14B8A6,#0F766E)",
  daily: "linear-gradient(135deg,#06B6D4,#0E7490)",
  congrats: "linear-gradient(135deg,#F59E0B,#EA580C)",
  support: "linear-gradient(135deg,#64748B,#334155)",
  roast: "linear-gradient(135deg,#F59E0B,#D97706)",
};
const OTHER = "linear-gradient(135deg,#8B5CF6,#6D28D9)";

/** The coloured card of a wish line. The two names stand out. */
export function WishCard({ w, from, fontPx }: { w: WishLine; from: string; fontPx: number }) {
  const parts: React.ReactNode[] = [];
  let rest = w.header;
  [from, w.to].filter(Boolean).forEach((n, i) => {
    const at = rest.indexOf(n);
    if (at < 0) return;
    parts.push(rest.slice(0, at));
    parts.push(
      <span key={i} data-notranslate className="rounded bg-white/25 px-1 font-black">
        {n}
      </span>
    );
    rest = rest.slice(at + n.length);
  });
  parts.push(rest);
  return (
    <div className="keep-round my-1 rounded-2xl px-3 py-2.5 text-white" style={{ background: BRUSH[w.cat] || OTHER }}>
      <p className="font-bold [overflow-wrap:anywhere]" style={{ fontSize: fontPx }}>
        {w.emoji} {parts}
      </p>
      <p className="mt-1 italic text-white/95 [overflow-wrap:anywhere]" style={{ fontSize: fontPx - 1 }}>
        “{w.quote}”
      </p>
      {w.kind !== "wish" && (
        <p className="mt-1 text-right text-[10.5px] text-white/75">
          /{w.kind}
          {w.kind === "roast" ? " · just for fun" : ""}
        </p>
      )}
    </div>
  );
}

/** 🎉 next to the message box. `people` = who is in the room. */
export function WishButton({ room, people, me }: { room: string; people: string[]; me: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Wishes"
        title="Wishes"
        className="keep-round flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-full text-[15px]"
        style={{ background: "linear-gradient(135deg,#FF7A59,#F43F5E)" }}
      >
        🎉
      </button>
      {open &&
        createPortal(
          <WishSheet room={room} people={people.filter((p) => p.toLowerCase() !== me.toLowerCase())} onClose={() => setOpen(false)} />,
          document.body
        )}
    </>
  );
}

function Chip({ on, onClick, children, tone = "navy" }: { on: boolean; onClick: () => void; children: React.ReactNode; tone?: "navy" | "pink" }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-[12.5px] font-extrabold ${
        on ? (tone === "pink" ? "bg-[#F43F5E] text-white" : "bg-[#0B1F3A] text-white") : "wish-chip bg-[#F1F4FA] text-[#0B2A5B]"
      }`}
    >
      {children}
    </button>
  );
}

function WishSheet({ room, people, onClose }: { room: string; people: string[]; onClose: () => void }) {
  const [today] = useState(() => wishOfToday());
  const todayItem = WISH_ITEMS.find((i) => i.code === today);
  const [to, setTo] = useState(people[0] || "");
  const [cat, setCat] = useState(todayItem?.cat || "birthday");
  const [code, setCode] = useState(todayItem?.code || "HBD");
  const [share, setShare] = useState("quote");
  const [lang, setLang] = useState("en");
  const [noOne, setNoOne] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");

  const isShare = cat === "share";
  const shareItem = WISH_SHARE.find((s) => s.kind === share);
  const needsPerson = !isShare || !!shareItem?.needs;
  const optional = isShare && WISH_SHARE_OPTIONAL.has(share);
  const cells: [string, string][] = isShare
    ? WISH_SHARE.map((s) => [s.kind, s.label])
    : WISH_ITEMS.filter((i) => i.cat === cat).map((i) => [i.code, `${i.emoji} ${i.title}`]);
  const label = isShare ? shareItem?.label || "" : (() => { const i = WISH_ITEMS.find((x) => x.code === code); return i ? `${i.emoji} ${i.title}` : ""; })();
  const canSend = !busy && (!needsPerson || !!to);

  const pickCat = (k: string) => {
    setCat(k);
    if (k !== "share" && WISH_ITEMS.find((i) => i.code === code)?.cat !== k) setCode(WISH_ITEMS.find((i) => i.cat === k)?.code || code);
  };
  const send = async () => {
    setBusy(true);
    setStatus("");
    const err = isShare
      ? await sendRoomWish(room, share, { to: needsPerson || (optional && !noOne) ? to : "" })
      : await sendRoomWish(room, "wish", { code, to, lang });
    setBusy(false);
    if (err) setStatus(err);
    else onClose();
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/40" onClick={onClose}>
      <div data-wishes onClick={(e) => e.stopPropagation()} className="flex max-h-[85vh] w-full max-w-lg flex-col rounded-t-[22px] bg-white p-3 pb-[max(12px,env(safe-area-inset-bottom))] text-[#0B2A5B]">
        <div className="flex items-center">
          <p className="flex-1 text-base font-black">🎉 Wishes</p>
          <button type="button" onClick={onClose} aria-label="Close" className="px-2 text-lg text-[#8A97AD]">
            ✕
          </button>
        </div>
        {(needsPerson || optional) && (
          <>
            <p className="mb-1 mt-1 text-xs text-[#8A97AD]">{optional ? "To (optional)" : "To"}</p>
            {people.length === 0 ? (
              <p className="text-[13px] text-[#8A97AD]">Nobody else is in the room.</p>
            ) : (
              <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                {optional && (
                  <Chip tone="pink" on={noOne} onClick={() => setNoOne(true)}>
                    No one
                  </Chip>
                )}
                {people.map((p) => (
                  <Chip key={p} tone="pink" on={p === to && !(optional && noOne)} onClick={() => (setTo(p), setNoOne(false))}>
                    <span data-notranslate>{p}</span>
                  </Chip>
                ))}
              </div>
            )}
          </>
        )}
        <div className="mt-2.5 flex gap-1.5 overflow-x-auto pb-0.5">
          {WISH_CATS.map(([k, l]) => (
            <Chip key={k} on={k === cat} onClick={() => pickCat(k)}>
              {l}
            </Chip>
          ))}
        </div>
        {todayItem && (
          <button type="button" onClick={() => (setCat(todayItem.cat), setCode(todayItem.code))} className="mt-2 rounded-xl bg-[#FFF4E5] p-2 text-left text-xs text-[#7A4B00]">
            ✨ Today: {todayItem.emoji} {todayItem.title}
          </button>
        )}
        <div className="mt-2 grid min-h-0 flex-1 grid-cols-2 content-start gap-1.5 overflow-y-auto">
          {cells.map(([k, l]) => {
            const on = isShare ? k === share : k === code;
            return (
              <button
                key={k}
                type="button"
                onClick={() => (isShare ? setShare(k) : setCode(k))}
                className={`rounded-xl border-[1.5px] px-2.5 py-2 text-left ${on ? "border-[#F43F5E] bg-[#F43F5E]/10" : "wish-cell border-[#F1F4FA]"}`}
              >
                <span className="block text-[13px] font-bold leading-snug">{l}</span>
                <span className="block text-[10.5px] text-[#8A97AD]">{isShare ? `/${k}` : k} · 10 messages</span>
              </button>
            );
          })}
        </div>
        {!isShare && cat !== "bangla" && (
          <div className="mt-2 flex gap-1.5">
            <Chip on={lang === "en"} onClick={() => setLang("en")}>
              English
            </Chip>
            <Chip on={lang === "bn"} onClick={() => setLang("bn")}>
              বাংলা
            </Chip>
          </div>
        )}
        {status && <p className="mt-1.5 text-[12.5px] text-[#D93025]">{status}</p>}
        <button type="button" disabled={!canSend} onClick={send} className={`mt-2 w-full rounded-2xl py-3 text-[15px] font-black text-white ${canSend ? "bg-[#F43F5E]" : "bg-[#B8BFCC]"}`}>
          {busy ? "Sending…" : `Send ${label}`}
        </button>
      </div>
    </div>
  );
}

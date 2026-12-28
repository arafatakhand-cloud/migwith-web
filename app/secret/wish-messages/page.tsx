"use client";

import { useEffect, useState } from "react";
import { httpsCallable } from "../../../lib/functions";
import { functions } from "../../../lib/firebase";
import { useFounderPerms } from "../../../lib/founder";
import { WISH_CATS, WISH_SHARE } from "../../../lib/wishes";
import { WISH_ITEMS } from "../../../lib/wishItems";
import { FounderShell, card } from "../_Shell";

// 🎉 Wish Messages (miGlife only): add your own /wish messages, hide built-in ones
// (server: wishMessages). One message of the list comes at random. Same as the app.

type Msg = { text: string; builtIn: boolean; hidden: boolean; i: number };
type Res = { en?: Msg[]; bn?: Msg[] };
const wishMessagesFn = httpsCallable<Record<string, unknown>, Res>(functions, "wishMessages");

function Pill({ on, onClick, disabled, children }: { on: boolean; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button type="button" disabled={disabled} onClick={onClick} className={`rounded-full px-3 py-1.5 text-[12.5px] font-bold ${on ? "bg-[#0B1F3A] text-white" : "bg-[#F1F4FA] text-[#0B2A5B]"}`}>
      {children}
    </button>
  );
}

export default function WishMessagesPage() {
  const f = useFounderPerms();
  const miglife = f.isMigwith;
  const [cat, setCat] = useState("birthday");
  const [key, setKey] = useState("HBD");
  const [lang, setLang] = useState<"en" | "bn">("en");
  const [en, setEn] = useState<Msg[] | null>(null);
  const [bn, setBn] = useState<Msg[] | null>(null);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");

  const call = async (args: Record<string, unknown>, ok = "") => {
    setBusy(true);
    setStatus("");
    try {
      const r = (await wishMessagesFn({ ...args, key })).data;
      setEn(r.en || []);
      setBn(r.bn || []);
      if (ok) setStatus(ok);
      return true;
    } catch (e: any) {
      setStatus("❌ " + (e?.message || "Could not load."));
      return false;
    } finally {
      setBusy(false);
    }
  };
  useEffect(() => {
    if (!miglife) return;
    setEn(null);
    setBn(null);
    void call({ action: "get" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, miglife]);

  const codes: [string, string][] =
    cat === "share" ? WISH_SHARE.map((s) => [s.kind, s.label]) : WISH_ITEMS.filter((i) => i.cat === cat).map((i) => [i.code, `${i.emoji} ${i.title}`]);
  const list = lang === "bn" ? bn : en;
  const count = (l: Msg[] | null) => (l ? l.filter((m) => !m.hidden).length : 0);

  return (
    <FounderShell title="🎉 Wish Messages" allowed={miglife} loaded={f.loaded}>
      <div className={`${card} space-y-3`}>
        <div className="flex flex-wrap gap-1.5">
          {WISH_CATS.map(([k, l]) => (
            <Pill
              key={k}
              on={k === cat}
              disabled={busy}
              onClick={() => {
                setCat(k);
                setKey(k === "share" ? WISH_SHARE[0].kind : WISH_ITEMS.find((i) => i.cat === k)!.code);
                setLang(k === "bangla" ? "bn" : "en");
              }}
            >
              {l}
            </Pill>
          ))}
        </div>
        <p className="text-xs text-[#5B6B8C]">Wish</p>
        <div className="flex flex-wrap gap-1.5">
          {codes.map(([k, l]) => (
            <Pill key={k} on={k === key} disabled={busy} onClick={() => setKey(k)}>
              {l}
            </Pill>
          ))}
        </div>
        <div className="flex gap-1.5">
          <Pill on={lang === "en"} disabled={busy} onClick={() => setLang("en")}>
            English · {count(en)}
          </Pill>
          {cat !== "share" && (
            <Pill on={lang === "bn"} disabled={busy} onClick={() => setLang("bn")}>
              বাংলা · {count(bn)}
            </Pill>
          )}
        </div>
        <p className="text-[11px] font-extrabold tracking-wide text-[#5B6B8C]">MESSAGES (one comes at random)</p>
        <div className="divide-y divide-[#EEF2F8]">
          {list === null ? (
            <p className="py-2 text-[13px] text-[#5B6B8C]">Loading…</p>
          ) : list.length === 0 ? (
            <p className="py-2 text-[13px] text-[#5B6B8C]">No messages yet — add one below.</p>
          ) : (
            list.map((m, n) => (
              <div key={`${m.builtIn}-${m.i}-${m.text}`} className="flex items-start gap-2 py-2">
                <span className="w-5 text-xs text-[#5B6B8C]">{n + 1}</span>
                <span data-notranslate className={`flex-1 text-[13px] ${m.hidden ? "text-[#5B6B8C] line-through" : ""}`}>
                  {m.text}
                </span>
                {m.builtIn ? (
                  <button type="button" disabled={busy} onClick={() => call({ action: m.hidden ? "unhide" : "hide", lang, i: m.i })} className={`rounded-lg bg-[#F1F4FA] px-2 py-1 text-[11.5px] font-extrabold ${m.hidden ? "text-[#0E9F6E]" : "text-[#5B6B8C]"}`}>
                    {m.hidden ? "Show" : "Hide"}
                  </button>
                ) : (
                  <button type="button" disabled={busy} onClick={() => call({ action: "remove", lang, text: m.text }, "✅ Removed")} aria-label="Remove" className="px-2 text-sm font-black text-[#C62828]">
                    ✕
                  </button>
                )}
              </div>
            ))
          )}
        </div>
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value.slice(0, 300))}
          rows={2}
          placeholder={lang === "bn" ? "নতুন বাংলা লেখা…" : "Write a new message… (max 300)"}
          className="w-full rounded-xl border border-[#D5E3F5] bg-white p-3 text-sm text-[#0B2A5B] outline-none"
        />
        <div className="flex items-center gap-2">
          <span className="flex-1 text-xs text-[#5B6B8C]">{lang === "bn" ? "Adds to বাংলা" : "Adds to English"}</span>
          <button
            type="button"
            disabled={busy || !input.trim()}
            onClick={async () => {
              if (await call({ action: "add", lang, text: input.trim() }, "✅ Added")) setInput("");
            }}
            className="rounded-xl bg-[#0E9F6E] px-4 py-2 text-sm font-black text-white disabled:opacity-40"
          >
            {busy ? "…" : "+ Add"}
          </button>
        </div>
        {status && <p className="text-[13px] text-[#5B6B8C]">{status}</p>}
        <p className="text-[11.5px] text-[#5B6B8C]">Built-in = the server&apos;s 10 (Hide keeps them out of the random pick). Your own ones can be removed with ✕. New ones work at once in every room.</p>
      </div>
    </FounderShell>
  );
}

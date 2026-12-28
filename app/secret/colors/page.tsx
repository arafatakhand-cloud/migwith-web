"use client";

import { useState } from "react";
import { httpsCallable } from "../../../lib/functions";
import { functions } from "../../../lib/firebase";
import { useFounderPerms } from "../../../lib/founder";
import { SHOP_TEXT_COLORS, builtInRoleColor, useColorOverrides } from "../../../lib/senderColors";
import { useSpecialColors } from "../../../lib/specialColor";
import { saveWinnerColors } from "../../../lib/winnerMarks";
import { WinnerNamePreview } from "../../_components/RainbowName";
import { WinnerColorEdit } from "./_WinnerColorEdit";
import { FounderShell, card } from "../_Shell";

// 🎨 Role & Style colours (miGlife only, 2026-12-15): the ID colour of each role and of
// each Style Studio colour. Saved by founderSetColor into app_settings/shop_overrides;
// everyone sees it within a minute, no app update. Same as the app (RoleColorsTool).
const setColor = httpsCallable<{ kind: string; id: string; hex?: string; reset?: boolean }, { ok: boolean }>(functions, "founderSetColor");

const ROLES: [string, string, string, string][] = [
  ["admin", "🛡", "Admin", "rahim"],
  ["staff", "🪪", "Staff", "nila"],
  ["mentor", "💼", "Mentor", "osman"],
  ["merchant", "🏪", "Merchant", "box"],
  ["elite_user", "💠", "Honor Member", "sabuj"],
  ["country_representative", "🌍", "Country Rep", "sakib"],
  ["user", "👤", "User", "oly"],
  ["contest_winner", "🎄", "Contest Winner", "rafi"], // until edited: moving red · gold · green
];
const WINNER = "contest_winner";
const SHOP: [string, string, string][] = [
  ["king", "👑", "Emperor"],
  ["queen", "👼", "Angel"],
  ["mafia", "🎩", "Don"],
  ["vip", "⭐", "Star"],
  ["diamond", "💎", "Platinum"],
  ["premium", "🏵️", "Royal"],
  ["supporter", "🛡️", "Patron"],
  ["streamer", "🎬", "Icon"],
];
const SWATCHES = ["#0088A8", "#00B8D4", "#1565D8", "#7C3AED", "#DB2777", "#DC2626", "#EA580C", "#CA8A04", "#16A34A", "#0F766E"];
const HEX = /^#[0-9A-Fa-f]{6}$/;

export default function RoleColorsPage() {
  const f = useFounderPerms();
  const ov = useColorOverrides();
  const special = useSpecialColors();
  const winnerColors = special.winnerColors();
  const winnerStill = special.winnerStill();
  const [tab, setTab] = useState<"role" | "shop">("role");
  const [open, setOpen] = useState("");
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; error: boolean } | null>(null);

  const rows = tab === "role"
    ? ROLES.map(([id, icon, name, sample]) =>
        id === WINNER
          ? { id, icon, name, sample, color: winnerColors[0] || "#E22636", edited: winnerColors.length > 0 }
          : { id, icon, name, sample, color: ov.role[id] || builtInRoleColor(id), edited: !!ov.role[id] }
      )
    : SHOP.map(([id, icon, name]) => ({ id, icon, name, sample: "sabuj", color: ov.shop[id] || SHOP_TEXT_COLORS[id], edited: !!ov.shop[id] }));

  const save = async (id: string, reset: boolean) => {
    const hex = draft.trim().toUpperCase();
    if (!reset && !HEX.test(hex)) return setMsg({ text: "Colour: # and 6 letters/digits, e.g. #0088A8.", error: true });
    setBusy(true);
    setMsg(null);
    try {
      await setColor(reset ? { kind: tab, id, reset: true } : { kind: tab, id, hex });
      setMsg({ text: reset ? "✅ Back to the built-in colour" : `✅ Saved ${hex} — everyone sees it within a minute`, error: false });
      if (reset) setOpen("");
    } catch (e: any) {
      setMsg({ text: e?.message || "Could not save.", error: true });
    }
    setBusy(false);
  };

  // 🎄 the winners' 1–5 colours are saved in the rainbow names list (lib/winnerMarks.ts)
  const saveWinner = async (own: string[], still: boolean) => {
    setBusy(true);
    setMsg(null);
    try {
      await saveWinnerColors(own, still);
      setMsg({ text: own.length ? `✅ Saved ${own.join(" + ")} — everyone sees it within a minute` : "✅ Back to red · gold · green", error: false });
      if (!own.length) setOpen("");
    } catch (e: any) {
      setMsg({ text: e?.message || "Could not save.", error: true });
    }
    setBusy(false);
  };

  return (
    <FounderShell title="🎨 Role & Style colours" allowed={f.isMigwith} loaded={f.loaded}>
      <p className="mb-2 text-[12px] text-[#5B6B8C]">The ID colour of each role and Style Studio colour. Changes show for everyone in a minute — no app update.</p>
      <div className="mb-3 flex gap-1.5">
        {(["role", "shop"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => (setTab(t), setOpen(""), setMsg(null))}
            className={`rounded-full px-3 py-1.5 text-[13px] font-extrabold ${tab === t ? "bg-[#1E3A8A] text-white" : "border border-[#1E3A8A] text-[#1E3A8A]"}`}
          >
            {t === "role" ? `🛡 Roles (${ROLES.length})` : `🎨 Style Studio (${SHOP.length})`}
          </button>
        ))}
      </div>
      {msg && <p className={`mb-2 text-[13px] font-bold ${msg.error ? "text-[#DC2626]" : "text-[#0E9F6E]"}`}>{msg.text}</p>}
      <div className="space-y-1.5">
        {rows.map((r) => {
          const editing = open === r.id;
          const preview = editing && HEX.test(draft.trim()) ? draft.trim() : r.color;
          return (
            <div key={r.id} className={`${card} !p-2.5`} style={editing ? { outline: `2px solid ${preview}` } : undefined}>
              <div className="flex items-center gap-2">
                <span>{r.icon}</span>
                <div className="min-w-0 flex-1">
                  <p className="text-[13.5px] font-bold text-[#1E2633]">
                    {r.name} {r.edited && <span className="text-[10px] font-bold text-[#B45309]">· edited</span>}
                  </p>
                  <p className="text-[13px]">
                    {r.id === WINNER ? <WinnerNamePreview name={`${r.sample}:`} own={winnerColors} still={winnerStill} /> : <b style={{ color: preview }}>{r.sample}:</b>}{" "}
                    <span className="text-[#1E2633]">hello</span>
                  </p>
                </div>
                <span className="h-[22px] w-[22px] rounded-md" style={{ background: r.color }} />
                {r.id === WINNER && winnerColors.slice(1).map((c, i) => <span key={i} className="h-[22px] w-2.5 rounded-full" style={{ background: c }} />)}
                <code className="rounded-md bg-[#EEF0FF] px-1.5 py-0.5 text-[11.5px]">
                  {r.id !== WINNER ? r.color : winnerColors.length > 1 ? `${winnerColors.length} colours` : r.edited ? r.color.toUpperCase() : "Moving"}
                </code>
                <button type="button" onClick={() => (setOpen(editing ? "" : r.id), setDraft(r.color), setMsg(null))} className="text-[12px] font-extrabold text-[#1E3A8A]">
                  {editing ? "Close" : "Edit"}
                </button>
              </div>
              {editing && r.id === WINNER && (
                <WinnerColorEdit swatches={SWATCHES} saved={winnerColors} savedStill={winnerStill} busy={busy} onSave={saveWinner} />
              )}
              {editing && r.id !== WINNER && (
                <div className="mt-2">
                  <div className="flex flex-wrap gap-1.5">
                    {SWATCHES.map((s) => (
                      <button
                        key={s}
                        type="button"
                        aria-label={s}
                        onClick={() => setDraft(s)}
                        className="h-6 w-6 rounded-full"
                        style={{ background: s, outline: draft.toUpperCase() === s ? "3px solid #111" : undefined, outlineOffset: 2 }}
                      />
                    ))}
                  </div>
                  <div className="mt-2 flex gap-1.5">
                    <input
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      placeholder="#0088A8"
                      className="min-w-0 flex-1 rounded-lg border border-[#CCD3E0] px-2 py-1.5 text-[13px]"
                    />
                    <button type="button" disabled={busy} onClick={() => save(r.id, false)} className="rounded-lg bg-[#1E3A8A] px-3 py-1.5 text-[13px] font-extrabold text-white disabled:opacity-50">
                      Save
                    </button>
                    <button type="button" disabled={busy || !r.edited} onClick={() => save(r.id, true)} className="rounded-lg border border-[#CCD3E0] px-2.5 py-1.5 text-[13px] disabled:opacity-40">
                      Reset
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </FounderShell>
  );
}

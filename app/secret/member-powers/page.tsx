"use client";

import { useEffect, useState } from "react";
import { httpsCallable } from "../../../lib/functions";
import { functions } from "../../../lib/firebase";
import { useFounderPerms } from "../../../lib/founder";
import { FounderShell, card } from "../_Shell";

// 🔐 Member Powers (miGlife only) — the same as the app: what each role may do in PUBLIC rooms
// (+ 🎉 popup announcements). Server: getMemberPowers / setMemberPowers. Admin / Staff keep their
// old powers; for them only 📌 and 🎉 are switches.

type Powers = Record<string, boolean>;
type Res = { roles?: Record<string, Powers> };
const getFn = httpsCallable<Record<string, never>, Res>(functions, "getMemberPowers");
const setFn = httpsCallable<{ role: string; powers: Powers }, Res>(functions, "setMemberPowers");

const PUBLIC_POWERS: [string, string, string, string?][] = [
  ["silence", "🤫", "Silence / Unsilence"],
  ["lock", "🔒", "Lock / Unlock"],
  ["kick", "👢", "Kick"],
  ["mute", "🔇", "Mute"],
  ["announce", "📌", "Room announcement", "Pin a message on top of the chat"],
];
const APP_POWERS: [string, string, string, string?][] = [["popup", "🎉", "Popup announcement", "Shows to everyone after login + Announcements page"]];
const ROLES: [string, string][] = [
  ["admin", "🛡 Admin"], ["staff", "🪪 Staff"], ["nex", "💠 NEX"], ["country_representative", "🌍 Country Rep"],
  ["elite_user", "🎖 Honor"], ["mentor", "💼 Mentor"], ["merchant", "🏪 Merchant"],
];

export default function MemberPowersPage() {
  const f = useFounderPerms();
  const miglife = f.isMigwith;
  const [roles, setRoles] = useState<Record<string, Powers>>({});
  const [role, setRole] = useState("nex");
  const [edit, setEdit] = useState<Powers>({});
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");

  useEffect(() => {
    if (!miglife) return;
    getFn({})
      .then((r) => {
        const all = r.data.roles || {};
        setRoles(all);
        setEdit(all.nex || {});
      })
      .catch((e) => setStatus("❌ " + (e?.message || "Could not load.")))
      .finally(() => setLoaded(true));
  }, [miglife]);

  const builtIn = role === "admin" || role === "staff";
  const saved = roles[role] || {};
  const changed = [...PUBLIC_POWERS, ...APP_POWERS].some(([k]) => !!edit[k] !== !!saved[k]);
  const label = (ROLES.find(([k]) => k === role)?.[1] || role).split(" ").slice(1).join(" ");

  const save = async () => {
    setBusy(true);
    setStatus("");
    try {
      const r = await setFn({ role, powers: edit });
      const all = r.data.roles || { ...roles, [role]: edit };
      setRoles(all);
      setEdit(all[role] || {});
      setStatus(`✅ Saved ${label} powers`);
    } catch (e: any) {
      setStatus("❌ " + (e?.message || "Could not save."));
    } finally {
      setBusy(false);
    }
  };

  const group = (title: string, list: [string, string, string, string?][]) => (
    <div className={card}>
      <p className="text-[11.5px] font-extrabold tracking-wide text-[#5B6B8C]">{title}</p>
      <div className="divide-y divide-[#EEF2F8]">
        {list.map(([k, emoji, name, sub]) => {
          const fixed = builtIn && k !== "announce" && k !== "popup";
          const on = fixed || !!edit[k];
          return (
            <div key={k} className="flex items-center gap-2 py-2">
              <span className="w-7 text-base">{emoji}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-[#0B2A5B]">{name}</span>
                {sub && <span className="block text-[11px] text-[#5B6B8C]">{sub}</span>}
              </span>
              {fixed && <span className="text-[10.5px] text-[#5B6B8C]">always on</span>}
              <button
                type="button"
                role="switch"
                aria-checked={on}
                aria-label={name}
                disabled={fixed || busy}
                onClick={() => setEdit((v) => ({ ...v, [k]: !v[k] }))}
                className={`keep-round relative h-6 w-11 shrink-0 rounded-full disabled:opacity-60 ${on ? "bg-[#22A55A]" : "bg-[#CBD5E1]"}`}
              >
                <span className={`absolute top-[3px] h-[18px] w-[18px] rounded-full bg-white transition-all ${on ? "left-[23px]" : "left-[3px]"}`} />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <FounderShell title="🔐 Member Powers" allowed={miglife} loaded={f.loaded}>
      <div className="space-y-2.5">
        <div className="flex flex-wrap gap-1.5">
          {ROLES.map(([k, l]) => (
            <button
              key={k}
              type="button"
              disabled={busy}
              onClick={() => (setRole(k), setEdit(roles[k] || {}), setStatus(""))}
              className={`rounded-full px-3 py-1.5 text-[13px] font-bold ${k === role ? "bg-[#00A383] text-white" : "bg-white text-[#0B2A5B]"}`}
            >
              {l}
            </button>
          ))}
        </div>
        {!loaded ? (
          <p className="text-[13px] text-[#5B6B8C]">Loading…</p>
        ) : (
          <>
            {group("PUBLIC ROOMS", PUBLIC_POWERS)}
            {group("APP", APP_POWERS)}
            {builtIn && <p className="text-xs text-[#5B6B8C]">📌 and 🎉 for Admin / Staff are the same switches as Founders → Tools by role.</p>}
            <button type="button" disabled={!changed || busy} onClick={save} className={`w-full rounded-2xl py-3 text-[15px] font-extrabold text-white ${changed && !busy ? "bg-[#0B1F3A]" : "bg-[#8792A6]"}`}>
              {busy ? "Saving…" : `Save ${label} powers`}
            </button>
          </>
        )}
        {status && <p className="text-[13px] text-[#5B6B8C]">{status}</p>}
        <p className="text-[11.5px] text-[#5B6B8C]">Powers work in PUBLIC rooms only. Ban and Broadcast come in the next step.</p>
      </div>
    </FounderShell>
  );
}

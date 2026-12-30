"use client";

import { useEffect, useState } from "react";
import { collection, doc, getDocs, limit, onSnapshot, query, where } from "../../../lib/cloud";
import { db } from "../../../lib/firebase";
import { editNameList, MIGLIFE_RAINBOW_OFF, readMarks } from "../../../lib/winnerMarks";
import { isMainFounderName, useFounderPerms } from "../../../lib/founder";
import { useSpecialColors } from "../../../lib/specialColor";
import { RainbowName } from "../../_components/RainbowName";
import { FounderShell, card, input } from "../_Shell";

// 🌈 miGlife Rainbow names (2026-12-10): type an ID, Submit → that name moves in miglife's
// rainbow everywhere (colour only, no VIP perks). Saved in app_settings/rainbow_names
// { names, updatedAt }; the rules let only miglife / a founder with the VIP permission write it.
const REF = doc(db, "app_settings", "rainbow_names");

export default function RainbowNamesPage() {
  const f = useFounderPerms();
  const special = useSpecialColors();
  const allowed = f.can("vip");
  const [names, setNames] = useState<string[]>([]);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; error: boolean } | null>(null);

  useEffect(() => {
    if (!allowed) return;
    return onSnapshot(REF, (s) => setNames(((s.get("names") as unknown[]) || []).map((n) => String(n).toLowerCase()).filter(Boolean).sort()), () => {});
  }, [allowed]);

  const save = async (change: (saved: string[]) => string[], done: string) => {
    setBusy(true);
    try {
      await editNameList(change);
      setMsg({ text: done, error: false });
    } catch (e) {
      setMsg({ text: (e as Error)?.message || "Could not save.", error: true });
    } finally {
      setBusy(false);
    }
  };

  // "!…" entries are marks (winners, colours), not IDs; contest winners the server added are not
  // shown. Luxury Festival winners are listed, so their colour can be removed.
  const marks = readMarks(names);
  const ids = names.filter((n) => !n.startsWith("!") && (!marks.auto.has(n) || marks.festival.has(n)));

  const submit = async () => {
    const raw = name.trim();
    const n = raw.toLowerCase();
    if (!n || busy) return;
    // miglife's own rainbow: on again (no list entry needed — miglife has it by default)
    if (isMainFounderName(n)) {
      if (!marks.miglifeOff) return setMsg({ text: "miglife already has the rainbow.", error: false });
      await save((all) => all.filter((x) => x !== MIGLIFE_RAINBOW_OFF), "✓ miglife has the rainbow again");
      return setName("");
    }
    setBusy(true);
    let exists = true;
    try {
      const a = await getDocs(query(collection(db, "profiles"), where("usernameLower", "==", n), limit(1)));
      const b = a.empty ? await getDocs(query(collection(db, "profiles"), where("username", "==", raw), limit(1))) : a;
      exists = !b.empty;
    } catch {
      // can't check → allow
    }
    setBusy(false);
    if (!exists) return setMsg({ text: `No ID called "${raw}".`, error: true });
    if (names.includes(n)) return setMsg({ text: `${n} already has the rainbow.`, error: false });
    await save((all) => [...all.filter((x) => x.toLowerCase() !== n), n], `✓ ${n} now has the miGlife rainbow`);
    setName("");
  };

  return (
    <FounderShell title="🌈 miGlife Rainbow names" allowed={allowed} loaded={f.loaded}>
      <div className={card}>
        <p className="text-sm text-[#5B6B8C]">The ID&apos;s name moves in miGlife&apos;s rainbow — in rooms, chat, Feed and profile. Colour only (no VIP perks).</p>
        <div className="mt-3 flex gap-2">
          <input className={input} value={name} placeholder="ID name" maxLength={40} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && submit()} />
          <button type="button" disabled={busy || !name.trim()} onClick={submit} className="shrink-0 rounded-xl bg-[#F2711C] px-4 font-black text-white disabled:opacity-50">
            Submit
          </button>
        </div>
        {msg && <p className={`mt-2 text-sm font-bold ${msg.error ? "text-[#D32F2F]" : "text-[#16A34A]"}`}>{msg.text}</p>}
      </div>
      <div className={`${card} mt-3`}>
        <p className="text-xs font-black tracking-wider text-[#8A5A38]">RAINBOW IDs · {ids.length + (marks.miglifeOff ? 0 : 1)}</p>
        {ids.length === 0 && marks.miglifeOff && <p className="mt-2 text-sm text-[#8A5A38]">Nobody yet</p>}
        {!marks.miglifeOff && (
          <div className="flex items-center py-2.5">
            <span className="flex-1 text-[16px]"><RainbowName name="miglife" style={0} /></span>
            <button type="button" disabled={busy} onClick={() => save((all) => [...all.filter((x) => x !== MIGLIFE_RAINBOW_OFF), MIGLIFE_RAINBOW_OFF], "miglife's rainbow was removed (normal blue)")} className="rounded-full bg-[#FDECEC] px-3 py-1 text-xs font-extrabold text-[#D32F2F]">
              Remove
            </button>
          </div>
        )}
        {ids.map((n) => (
          <div key={n} className="flex items-center border-t border-[#F6E3D3] py-2.5 first:border-0">
            <span className="flex-1 text-[16px]"><RainbowName name={n} style={marks.festival.has(n) ? special.styleOf(n) : 0} /></span>
            {marks.festival.has(n) && <span className="mr-2 text-xs text-[#8A5A38]">festival</span>}
            <button type="button" disabled={busy} onClick={() => save((all) => all.filter((x) => x.toLowerCase() !== n && !(x.startsWith("!fest|") && x.toLowerCase().endsWith(`|${n}`))), `${n}'s rainbow was removed`)} className="rounded-full bg-[#FDECEC] px-3 py-1 text-xs font-extrabold text-[#D32F2F]">
              Remove
            </button>
          </div>
        ))}
      </div>
    </FounderShell>
  );
}

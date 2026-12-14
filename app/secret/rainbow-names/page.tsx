"use client";

import { useEffect, useState } from "react";
import { collection, doc, getDocs, limit, onSnapshot, query, serverTimestamp, setDoc, where } from "firebase/firestore";
import { db } from "../../../lib/firebase";
import { useFounderPerms } from "../../../lib/founder";
import { RainbowName } from "../../_components/RainbowName";
import { FounderShell, card, input } from "../_Shell";

// 🌈 miGlife Rainbow names (2026-12-10): type an ID, Submit → that name moves in miglife's
// rainbow everywhere (colour only, no VIP perks). Saved in app_settings/rainbow_names
// { names, updatedAt }; the rules let only miglife / a founder with the VIP permission write it.
const REF = doc(db, "app_settings", "rainbow_names");

export default function RainbowNamesPage() {
  const f = useFounderPerms();
  const allowed = f.can("vip");
  const [names, setNames] = useState<string[]>([]);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; error: boolean } | null>(null);

  useEffect(() => {
    if (!allowed) return;
    return onSnapshot(REF, (s) => setNames(((s.get("names") as unknown[]) || []).map((n) => String(n).toLowerCase()).filter(Boolean).sort()), () => {});
  }, [allowed]);

  const save = async (next: string[], done: string) => {
    setBusy(true);
    try {
      await setDoc(REF, { names: next, updatedAt: serverTimestamp() });
      setMsg({ text: done, error: false });
    } catch (e) {
      setMsg({ text: (e as Error)?.message || "Could not save.", error: true });
    } finally {
      setBusy(false);
    }
  };

  const submit = async () => {
    const raw = name.trim();
    const n = raw.toLowerCase();
    if (!n || busy) return;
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
    await save([...names, n].sort(), `✓ ${n} now has the miGlife rainbow`);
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
        <p className="text-xs font-black tracking-wider text-[#8A5A38]">RAINBOW IDs · {names.length}</p>
        {names.length === 0 && <p className="mt-2 text-sm text-[#8A5A38]">Nobody yet</p>}
        {names.map((n) => (
          <div key={n} className="flex items-center border-t border-[#F6E3D3] py-2.5 first:border-0">
            <span className="flex-1 text-[16px]"><RainbowName name={n} style={0} /></span>
            <button type="button" disabled={busy} onClick={() => save(names.filter((x) => x !== n), `${n}'s rainbow was removed`)} className="rounded-full bg-[#FDECEC] px-3 py-1 text-xs font-extrabold text-[#D32F2F]">
              Remove
            </button>
          </div>
        ))}
      </div>
    </FounderShell>
  );
}

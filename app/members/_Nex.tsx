"use client";

// 💠 Community → NEX: the list (everyone sees it), + Add / Remove for miGlife only
// (server: setNexMember). NEX is an extra title — it never replaces someone's role.
import { useEffect, useState } from "react";
import Link from "next/link";
import { collection, limit, onSnapshot, query, where } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { db, functions } from "../../lib/firebase";
import { NexBadge, NEX_JADE } from "../_components/NexBadge";

const setNexMemberFn = httpsCallable<{ username: string; add: boolean; targetUid?: string }, unknown>(functions, "setNexMember");

type Row = { uid: string; name: string; since: number };

export function NexMembers({ isMiglife }: { isMiglife: boolean }) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");

  useEffect(
    () =>
      onSnapshot(
        query(collection(db, "profiles"), where("nex", "==", true), limit(300)),
        (snap) =>
          setRows(
            snap.docs
              .map((d) => ({ uid: d.id, name: String(d.get("username") || ""), since: d.get("nexSince")?.toMillis?.() || 0 }))
              .filter((r) => r.name)
              .sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()))
          ),
        () => setRows((r) => r ?? [])
      ),
    []
  );

  const change = async (add: boolean, name: string, uid?: string) => {
    if (busy) return;
    setBusy(true);
    setStatus("");
    const username = name.trim().replace(/^@/, "");
    try {
      await setNexMemberFn({ username, add, ...(uid ? { targetUid: uid } : {}) });
      setStatus(add ? `✅ NEX added: ${username}` : `✅ NEX removed: ${username}`);
      if (add) setInput("");
    } catch (e: any) {
      setStatus("❌ " + (e?.message || "Could not save."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <p className="rounded-xl bg-[#E3F7F1] p-2.5 text-[12.5px] text-[#05624F]">
        💠 NEX can keep public rooms in order (🤫 silence / unsilence, and what else miglife allows in Secret → Member Powers).
      </p>
      {isMiglife && (
        <div className="mt-2.5 flex gap-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value.slice(0, 40))}
            placeholder="Username to add as NEX"
            className="min-w-0 flex-1 rounded-xl border border-[#C9D6EA] bg-white px-3 py-2.5 text-[15px] text-[#0B2A5B] outline-none"
          />
          <button type="button" disabled={busy || !input.trim()} onClick={() => change(true, input)} className="rounded-xl px-4 text-sm font-extrabold text-white disabled:opacity-50" style={{ background: NEX_JADE }}>
            {busy ? "…" : "+ Add"}
          </button>
        </div>
      )}
      {status && <p className="mt-2 text-[13px] text-[#35507E]">{status}</p>}
      <div className="mt-2.5 space-y-1.5">
        {rows === null ? (
          <p className="text-[13px] text-[#35507E]">Loading…</p>
        ) : rows.length === 0 ? (
          <p className="text-[13px] text-[#35507E]">No NEX yet.</p>
        ) : (
          rows.map((r) => (
            <div key={r.uid} className="flex items-center gap-2.5 rounded-2xl bg-white px-3 py-2.5 shadow-sm">
              <NexBadge size={34} />
              <Link href={`/profile/${encodeURIComponent(r.name)}`} className="min-w-0 flex-1">
                <span data-notranslate className="block truncate text-[15px] font-extrabold" style={{ color: NEX_JADE }}>
                  {r.name}
                </span>
                {r.since > 0 && <span className="block text-xs text-[#5B6B85]">Added {new Date(r.since).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</span>}
              </Link>
              {isMiglife && (
                <button type="button" disabled={busy} onClick={() => change(false, r.name, r.uid)} className="rounded-lg px-2 py-1.5 text-[12.5px] font-bold text-[#C62828]">
                  Remove
                </button>
              )}
            </div>
          ))
        )}
      </div>
      {isMiglife && <p className="mt-2 rounded-xl bg-[#FFF7E6] p-2.5 text-xs text-[#7A4B00]">Others see the list only. The Add field and Remove are shown to miglife only.</p>}
    </div>
  );
}

"use client";

// 🎄 Contest Winners — everyone sees the winners; miglife (or a founder with the VIP tool)
// also adds and removes. Same as the app's ContestWinnersView.
import { useState } from "react";
import Link from "next/link";
import { collection, getDocs, limit, query, where } from "firebase/firestore";
import { db } from "../../lib/firebase";
import { useFounderPerms } from "../../lib/founder";
import { useSpecialColors } from "../../lib/specialColor";
import { DAY_MS, WIN_DAYS, WINNER_STYLE, editWinners } from "../../lib/winnerMarks";
import { RainbowName } from "./RainbowName";

async function idExists(name: string, raw: string): Promise<boolean> {
  const profiles = collection(db, "profiles");
  for (const [field, value] of [["usernameLower", name], ["username", raw]] as const) {
    if (!(await getDocs(query(profiles, where(field, "==", value), limit(1)))).empty) return true;
  }
  return false;
}

export function ContestWinners() {
  const f = useFounderPerms();
  const canEdit = f.can("vip");
  const special = useSpecialColors();
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ text: string; bad: boolean } | null>(null);
  const now = Date.now();
  const winners = [...special.winners()].filter(([, until]) => until > now).sort((a, b) => a[0].localeCompare(b[0]));

  const run = async (work: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setNote(null);
    try {
      await work();
    } catch (e: any) {
      const m = String(e?.message || "");
      setNote({
        bad: true,
        text: /permission/i.test(m)
          ? "Staff check needed: type the code from your authenticator app (Settings › Security › 2-step verification), then try again."
          : m || "Could not save.",
      });
    } finally {
      setBusy(false);
    }
  };

  const submit = () => {
    const typed = [...new Set(input.split(/[,\s;]+/).map((s) => s.replace(/^@+/, "")).filter(Boolean))];
    if (!typed.length) return;
    void run(async () => {
      const good: string[] = [];
      const missing: string[] = [];
      for (const raw of typed) ((await idExists(raw.toLowerCase(), raw)) ? good : missing).push(raw.toLowerCase());
      if (good.length) await editWinners(good);
      setNote({
        bad: missing.length > 0,
        text: [good.length ? `${good.join(", ")}: colour and badge for ${WIN_DAYS} days` : "", missing.length ? `No ID called ${missing.join(", ")}` : ""]
          .filter(Boolean)
          .join("\n"),
      });
      setInput(missing.join(", "));
    });
  };

  return (
    <div>
      <div className="rounded-[28px] bg-white px-4 py-5 text-center shadow-sm">
        <p className="text-[76px] leading-none">🎄</p>
        <p className="mt-2 text-[25px]">
          <RainbowName name="Contest Winner" style={WINNER_STYLE} />
        </p>
        <p className="mt-1 text-[14px] text-[#5B6B85]">Name colour and Christmas badge for {WIN_DAYS} days</p>
      </div>
      {canEdit && (
        <div className="mt-4">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value.slice(0, 600))}
            placeholder="IDs, e.g. rafi, swit, isha"
            className="w-full rounded-2xl border border-[#C9D6EA] bg-white px-4 py-3 text-[15px] text-[#0B2A5B] outline-none"
          />
          <button type="button" disabled={busy || !input.trim()} onClick={submit} className="mt-2 w-full rounded-2xl bg-[#D3283A] py-3 font-extrabold text-white disabled:opacity-50">
            {busy ? "Saving…" : "Submit"}
          </button>
        </div>
      )}
      {note && <p className={`mt-2.5 whitespace-pre-line px-1 text-sm font-semibold ${note.bad ? "text-[#D32F2F]" : "text-[#16A34A]"}`}>{note.text}</p>}
      <p className="mt-6 px-1 text-sm font-extrabold text-[#0B2A5B]">
        Winners {winners.length > 0 && <span className="text-[#5B6B85]">{winners.length}</span>}
      </p>
      {winners.length === 0 ? (
        <p className="mt-2 px-1 text-sm text-[#5B6B85]">No winners yet.</p>
      ) : (
        <div className="mt-2 rounded-3xl bg-white py-1.5 shadow-sm">
          {winners.map(([name, until]) => {
            const left = Math.max(1, Math.ceil((until - now) / DAY_MS));
            return (
              <div key={name} className="flex items-center gap-3 px-4 py-2">
                <span className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#F1F4FA] text-lg font-black text-[#0B2A5B]">
                  {name.slice(0, 1).toUpperCase()}
                  <span className="absolute -bottom-1 -right-1 text-base">🎄</span>
                </span>
                <Link href={`/profile/${encodeURIComponent(name)}`} className="min-w-0 flex-1">
                  <span className="block truncate text-[17px]">
                    <RainbowName name={name} style={WINNER_STYLE} />
                  </span>
                  <span className="block text-[13px] text-[#5B6B85]">
                    Until {new Date(until).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
                    {canEdit ? ` · ${left === 1 ? "1 day" : `${left} days`} left` : ""}
                  </span>
                </Link>
                {canEdit && (
                  <button
                    type="button"
                    disabled={busy}
                    aria-label={`Remove ${name}`}
                    onClick={() =>
                      run(async () => {
                        await editWinners([], name);
                        setNote({ bad: false, text: `${name} is removed` });
                      })
                    }
                    className="h-9 w-9 rounded-full text-lg text-[#8A97AD]"
                  >
                    ✕
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

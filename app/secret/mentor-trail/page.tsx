"use client";

import { useEffect, useState } from "react";
import { httpsCallable } from "../../../lib/functions";
import { functions } from "../../../lib/firebase";
import { useFounderPerms } from "../../../lib/founder";
import { FounderShell } from "../_Shell";

// 🧑‍🏫 miGlife secret → Mentor Trail (2026-12-17): which Mentor got how much trail on
// which day, and (tap a Mentor) from whose spending. Read only. Server: founderMentorTrail
// (miGlife only). Same as the app (MentorTrailTool).

type DayRow = { mentor: string; amount: number };
type Person = { spender: string; via: string; rate: number; spend: number; earned: number };
type DayRes = { date: string; live: boolean; total: number; rows: DayRow[] };
type MentorRes = { date: string; mentor: string; live: boolean; total: number; paid: number | null; rows: Person[] };

const call = httpsCallable<Record<string, unknown>, DayRes & MentorRes>(functions, "founderMentorTrail");
const fmt = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 2 });
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "YYYY-MM-DD" in Dhaka time, n days before today. */
function dayKey(daysAgo: number) {
  const d = new Date(Date.now() + 6 * 3600 * 1000 - daysAgo * 86400 * 1000);
  return d.toISOString().slice(0, 10);
}
function dayLabel(k: string) {
  const [y, m, d] = k.split("-");
  return `${Number(d)} ${MONTHS[Number(m) - 1] || m} ${y}`;
}

const ink = "#431407";
const sub = "#9A6B4F";
const box = "flex h-[38px] w-[38px] items-center justify-center rounded-[10px] border border-[#F1D5C0] bg-white text-lg font-extrabold text-[#9A3412]";
const rowCls = "flex w-full items-center gap-2.5 rounded-[14px] border border-[#F6DCCB] bg-white px-3 py-2.5 text-left";

function Total({ title, total, live, note }: { title: string; total: number; live: boolean; note: string }) {
  return (
    <div className="rounded-2xl px-3.5 py-3 text-white" style={{ background: "linear-gradient(135deg,#FDBA74,#FB923C)" }}>
      <p className="text-xs">{title}</p>
      <p className="flex items-center">
        <b className="text-[26px] font-extrabold">{fmt(total)}</b>
        <span className="ml-1 text-[15px]">coins</span>
        <span className="ml-2 rounded-lg bg-white px-1.5 py-0.5 text-[11px] font-extrabold text-[#C2410C]">{live ? "LIVE" : "PAID ✓"}</span>
      </p>
      {note && <p className="text-xs">{note}</p>}
    </div>
  );
}

export default function MentorTrailPage() {
  const f = useFounderPerms();
  const [daysAgo, setDaysAgo] = useState(1); // yesterday first: the last paid day
  const [picked, setPicked] = useState<string | null>(null);
  const [day, setDay] = useState<DayRes | null>(null);
  const [person, setPerson] = useState<MentorRes | null>(null);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState("");
  const date = dayKey(daysAgo);

  useEffect(() => {
    if (!f.isMigwith) return;
    let stop = false;
    setLoading(true);
    setMsg("");
    if (picked) setPerson(null);
    else setDay(null);
    call(picked ? { date, mentor: picked } : { date })
      .then((r) => {
        if (stop) return;
        if (picked) setPerson(r.data);
        else setDay(r.data);
      })
      .catch((e) => !stop && setMsg(`❌ ${e instanceof Error ? e.message : "Could not load."}`))
      .finally(() => !stop && setLoading(false));
    return () => {
      stop = true;
    };
  }, [f.isMigwith, date, picked]);

  const direct = person?.rows.filter((p) => !p.via) || [];
  const viaMerchant = person?.rows.filter((p) => p.via) || [];
  const personRow = (p: Person) => (
    <div key={`${p.spender}|${p.via}`} className={rowCls}>
      <div className="flex-1">
        <p className="text-[15px] font-bold text-[#7F1D1D]">{p.spender}</p>
        <p className="text-[11.5px] text-[#8B6F5C]">{(p.via ? `via merchant ${p.via} · ` : "") + `spent ${fmt(p.spend)}`}</p>
      </div>
      <p className="text-sm font-extrabold text-[#15803D]">+{fmt(p.earned)}</p>
    </div>
  );

  return (
    <FounderShell
      title={picked ? `${picked} · ${dayLabel(date)}` : "🧑‍🏫 Mentor Trail"}
      allowed={f.isMigwith}
      loaded={f.loaded}
      onBack={picked ? () => setPicked(null) : undefined}
    >
      <div className="space-y-2 rounded-2xl bg-[#FFF7F0] p-3">
        {!picked ? (
          <>
            <p className="text-xs" style={{ color: sub }}>Which Mentor got how much trail, day by day. Read only.</p>
            <div className="flex items-center gap-2">
              <button className={box} onClick={() => setDaysAgo((d) => d + 1)} aria-label="Day before">‹</button>
              <p className="flex-1 rounded-xl border border-[#F1D5C0] bg-white py-2 text-center text-sm font-bold" style={{ color: ink }}>
                📅 {dayLabel(date)}
              </p>
              <button className={box} onClick={() => setDaysAgo((d) => Math.max(0, d - 1))} aria-label="Day after">›</button>
              <button
                className="rounded-full px-3 py-1.5 text-xs font-bold text-white"
                style={{ background: daysAgo === 0 ? "#C2410C" : "#E8A27A" }}
                onClick={() => setDaysAgo(0)}
              >
                Today
              </button>
            </div>
            <Total
              title={day?.live ? `Trail so far on ${dayLabel(date)} (paid at midnight)` : `Paid to Mentors on ${dayLabel(date)}`}
              total={day?.total || 0}
              live={!!day?.live}
              note={`${day?.rows.length || 0} Mentor${day?.rows.length === 1 ? "" : "s"}`}
            />
            {loading && !day && <p className="text-[13px]" style={{ color: sub }}>{daysAgo === 0 ? "Working out today… (a few seconds)" : "Loading…"}</p>}
            {msg && <p className="text-[13px] text-red-700">{msg}</p>}
            {day && day.rows.length === 0 && <p className="text-[13px]" style={{ color: sub }}>No Mentor trail on this day.</p>}
            {day?.rows.map((r, i) => (
              <button key={r.mentor} className={rowCls} onClick={() => setPicked(r.mentor)}>
                <span className="w-6 text-[13px] font-extrabold" style={{ color: sub }}>{i + 1}</span>
                <span className="flex-1 text-[15px] font-bold text-[#7F1D1D]">{r.mentor}</span>
                <span className="text-sm font-extrabold text-[#15803D]">{fmt(r.amount)}</span>
                <span className="text-[#C2A38F]">›</span>
              </button>
            ))}
          </>
        ) : (
          <>
            <Total
              title="Trail for the day"
              total={person?.total || 0}
              live={!!person?.live}
              note={
                person?.live
                  ? "LIVE — paid at midnight"
                  : person && person.paid !== null && person.paid !== person.total
                    ? `Paid: ${fmt(person.paid)} coins`
                    : ""
              }
            />
            {loading && !person && <p className="text-[13px]" style={{ color: sub }}>Loading… (a few seconds)</p>}
            {msg && <p className="text-[13px] text-red-700">{msg}</p>}
            {person && person.rows.length === 0 && <p className="text-[13px]" style={{ color: sub }}>Nobody&apos;s spending gave trail on this day.</p>}
            {direct.length > 0 && <p className="pt-1 text-[11px] font-extrabold tracking-wide text-[#9A3412]">DIRECT TAGS · 3%</p>}
            {direct.map(personRow)}
            {viaMerchant.length > 0 && <p className="pt-1 text-[11px] font-extrabold tracking-wide text-[#9A3412]">THROUGH MERCHANTS · 0.5%</p>}
            {viaMerchant.map(personRow)}
          </>
        )}
      </div>
    </FounderShell>
  );
}

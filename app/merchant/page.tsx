"use client";

import { countryFlag, countryInfoFor } from "../../lib/countries";
import { useEffect, useState } from "react";
import { useDarkTheme } from "../_components/SideMenuQ";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  where,
  type DocumentSnapshot,
} from "firebase/firestore";
import { db } from "../../lib/firebase";
import { useRequireLogin } from "../../lib/useRequireLogin";
import { useSession } from "../_components/AppSession";
import { PageShell } from "../_components/PageShell";
import { PageTitle } from "../_components/LightCards";
import { MerchantDashboard } from "./MerchantDashboard";
import { MentorIdCard } from "./MentorIdCard";
import { isMainFounderName } from "../../lib/founder";
import { Face, profileImageUrl } from "../_components/RankFace";

// Explore › miGlife Partner (Merchant Program), same documents as the app's MentorProgramPage:
// a normal user picks a mentor and sends a mentor_requests entry; an active
// mentor_merchants record opens the Merchant Dashboard; mentors get a link to
// the Mentor Dashboard (/mentor).

type Mentor = { username: string; level: number; country: string; status: string; photo: string; merchants: number; pending: number };

const toMs = (v: any) => (v && typeof v.toMillis === "function" ? v.toMillis() : 0);

// 🎨 mentor card colours, one after another
const MENTOR_COLORS = ["#7B3FC7", "#12AFC7", "#E0457B", "#22A447", "#3F55C7", "#FF6F00", "#E0A800"];

const card = "rounded-3xl bg-[#0B1F3A] p-6 text-center text-white shadow-lg";

export default function MerchantPage() {
  const ready = useRequireLogin();
  const { user, username } = useSession();
  const [loaded, setLoaded] = useState(false);
  const [isMentor, setIsMentor] = useState(false);
  const [level, setLevel] = useState(1);
  const [pending, setPending] = useState<DocumentSnapshot | null>(null);
  const [merchant, setMerchant] = useState<DocumentSnapshot | null>(null);
  const [step, setStep] = useState<"INTRO" | "PICK">("INTRO");
  // an active Merchant whose mentor's term ended, picking another mentor
  const [changeMentor, setChangeMentor] = useState(false);
  const [mentors, setMentors] = useState<Mentor[] | null>(null);
  const [selected, setSelected] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const uid = user?.uid;
  useEffect(() => {
    if (!uid || !username) return;
    (async () => {
      try {
        const me = await getDoc(doc(db, "users", uid));
        const role = String(me.get("role") || "").trim().toLowerCase();
        setLevel(Number(me.get("level") || 1));
        const mentor = role === "mentor" || isMainFounderName(username);
        setIsMentor(mentor);
        if (!mentor) {
          const [req, merch] = await Promise.all([
            getDocs(query(collection(db, "mentor_requests"), where("fromUsername", "==", username), where("status", "==", "pending"), limit(1))),
            getDocs(query(collection(db, "mentor_merchants"), where("merchantUsername", "==", username))),
          ]);
          setPending(req.docs[0] || null);
          // Only a RUNNING record (not run out) opens the Merchant Dashboard.
          // Run out or removed → the normal miGlife Partner page (Request
          // Pending for a renewal, or pick a mentor again), like the app.
          const active = merch.docs.find((m) => toMs(m.get("expiresAt")) > Date.now()) || null;
          setMerchant(active);
        }
      } catch (e: any) {
        setError(e?.message || "Could not load miGlife Partner.");
      } finally {
        setLoaded(true);
      }
    })();
  }, [uid, username]);

  // Mentors with how many merchants and pending requests each has ("in" takes 10 at a time here).
  useEffect(() => {
    if (step !== "PICK" || mentors) return;
    (async () => {
      const snap = await getDocs(query(collection(db, "profiles"), where("role", "==", "mentor"), limit(30)));
      const list: Mentor[] = snap.docs
        .map((d) => ({
          username: String(d.get("username") || "").trim(),
          level: Number(d.get("level") || 1),
          country: String(d.get("country") || "").trim(),
          status: String(d.get("statusMessage") || "").trim(),
          photo: profileImageUrl(d.data()),
          merchants: 0,
          pending: 0,
        }))
        .filter((m) => m.username);
      const names = list.map((m) => m.username);
      const chunks: string[][] = [];
      for (let i = 0; i < names.length; i += 10) chunks.push(names.slice(i, i + 10));
      const count = (field: string, extra: ReturnType<typeof where>[], coll: string) =>
        Promise.all(chunks.map((c) => getDocs(query(collection(db, coll), where(field, "in", c), ...extra)))).then((snaps) => {
          const m = new Map<string, number>();
          snaps.forEach((s) => s.docs.forEach((d) => m.set(String(d.get(field)), (m.get(String(d.get(field))) || 0) + 1)));
          return m;
        });
      const [merchants, pendings] = await Promise.all([
        count("mentorUsername", [], "mentor_merchants").catch(() => new Map<string, number>()),
        count("toMentor", [where("status", "==", "pending")], "mentor_requests").catch(() => new Map<string, number>()),
      ]);
      setMentors(list.map((m) => ({ ...m, merchants: merchants.get(m.username) || 0, pending: pendings.get(m.username) || 0 })));
    })().catch(() => setMentors([]));
  }, [step, mentors]);

  const send = async () => {
    if (!selected || busy) return;
    setBusy(true);
    setError("");
    try {
      const ref = await addDoc(collection(db, "mentor_requests"), {
        fromUsername: username,
        toMentor: selected,
        note: note.trim().slice(0, 500),
        level,
        status: "pending",
        createdAt: serverTimestamp(),
      });
      setPending(await getDoc(ref));
      setStep("INTRO");
      setChangeMentor(false);
    } catch (e: any) {
      setError(e?.message || "Could not send the request.");
    } finally {
      setBusy(false);
    }
  };

  const cancel = async () => {
    if (!pending || busy) return;
    setBusy(true);
    try {
      await deleteDoc(pending.ref);
      setPending(null);
    } catch (e: any) {
      setError(e?.message || "Could not cancel the request.");
    } finally {
      setBusy(false);
    }
  };

  // Only an active (not run out) merchant gets the full Merchant Dashboard.
  if (ready && loaded && merchant && uid && !(changeMentor && step === "PICK" && !pending)) {
    return (
      <MerchantDashboard
        me={username}
        uid={uid}
        merchantDoc={merchant}
        onChangeMentor={() => {
          setChangeMentor(true);
          setStep("PICK");
        }}
      />
    );
  }

  let body: React.ReactNode;
  if (!ready || !loaded) {
    // Waiting for the role check: plain page, no "Loading…" text.
    body = null;
  } else if (isMentor) {
    body = uid ? <MentorIdCard me={username} uid={uid} /> : null;
  } else if (pending) {
    body = (
      <div className={card}>
        <p className="text-4xl">⏳</p>
        <p className="mt-2 text-xl font-bold">Request Pending ⏳</p>
        <p className="mt-1 text-sm text-white/70">
          Waiting for <span data-notranslate>@{String(pending.get("toMentor") || "")}</span> to review your request.
        </p>
        <button type="button" onClick={cancel} disabled={busy} className="mt-4 rounded-xl bg-rose-600 px-6 py-2.5 text-sm font-bold disabled:opacity-50">
          {busy ? "Cancelling…" : "Cancel Request"}
        </button>
      </div>
    );
  } else if (step === "PICK") {
    // ☀️ Community's light look: white cards with profile pictures; the
    // chosen mentor gets a blue frame and ✓.
    body = (
      <div>
        <p className="mx-1 mb-3 text-[13px] text-[#5B6B8C]">Pick a mentor and send your request — they&apos;ll review and approve it. ✨</p>

        <div className="space-y-[9px]">
          {mentors === null ? (
            <p className="py-10 text-center text-sm text-[#5B6B8C]">Loading…</p>
          ) : mentors.length === 0 ? (
            <div className="rounded-[20px] bg-white py-7 text-center shadow-sm">
              <span className="text-3xl">🔍</span>
              <p className="mt-1.5 text-[13px] text-[#5B6B8C]">No mentors available right now.</p>
            </div>
          ) : (
            mentors.map((m, idx) => {
              const sel = selected === m.username;
              // 🎨 every mentor card its own colour (like the Community page)
              const c = MENTOR_COLORS[idx % MENTOR_COLORS.length];
              const info = m.country ? countryInfoFor(m.country) : undefined;
              const flag = info ? countryFlag(info.iso) : "📍";
              return (
                <div
                  key={m.username}
                  className="rounded-[20px] p-3 transition"
                  style={{
                    border: `${sel ? 2 : 1}px solid ${c}${sel ? "" : "40"}`,
                    background: `linear-gradient(90deg, #FFFFFF, #FFFFFF, ${c}${sel ? "33" : "1F"})`,
                    boxShadow: `0 ${sel ? 8 : 3}px ${sel ? 20 : 10}px ${c}${sel ? "40" : "1F"}`,
                  }}
                >
                  <div className="flex items-center gap-3">
                    <Face name={m.username} url={m.photo} size={52} ring={`linear-gradient(${c}${sel ? "" : "66"}, ${c})`} />
                    <span className="min-w-0 flex-1">
                      <span data-notranslate className="block truncate text-base font-black text-[#0B2A5B]">
                        @{m.username}
                      </span>
                      {m.country && (
                        <span className="block truncate text-xs text-[#5B6B8C]">
                          {flag} {m.country}
                        </span>
                      )}
                      {m.status && (
                        <span data-notranslate className="mt-0.5 block truncate text-[12px] italic text-[#38517F]">
                          💬 {m.status}
                        </span>
                      )}
                    </span>
                    <span className="shrink-0 rounded-full bg-[#FFF6DD] px-2.5 py-1 text-[11px] font-black text-[#B7791F]">⭐ Lv {m.level}</span>
                  </div>
                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full px-2.5 py-1 text-[11px] font-extrabold" style={{ background: `${c}1F`, color: c }}>
                      🏪 {m.merchants} merchants
                    </span>
                    <span className="rounded-full bg-[#FFF3D6] px-2.5 py-1 text-[11px] font-extrabold text-[#B7791F]">⏳ {m.pending} pending</span>
                    <button
                      type="button"
                      onClick={() => setSelected(sel ? "" : m.username)}
                      className={`ml-auto rounded-full px-[18px] py-2 text-[13px] font-black text-white transition active:scale-95 ${sel ? "bg-[#16A34A]" : ""}`}
                      style={sel ? undefined : { background: `linear-gradient(90deg, ${c}B3, ${c})` }}
                    >
                      {sel ? "✓ Chosen" : "Choose"}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* message + send in one bar */}
        <div className="mt-3 flex items-end gap-2 rounded-[20px] border border-[#E3EAF5] bg-white p-1.5 pl-3.5 shadow-sm focus-within:border-[#2F6ABD]">
          <span className="pb-2 text-lg">✍️</span>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value.slice(0, 500))}
            rows={1}
            placeholder={selected ? `Message to @${selected} (optional)` : "Message (optional)"}
            className="max-h-28 min-h-[40px] min-w-0 flex-1 resize-none bg-transparent py-2.5 text-[15px] text-[#0B2A5B] outline-none placeholder:text-[#8A9BBC]"
          />
          <button
            type="button"
            onClick={send}
            disabled={!selected || busy}
            className="h-10 shrink-0 rounded-[14px] px-4 text-sm font-black text-white disabled:opacity-40"
            style={{ background: "linear-gradient(90deg,#5A8FD6,#2F6ABD)" }}
          >
            {busy ? "…" : "Send 🚀"}
          </button>
        </div>
        <p className="mr-2 mt-1 text-right text-[11px] text-[#8A9BBC]">{selected ? `To @${selected}` : "Choose a mentor first"} · {note.length}/500</p>

        <button type="button" onClick={() => setStep("INTRO")} className="mt-1 w-full py-2 text-sm font-bold text-[#5B6B8C]">
          Back
        </button>
      </div>
    );
  } else {
    // 🧭 2026-12-09 the Merchant journey like the app (PartnerJourney.kt): an orange journey
    // card, 4 numbered steps on a line, a green EXAMPLE card and the "Start step 1 →" button.
    // Peach on cream in Light, the screenshot's dark look in Dark (inline colours).
    body = <JourneyIntro onStart={() => setStep("PICK")} />;
  }

  return (
    <PageShell light>
      <section className="mx-auto max-w-2xl px-3 pb-10 sm:px-6">
        <PageTitle title={step === "PICK" && !pending ? "Choose Your Mentor" : "miGlife Partner"} subtitle="Become or manage a Merchant" icon="🏪" backHref="/explore" />
        {error && <p className="mb-3 rounded-xl bg-white px-4 py-2 text-sm text-rose-600 shadow-sm">{error}</p>}
        {body}
      </section>
    </PageShell>
  );
}

function JourneyIntro({ onStart }: { onStart: () => void }) {
  const dark = useDarkTheme();
  const c = dark
    ? { card: "#1B1B1F", line: "#2C2C32", ink: "#F4F4F6", muted: "#A3A3AD", stepLine: "#3A3A40", chipBg: "#2A2A30", chipText: "#E8E8EC", heroBg: "#2A1C10", heroLine: "#6B4522", heroTitle: "#FFD29A", heroSub: "#C9B6A2", exBg: "#0F2419", exLine: "#1F6B42", exLabel: "#6EE7A8", exBig: "#FFFFFF", exGet: "#4ADE80" }
    : { card: "#FFFFFF", line: "#F6DCC6", ink: "#2B1406", muted: "#6E4122", stepLine: "#F2C9A6", chipBg: "#FFF1E4", chipText: "#5A3418", heroBg: "#FFF1E4", heroLine: "#F2C9A6", heroTitle: "#8A3D06", heroSub: "#6E4122", exBg: "#EAF8F0", exLine: "#A7DFC0", exLabel: "#15803D", exBig: "#2B1406", exGet: "#16A34A" };
  const STEP = ["#2F6FD6", "#7B4FE0", "#A742C8", "#1F8A45"];
  const steps: [string, string, string[]][] = [
    ["Pick a mentor", "Choose who will approve you", []],
    ["Send your request", "Add a short message (optional)", []],
    ["Get approved", "You're a Merchant for 30 days", []],
    ["Tag users & earn", "", ["5,000-coin tag", "2.5% on spending", "Paid every night"]],
  ];
  const Coin = () => (
    <svg viewBox="0 0 20 20" className="h-5 w-5 shrink-0" aria-hidden>
      <circle cx="10" cy="10" r="10" fill="#F5B800" />
      <circle cx="10" cy="10" r="6.2" fill="#FFD84D" stroke="#D99A00" strokeWidth="1.6" />
    </svg>
  );
  return (
    <div>
      <div className="flex items-center gap-3.5 rounded-[22px] p-3.5" style={{ background: c.heroBg, border: `1px solid ${c.heroLine}` }}>
        <span className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-2xl" style={{ background: "#EE861E" }}>
          <svg viewBox="0 0 24 24" className="h-[26px] w-[26px]" aria-hidden>
            <rect x="3" y="8" width="18" height="12" rx="3" fill="#fff" />
            <rect x="8.5" y="4" width="7" height="5" rx="1.5" fill="none" stroke="#fff" strokeWidth="2" />
            <path d="M3 13 H21" stroke="#EE861E" strokeWidth="1.6" />
          </svg>
        </span>
        <div className="min-w-0">
          <p className="truncate text-[18px] font-extrabold" style={{ color: c.heroTitle }}>Your Merchant journey</p>
          <p className="truncate text-[13px]" style={{ color: c.heroSub }}>4 steps · mentor approval required</p>
        </div>
      </div>

      <ol className="mt-3.5">
        {steps.map(([title, text, chips], i) => (
          <li key={title} className="flex gap-3.5">
            <span className="flex w-[34px] shrink-0 flex-col items-center">
              <span className="flex h-[34px] w-[34px] items-center justify-center rounded-full text-[15px] font-extrabold text-white" style={{ background: STEP[i] }}>{i + 1}</span>
              {i < steps.length - 1 && <span className="mb-1 mt-1.5 w-0.5 flex-1 rounded-sm" style={{ background: c.stepLine }} />}
            </span>
            <div className={`min-w-0 flex-1 rounded-[18px] px-3.5 py-3 ${i < steps.length - 1 ? "mb-2.5" : ""}`} style={{ background: c.card, border: `1px solid ${c.line}` }}>
              <p className="truncate text-[16px] font-bold" style={{ color: c.ink }}>{title}</p>
              {text && <p className="mt-0.5 text-[13.5px]" style={{ color: c.muted }}>{text}</p>}
              {chips.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {chips.map((x) => (
                    <span key={x} className="rounded-[10px] px-[9px] py-[5px] text-[12.5px] font-semibold" style={{ background: c.chipBg, color: c.chipText }}>{x}</span>
                  ))}
                </div>
              )}
            </div>
          </li>
        ))}
      </ol>

      <div className="mt-4 rounded-[22px] p-3.5" style={{ background: c.exBg, border: `1px solid ${c.exLine}` }}>
        <div className="flex items-center gap-3">
          <span className="flex h-[34px] w-[34px] items-center justify-center rounded-[10px]" style={{ background: "#22A564" }}>
            <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" aria-hidden>
              <path d="M12 20.5 C4 15 2 11 2.5 8 C3 4.5 8 3 12 7 C16 3 21 4.5 21.5 8 C22 11 20 15 12 20.5 Z" fill="#fff" />
            </svg>
          </span>
          <span className="text-[13px] font-extrabold tracking-[1.4px]" style={{ color: c.exLabel }}>EXAMPLE</span>
        </div>
        <div className="mt-3 flex items-end">
          <div className="min-w-0 flex-1">
            <p className="text-[12.5px]" style={{ color: c.muted }}>Your users spend</p>
            <p className="flex items-center gap-2 text-[22px] font-extrabold" style={{ color: c.exBig }}><Coin />100,000</p>
          </div>
          <svg viewBox="0 0 24 24" className="mb-1.5 h-6 w-6" fill="none" stroke={c.exGet} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M4 12 H19 M13 6 L19 12 L13 18" />
          </svg>
          <div className="min-w-0 flex-1 text-right">
            <p className="text-[12.5px]" style={{ color: c.muted }}>You get</p>
            <p className="flex items-center justify-end gap-2 text-[24px] font-extrabold" style={{ color: c.exGet }}><Coin />2,500</p>
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={onStart}
        className="sticky bottom-3 mt-4 flex h-14 w-full items-center justify-center gap-2.5 rounded-[28px] text-[16px] font-extrabold text-white transition active:scale-[.98]"
        style={{ background: "linear-gradient(90deg,#2F6FD6,#7B4FE0,#A742C8)" }}
      >
        Start step 1
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M4 12 H19 M13 6 L19 12 L13 18" />
        </svg>
      </button>
    </div>
  );
}

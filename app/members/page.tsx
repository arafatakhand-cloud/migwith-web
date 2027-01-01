"use client";

import { useEffect, useMemo, useState } from "react";
import { colorOverrides, useColorOverrides } from "../../lib/senderColors";
import Link from "next/link";
import { collection, doc, getDocs, limit, onSnapshot, orderBy, query, serverTimestamp, setDoc, where, type DocumentData } from "../../lib/cloud";
import { httpsCallable } from "../../lib/functions";
import { levelFromXp } from "../../lib/level";
import { db, functions } from "../../lib/firebase";
import { useSession } from "../_components/AppSession";
import { useRequireLogin } from "../../lib/useRequireLogin";
import { PageShell } from "../_components/PageShell";
import { PageTitle, PastelCard, SectionLabel } from "../_components/LightCards";
import { isMainFounderName } from "../../lib/founder";
import { NexBadge, NEX_JADE } from "../_components/NexBadge";
import { NexMembers } from "./_Nex";
import { ContestWinners } from "../_components/ContestWinners";
import { useIsClassic } from "../../lib/uiStyle";
import { CountryPickerDialog } from "../_components/CountryPicker";
import { countryFlag, countryInfoFor, countryWithFlag } from "../../lib/countries";

// Explore › Members, same categories and role checks as the app (MainActivity.kt).
// The founder (migwith) adds / removes Management members and Mentors here,
// through the changeManagementRole function like the app.

type Coins = { amount?: number; ok?: boolean; already?: boolean; error?: string } | null;
const changeManagementRole = httpsCallable<{ targetUid: string; role: string; operationId: string; days?: number }, { coins?: Coins }>(
  functions,
  "changeManagementRole"
);
const setRepCountry = httpsCallable<{ targetUid: string; country: string }, { ok?: boolean }>(functions, "setRepCountry");
// Founder: renew a mentor's 30-day term (+30 days from the current end).
const renewMentorship = httpsCallable<{ targetUid: string }, { ok?: boolean; mentorUntil?: number; coins?: Coins }>(functions, "renewMentorship");
// " · 💰 5,000 coins sent" after an Add / Renew (or why not).
const coinsNote = (c?: Coins) =>
  !c || !c.amount ? "" : c.ok ? ` · 💰 ${c.amount.toLocaleString()} coins sent` : c.error === "low-balance" ? " · ⚠️ coins NOT sent (your balance is too low)" : c.already ? "" : " · ⚠️ coins NOT sent";

// 💰 miglife: how many coins a Mentor gets when added / renewed (paid from
// miglife's balance by the server). app_settings/mentor_coin_grant.
function MentorCoinsSetting() {
  const [add, setAdd] = useState("");
  const [renew, setRenew] = useState("");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  useEffect(
    () =>
      onSnapshot(
        doc(db, "app_settings", "mentor_coin_grant"),
        (s) => {
          setAdd(Number(s.get("addAmount")) > 0 ? String(s.get("addAmount")) : "");
          setRenew(Number(s.get("renewAmount")) > 0 ? String(s.get("renewAmount")) : "");
        },
        () => {}
      ),
    []
  );
  const save = async () => {
    setSaving(true);
    setMsg("");
    try {
      await setDoc(doc(db, "app_settings", "mentor_coin_grant"), {
        addAmount: Math.floor(Number(add) || 0),
        renewAmount: Math.floor(Number(renew) || 0),
        updatedAt: serverTimestamp(),
      });
      setMsg("✅ Saved");
    } catch (e: any) {
      setMsg(e?.message || "Could not save.");
    } finally {
      setSaving(false);
    }
  };
  const box = (label: string, v: string, set: (x: string) => void) => (
    <label className="flex min-w-0 flex-1 items-center gap-1.5 rounded-xl border border-[#FFD54F66] bg-black/15 px-2.5 py-2">
      <span className="shrink-0 text-[11px] font-bold text-[#FFD54F]">{label}</span>
      <input
        inputMode="numeric"
        value={v}
        placeholder="0"
        onChange={(e) => set(e.target.value.replace(/[^\d]/g, "").slice(0, 9))}
        className="min-w-0 flex-1 bg-transparent text-[15px] font-bold text-white outline-none placeholder:text-white/40"
      />
    </label>
  );
  return (
    <div className="mt-2.5 border-t border-white/15 pt-2.5">
      <p className="text-[12px] font-bold text-[#FFD54F]">💰 COINS TO THE MENTOR (from your balance)</p>
      <div className="mt-1.5 flex gap-1.5">
        {box("Add", add, setAdd)}
        {box("Renew", renew, setRenew)}
        <button type="button" disabled={saving} onClick={save} className="shrink-0 rounded-full bg-[#FFD54F] px-4 text-sm font-extrabold text-black disabled:opacity-50">
          {saving ? "…" : "SAVE"}
        </button>
      </div>
      <p className="mt-1 text-[11px] text-white/60">{msg || "Sent automatically on ADD / RENEW. 0 = no coins."}</p>
    </div>
  );
}

// 💬 A member's status message, one line.
function StatusLine({ text, light = false }: { text: string; light?: boolean }) {
  return (
    <span className={`mt-0.5 block truncate text-[12px] italic ${light ? "text-[#38517F]" : "text-[#CBD5E8]"}`} data-notranslate>
      💬 {text}
    </span>
  );
}

// 🧑‍🏫 Mentorship term line: end date + days left (like the app).
function MentorTermLine({ untilMs, light = false }: { untilMs: number; light?: boolean }) {
  if (untilMs <= 0)
    return <span className={`block text-[11px] ${light ? "text-[#38517F]" : "text-[#CBD5E8]"}`}>⏳ 30-day term starts at the next daily check</span>;
  const daysLeft = Math.ceil((untilMs - Date.now()) / 86_400_000);
  const date = new Date(untilMs).toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" });
  const color = daysLeft <= 0 ? (light ? "#D32F2F" : "#FF6F7D") : daysLeft <= 5 ? (light ? "#B86D00" : "#FFB74D") : light ? "#00984A" : "#7CFFB2";
  return (
    <span className="block text-[11px] font-bold" style={{ color }}>
      {daysLeft <= 0 ? `⛔ Expired ${date} · renew now` : `⏳ Renew by ${date} · ${daysLeft} day${daysLeft > 1 ? "s" : ""} left`}
    </span>
  );
}
// 🎨 Readable cards (like the app): a DARK role colour (Merchant purple, Mentor
// red, Executive blue) on the navy card was hard to read → those lists get a
// light card; bright colours (Admin gold, Staff green, Elite cyan …) keep navy.
function isDarkAccent(hex: string): boolean {
  const n = parseInt(hex.replace("#", ""), 16);
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.45;
}

const MANAGED = new Set(["executive_board", "admin", "country_representative", "staff", "elite_user", "mentor"]);
const PROTECTED = new Set(["ceo", "owner", "superadmin"]);

type Category = { id: string; icon: React.ReactNode; title: string; subtitle: string; color: string; roles: string[] };

const MANAGEMENT: Category[] = [
  { id: "executive_board", icon: "🏅", title: "Executive Board", subtitle: "FOUNDER • Owner • Executive", color: "#3F55C7", roles: ["executive_board", "executive", "owner", "ceo"] },
  // (the order miGlife asked for: Executive Board, Staff, Admin, …)
  { id: "staff", icon: "🪪", title: "Staff", subtitle: "Staff IDs", color: "#22A447", roles: ["staff"] },
  { id: "admin", icon: "🛡", title: "Admin", subtitle: "Admin IDs", color: "#E0A800", roles: ["admin", "administrator", "superadmin"] },
  // 💠 2026-12-19 (miglife): NEX — an extra title, public-room helpers (_Nex.tsx)
  { id: "nex", icon: <NexBadge size={30} />, title: "NEX", subtitle: "NEX IDs • Public room helpers", color: NEX_JADE, roles: [] },
  { id: "country_representative", icon: "🌍", title: "Country Representative", subtitle: "Country representatives", color: "#9E6011", roles: ["country_representative", "countryrep", "country_rep"] },
  { id: "elite_user", icon: <HonorIcon />, title: "Honor Members", subtitle: "Honor members", color: "#1565D8", roles: ["elite_user", "elite"] },
];
const COMMUNITY: Category[] = [
  // 🎄 2026-12-25 (miglife): winners of the last 15 days (ContestWinners.tsx)
  { id: "contest", icon: "🎄", title: "Contest Winners", subtitle: "Winners of the last 15 days", color: "#D3283A", roles: [] },
  { id: "mentor", icon: "💼", title: "Mentor", subtitle: "Mentors", color: "#E12A2A", roles: ["mentor"] },
  { id: "merchant", icon: "🏪", title: "Merchant", subtitle: "Verified merchants", color: "#7B1FB8", roles: ["merchant"] },
  { id: "top", icon: "🏆", title: "Top Level Users", subtitle: "Highest level users", color: "#E0B000", roles: [] },
];

// Name colours on the dark rows (the app's accents).
const NAME_COLORS: Record<string, string> = {
  executive_board: "#8FA2FF",
  admin: "#FFD54F",
  country_representative: "#9E6011",
  staff: "#39FF14",
  elite_user: "#0088A8", // Deep Aqua (miglife 2026-12-15)
  mentor: "#FF4D4D",
  merchant: "#C77DFF",
  top: "#FFD54F",
};

type Member = { uid: string; name: string; photo: string; level: number; country: string; gender: string; roles: string[]; mentorUntilMs: number; eliteUntilMs: number; repCountry: string; status: string };

const norm = (v: string) => v.trim().toLowerCase().replace(/[-\s]/g, "_");

function toMember(uid: string, d: DocumentData): Member {
  const roles = [
    ...(Array.isArray(d.roles) ? d.roles.map((r: unknown) => norm(String(r))) : []),
    ...[d.role, d.memberType].filter((r) => typeof r === "string" && r.trim()).map((r) => norm(r)),
  ];
  return {
    uid,
    name: String(d.username || ""),
    photo: String(d.photoUrl || d.profilePic || d.avatarUrl || d.imageUrl || "").trim(),
    level: Number(d.level || 1),
    country: String(d.country || "").trim(),
    gender: String(d.gender || "").trim(),
    roles,
    repCountry: String(d.repCountry || "").trim(),
    status: String(d.statusMessage || "").trim(),
    mentorUntilMs:
      d.mentorUntil && typeof d.mentorUntil.toMillis === "function" ? d.mentorUntil.toMillis() : Number(d.mentorUntil || 0) || 0,
    eliteUntilMs: d.eliteUntil && typeof d.eliteUntil.toMillis === "function" ? d.eliteUntil.toMillis() : 0,
  };
}

// 🥇🥈🥉 Top Level Users: the first three in gold, silver and bronze.
const ROW_COLORS = ["#3B7BF0", "#22A06B", "#7B5CF0", "#F5A623", "#1FA2B8", "#E5484D", "#D9730D", "#E12A6B"];
const TOP3 = [
  { medal: "🥇", bg: "linear-gradient(90deg,#FFF6D6,#FFE7A0)", line: "#F2C94C", ring: "#F2C94C", glow: "#F2C94C55", ink: "#8A5A00" },
  { medal: "🥈", bg: "linear-gradient(90deg,#F7F9FC,#E3E9F2)", line: "#B8C3D3", ring: "#AEB9C9", glow: "#9AA6B855", ink: "#4A5873" },
  { medal: "🥉", bg: "linear-gradient(90deg,#FFF1E6,#F8D9C2)", line: "#E3A576", ring: "#E3A576", glow: "#C8784455", ink: "#8A4A1C" },
];

// 🎨 a Role colour changed on the secret page wins (lib/senderColors.ts)
const OVERRIDABLE = new Set(["admin", "staff", "mentor", "merchant", "elite_user", "country_representative"]);
function nameColorOf(id: string): string {
  return (OVERRIDABLE.has(id) && colorOverrides.role[id]) || NAME_COLORS[id];
}

export default function MembersPage() {
  useColorOverrides();
  const ready = useRequireLogin();
  const [members, setMembers] = useState<Member[] | null>(null);
  const [selected, setSelected] = useState<Category | null>(null);
  const { user, username } = useSession();
  const classicUi = useIsClassic();
  const isFounder = isMainFounderName(username);
  const [target, setTarget] = useState("");
  // 💠 Honor Members: for how many days (0 = no limit) — like the app
  const [honorDays, setHonorDays] = useState(30);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [reload, setReload] = useState(0);
  // 🏆 Top Level Users: the highest XP of EVERY ID (the same 15 as the Leaderboard), not
  // the top of the first 500 profiles
  const [topMembers, setTopMembers] = useState<Member[] | null>(null);
  useEffect(() => {
    if (!ready || selected?.id !== "top") return;
    getDocs(query(collection(db, "profiles"), orderBy("xp", "desc"), limit(15)))
      .then((s) =>
        setTopMembers(
          s.docs
            .map((d) => ({ ...toMember(d.id, d.data()), level: levelFromXp(Number(d.get("xp") || 0)) }))
            .filter((m) => m.name)
        )
      )
      .catch(() => setTopMembers([]));
  }, [ready, selected?.id]);
  // 🌍 miGlife picks which country a Country Representative represents
  const [countryPickFor, setCountryPickFor] = useState<Member | null>(null);

  useEffect(() => {
    if (!ready) return;
    // Everyone with a role on this page, asked by role (the first 500 profiles alone
    // could miss a new Staff member), 10 role names per query.
    const roleNames = [...new Set(MANAGEMENT.flatMap((c) => c.roles))];
    const roleChunks: string[][] = [];
    for (let i = 0; i < roleNames.length; i += 10) roleChunks.push(roleNames.slice(i, i + 10));
    Promise.all([
      getDocs(query(collection(db, "profiles"), limit(500))),
      Promise.all(roleChunks.map((c) => getDocs(query(collection(db, "profiles"), where("role", "in", c), limit(500))).catch(() => null))),
      // 🏪 a Merchant with another role too (Country Representative …) is still
      // listed under Merchant while their Merchant Program record runs
      getDocs(collection(db, "mentor_merchants")).catch(() => null),
    ])
      .then(async ([base, byRole, links]) => {
        const now = Date.now();
        const seen = new Map<string, DocumentData>();
        for (const d of [...base.docs, ...byRole.flatMap((r) => r?.docs || [])]) seen.set(d.id, d.data());
        const activeLinks = (links?.docs || []).filter((l) => (l.get("expiresAt")?.toMillis?.() || 0) > now);
        const activeMerchants = new Set(activeLinks.map((l) => String(l.get("merchantUsername") || "").trim().toLowerCase()));
        // A new Merchant outside the first 500 profiles: ask for them by name, 10 per query.
        const known = new Set([...seen.values()].map((d) => String(d.username || "").trim().toLowerCase()));
        const missing = [
          ...new Set(activeLinks.map((l) => String(l.get("merchantUsername") || "").trim()).filter((n) => n && !known.has(n.toLowerCase()))),
        ];
        const nameChunks: string[][] = [];
        for (let i = 0; i < missing.length; i += 10) nameChunks.push(missing.slice(i, i + 10));
        const extra = await Promise.all(
          nameChunks.flatMap((c) => [
            getDocs(query(collection(db, "profiles"), where("username", "in", c))).catch(() => null),
            getDocs(query(collection(db, "profiles"), where("usernameLower", "in", c.map((n) => n.toLowerCase())))).catch(() => null),
          ])
        );
        for (const r of extra) for (const d of r?.docs || []) seen.set(d.id, d.data());
        const all = [...seen.entries()];
        setMembers(
          all
            .map(([uid, data]) => toMember(uid, data))
            .filter((m) => m.name)
            .map((m) => (activeMerchants.has(m.name.toLowerCase()) && !m.roles.includes("merchant") ? { ...m, roles: [...m.roles, "merchant"] } : m))
        );
      })
      .catch(() => setMembers([]));
  }, [ready, reload]);

  // Username, MIG ID or UID → the user.
  const findTarget = async (input: string): Promise<Member | null> => {
    const v = input.trim();
    if (!v) return null;
    // Names are stored with their own capitals ("VIP", "Vip", "vip"), so try every spelling.
    const cap = v.charAt(0).toUpperCase() + v.slice(1).toLowerCase();
    const spellings = [...new Set([v, v.toLowerCase(), v.toUpperCase(), cap])].slice(0, 10);
    const snap0 = await getDocs(query(collection(db, "profiles"), where("usernameLower", "==", v.toLowerCase()), limit(1))).catch(() => null);
    if (snap0?.docs[0]) return toMember(snap0.docs[0].id, snap0.docs[0].data());
    for (const coll of ["profiles", "users"]) {
      const snap = await getDocs(query(collection(db, coll), where("username", "in", spellings), limit(1))).catch(() => null);
      const d = snap?.docs[0];
      if (d) return toMember(d.id, d.data());
    }
    const lower = v.toLowerCase();
    return (members || []).find((m) => m.name.toLowerCase() === lower || m.uid.toLowerCase() === lower) || null;
  };

  const change = async (input: string, add: boolean) => {
    if (!selected || !isFounder || busy) return;
    setBusy(true);
    setMessage("");
    try {
      const m = await findTarget(input);
      if (!m) throw new Error("User not found. Enter Username, MIG ID or UID.");
      if (m.uid === user?.uid) throw new Error("You cannot change your own management role.");
      if (m.roles.some((r) => PROTECTED.has(r))) throw new Error("FOUNDER account cannot be changed here.");
      const res = await changeManagementRole({ targetUid: m.uid, role: add ? selected.id : "user", operationId: crypto.randomUUID(), days: add && selected.id === "elite_user" ? honorDays : 0 });
      setMessage(`${selected.title} ${add ? "added" : "removed"}: ${m.name}${coinsNote(res.data?.coins)}`);
      setTarget("");
      setReload((n) => n + 1);
    } catch (e: any) {
      const text = String(e?.message || "");
      setMessage(text.startsWith("User not found") || text.startsWith("You cannot") || text.startsWith("FOUNDER") ? text : `Could not update member: ${text}`);
    } finally {
      setBusy(false);
    }
  };
  const canManage = isFounder && !!selected && MANAGED.has(selected.id);

  const list = useMemo(() => {
    if (!selected) return [];
    // 🏆 only the top 15, already sorted by XP
    if (selected.id === "top") return topMembers || [];
    if (!members) return [];
    return members
      .filter((m) => m.roles.some((r) => selected.roles.includes(r)))
      .sort((a, b) => b.level - a.level);
  }, [selected, members, topMembers]);
  // 🏆 Top Level Users always in the light Community look
  const lightCard = !!selected && (selected.id === "top" || isDarkAccent(selected.color));
  const isTop = selected?.id === "top";

  return (
    <PageShell light>
      <section className="mx-auto max-w-2xl px-3 lg:max-w-4xl pb-8 sm:px-6">
        {selected ? (
          <>
            {/* ‹ goes back to all the categories */}
            <PageTitle title={selected.title} subtitle={selected.subtitle} icon={selected.icon} onBack={() => setSelected(null)} />
            {selected.id === "contest" ? (
              <ContestWinners />
            ) : selected.id === "nex" ? (
              <NexMembers isMiglife={isFounder} />
            ) : (
              <>
            {canManage && (
              <div className="mb-2.5 rounded-2xl border bg-[#304477] p-2.5 text-white" style={{ borderColor: nameColorOf(selected.id) }}>
                <p className="flex items-center gap-1.5 text-sm font-bold text-[#FFD54F]">
                  👑 FOUNDER MANAGEMENT
                  <span className="ml-auto text-[13px]" style={{ color: nameColorOf(selected.id) }}>
                    ADD
                  </span>
                </p>
                <div className="mt-2 flex gap-1.5">
                  <input
                    value={target}
                    onChange={(e) => setTarget(e.target.value)}
                    placeholder="Username / MIG ID / UID"
                    className="min-w-0 flex-1 rounded-xl border bg-transparent px-3 py-2.5 text-base text-white outline-none placeholder:text-white/60"
                    style={{ borderColor: nameColorOf(selected.id) }}
                  />
                  <button
                    type="button"
                    disabled={busy || !target.trim()}
                    onClick={() => change(target, true)}
                    className="rounded-full bg-[#39FF14] px-5 text-sm font-extrabold text-black disabled:opacity-50"
                  >
                    ADD
                  </button>
                </div>
                {message && (
                  <p className={`mt-1.5 text-xs ${/^(Could not|User not found|You cannot|FOUNDER)/.test(message) ? "text-[#FF7B8A]" : "text-[#7CFFB2]"}`}>
                    {message}
                  </p>
                )}
                {selected.id === "elite_user" && <HonorDaysPicker days={honorDays} onPick={setHonorDays} />}
                {selected.id === "mentor" && <MentorCoinsSetting />}
              </div>
            )}
            {members === null || (selected.id === "top" && topMembers === null) ? (
              <p className="py-10 text-center text-sm text-[#5B6B8C]">Loading…</p>
            ) : list.length === 0 ? (
              <p className="py-10 text-center text-sm text-[#5B6B8C]">No members yet.</p>
            ) : (
              <ul className="grid gap-2 md:grid-cols-2">
                {list.map((m, i) => {
                  // 🥇🥈🥉 the top 3 stand out: gold, silver, bronze
                  const podium = isTop && i < 3 ? TOP3[i] : null;
                  // 🎨 from #4 down each row its own colour
                  const rowColor = isTop ? ROW_COLORS[i % ROW_COLORS.length] : selected.color;
                  return (
                  <li key={m.uid} className={podium && i === 0 ? "md:col-span-2" : ""}>
                    <Link
                      href={`/profile/${encodeURIComponent(m.name)}`}
                      data-keep-color=""
                      className={`flex items-center gap-3 rounded-2xl border px-3 py-2.5 shadow-[0_3px_0_#C9D8EA,0_6px_0_#B7C9E0,0_10px_14px_rgba(11,31,58,.16)] hover:brightness-110 active:translate-y-[2px] ${
                        lightCard ? "" : "border-[#3A3570] bg-gradient-to-r from-[#17163A] to-[#2B2656]"
                      }`}
                      style={
                        podium
                          ? { borderColor: podium.line, background: podium.bg, boxShadow: `0 4px 14px ${podium.glow}` }
                          : lightCard
                            ? { borderColor: `${rowColor}55`, background: `linear-gradient(90deg, #FFFFFF, #F6F2FB, ${rowColor}1A)` }
                            : undefined
                      }
                    >
                      {isTop &&
                        (podium ? (
                          <span className="w-7 text-center text-[24px] leading-none">{podium.medal}</span>
                        ) : (
                          <span className="w-7 text-center text-sm font-black" style={{ color: rowColor }}>
                            {i + 1}
                          </span>
                        ))}
                      <span
                        className={`flex shrink-0 items-center justify-center overflow-hidden rounded-full font-black ${podium ? "h-[52px] w-[52px]" : "h-11 w-11"} ${lightCard ? "" : "bg-white/10 text-white"}`}
                        style={
                          podium
                            ? { background: "#fff", color: podium.ink, boxShadow: `0 0 0 3px ${podium.ring}` }
                            : lightCard
                              ? { background: `${rowColor}1F`, color: rowColor }
                              : undefined
                        }
                      >
                        {m.photo ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={m.photo} alt="" className="h-full w-full object-cover" />
                        ) : (
                          m.name.slice(0, 1).toUpperCase()
                        )}
                      </span>
                      <span data-notranslate className="min-w-0 flex-1">
                        <span
                          className={`block truncate font-bold ${podium ? "text-[17px]" : ""}`}
                          style={{ color: podium ? podium.ink : isTop ? "#0B2A5B" : lightCard ? selected.color : nameColorOf(selected.id) || selected.color }}
                        >
                          {m.name}
                        </span>
                        {/* ⚧ gender · 🌍 country (from the profile), like the app */}
                        {(() => {
                          const g = m.gender.toLowerCase();
                          const gender = g === "male" || g === "m" ? "♂ Male" : g === "female" || g === "f" ? "♀ Female" : m.gender;
                          const info = m.country ? countryInfoFor(m.country) : null;
                          const country = m.country ? `${info ? countryFlag(info.iso) : "🌍"} ${m.country}` : "";
                          const about = [gender, country].filter(Boolean).join("  ·  ");
                          return about ? (
                            <span className={`block truncate text-xs ${lightCard ? "text-[#38517F]" : "text-white/70"}`}>{about}</span>
                          ) : null;
                        })()}
                        {selected.id === "elite_user" && (
                          <span className={`block text-[11px] ${lightCard ? "text-[#8A6A4A]" : "text-white/70"}`}>
                            💠 Honor Member · {m.eliteUntilMs > 0 ? `until ${fmtDay(m.eliteUntilMs)}${daysLeft(m.eliteUntilMs) > 0 ? ` (${daysLeft(m.eliteUntilMs)} day${daysLeft(m.eliteUntilMs) > 1 ? "s" : ""} left)` : ""}` : "no end date"}
                          </span>
                        )}
                        {/* the term is for miGlife; everyone else sees the mentor's status (if any) */}
                        {selected.id === "mentor" &&
                          (isFounder ? (
                            <MentorTermLine untilMs={m.mentorUntilMs} light={lightCard} />
                          ) : (
                            m.status && <StatusLine text={m.status} light={lightCard} />
                          ))}
                      </span>
                      {/* 🏅 the level, on the right */}
                      <span
                        className="shrink-0 rounded-xl border px-[9px] py-1 text-[13px] font-extrabold shadow-[inset_0_1px_0_#fff,0_2px_0_rgba(11,31,58,.16),0_4px_6px_rgba(11,31,58,.12)]"
                        style={{
                          color: podium ? podium.ink : lightCard ? rowColor : "#fff",
                          background: `${podium ? podium.line : rowColor}24`,
                          borderColor: `${podium ? podium.line : rowColor}80`,
                        }}
                      >
                        Lv {m.level}
                      </span>
                      {selected.id === "country_representative" &&
                        (m.repCountry || canManage) &&
                        (() => {
                          const info = countryInfoFor(m.repCountry);
                          const accent = nameColorOf(selected.id) || selected.color;
                          return (
                            <button
                              type="button"
                              disabled={!canManage || busy}
                              onClick={(e) => {
                                e.preventDefault();
                                setCountryPickFor(m);
                              }}
                              className="flex max-w-[150px] shrink-0 items-center gap-1.5 rounded-xl border px-2.5 py-[7px] text-[13px] font-bold shadow-[inset_0_1px_0_#fff,0_2px_0_rgba(11,31,58,.16),0_4px_6px_rgba(11,31,58,.12)] active:translate-y-[2px] disabled:cursor-default"
                              style={{ background: `${accent}24`, borderColor: `${accent}8C`, color: lightCard ? (m.repCountry ? "#0B2A5B" : "#5B6B8C") : m.repCountry ? "#fff" : "#CBD5E8" }}
                            >
                              <span className="text-lg leading-none">{info ? countryFlag(info.iso) : "🌍"}</span>
                              <span className="truncate">{info?.name || m.repCountry || "Set country"}</span>
                              {canManage && <span style={{ color: accent }}>▾</span>}
                            </button>
                          );
                        })()}
                      {canManage && selected.id === "mentor" && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={(e) => {
                            e.preventDefault();
                            if (busy) return;
                            setBusy(true);
                            renewMentorship({ targetUid: m.uid })
                              .then((res) => {
                                setMessage(`Mentorship renewed: ${m.name} (+30 days)${coinsNote(res.data?.coins)}`);
                                setReload((n) => n + 1);
                              })
                              .catch((err) => setMessage(`Could not renew: ${err?.message || ""}`))
                              .finally(() => setBusy(false));
                          }}
                          className={`px-1 text-xs font-bold ${lightCard ? "text-[#00984A]" : "text-[#7CFFB2]"}`}
                        >
                          RENEW
                        </button>
                      )}
                      {canManage ? (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={(e) => {
                            e.preventDefault();
                            change(m.uid, false);
                          }}
                          className={`px-2 text-xs font-bold ${lightCard ? "text-[#D32F2F]" : "text-[#FF6F7D]"}`}
                        >
                          REMOVE
                        </button>
                      ) : (
                        <span className={lightCard ? "text-[#8A97A8]" : "text-white/50"}>›</span>
                      )}
                    </Link>
                  </li>
                  );
                })}
              </ul>
            )}
            {canManage && (
              <p className="mt-2 px-1 text-xs text-[#35507E]">Only the FOUNDER can add or remove {selected.title} members.</p>
            )}
              </>
            )}
          </>
        ) : (
          <>
            <PageTitle title="Community" subtitle="Discover · Community" />
            <SectionLabel>Management</SectionLabel>
            <div className="grid gap-2.5 md:grid-cols-2">
              {MANAGEMENT.map((c, i) =>
                classicUi ? (
                  <PastelCard key={c.id} icon={c.icon} title={c.title} subtitle={c.subtitle} color={c.color} onClick={() => setSelected(c)} />
                ) : (
                  <NumberedCard key={c.id} n={i + 1} c={c} onClick={() => setSelected(c)} />
                )
              )}
            </div>
            <SectionLabel>Community</SectionLabel>
            <div className="grid gap-2.5 md:grid-cols-2">
              {COMMUNITY.map((c, i) =>
                classicUi ? (
                  <PastelCard key={c.id} icon={c.icon} title={c.title} subtitle={c.subtitle} color={c.color} onClick={() => setSelected(c)} />
                ) : (
                  <NumberedCard key={c.id} n={MANAGEMENT.length + i + 1} c={c} onClick={() => setSelected(c)} />
                )
              )}
            </div>
          </>
        )}
      </section>
      {countryPickFor && (
        <CountryPickerDialog
          selected={countryPickFor.repCountry}
          onClose={() => setCountryPickFor(null)}
          onPick={(picked) => {
            const rep = countryPickFor;
            setCountryPickFor(null);
            setBusy(true);
            setRepCountry({ targetUid: rep.uid, country: picked })
              .then(() => {
                setMessage(`Country set: ${rep.name} → ${countryWithFlag(picked)}`);
                setReload((n) => n + 1);
              })
              .catch((e) => setMessage(`Could not set country: ${e?.message || ""}`))
              .finally(() => setBusy(false));
          }}
        />
      )}
    </PageShell>
  );
}

// 🛡⭐ Honor Members: their own shield picture (was 🛡 "Elite User")
function HonorIcon() {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/badges/honor_member.png" alt="" className="inline-block h-[1.35em] w-[1.35em] align-[-0.3em]" />;
}

// 🔢 A numbered 3D card (Modern): number ball · icon · title · arrow ball, a rim
// and a lip in the category's colour — like the app.
function NumberedCard({ c, onClick }: { n: number; c: Category; onClick: () => void }) {
  // 🎨 flat row: no number ball, no icon before the name, a plain › (miglife)
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-[18px] border border-[#E3E8F2] bg-white px-4 py-3 text-left transition"
    >
      <span className="min-w-0 flex-1">
        <span className="block truncate text-base font-black text-[#0B2A5B]">{c.title}</span>
        <span className="block truncate text-xs text-[#5B6B8C]">{c.subtitle}</span>
      </span>
      <span className="shrink-0 text-xl leading-none text-[#A9B4C2]">›</span>
    </button>
  );
}

// 💠 2026-12-15 (miglife): Honor Members — for how many days. 0 = no limit.
const fmtDay = (ms: number) => new Date(ms).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
const daysLeft = (ms: number) => Math.ceil((ms - Date.now()) / 86_400_000);
function HonorDaysPicker({ days, onPick }: { days: number; onPick: (d: number) => void }) {
  return (
    <div className="mt-2">
      <p className="text-[12.5px] font-bold text-[#FFE0C2]">⏳ How long?</p>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {[7, 15, 30, 60, 90, 0].map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => onPick(d)}
            className={`rounded-full border px-3 py-1.5 text-[13px] ${d === days ? "border-[#FFD54F] bg-[#FFD54F] font-extrabold text-[#3B2300]" : "border-[#FFE0C2] font-bold text-[#FFE0C2]"}`}
          >
            {d === 0 ? "No limit" : `${d} days${d === days ? " ✓" : ""}`}
          </button>
        ))}
      </div>
      <p className="mt-1.5 text-[12px] text-[#FFE0C2]">
        {days === 0 ? "No end date · stays until removed." : `Ends ${fmtDay(Date.now() + days * 86_400_000)} · the role goes by itself. Add again to renew.`}
      </p>
    </div>
  );
}

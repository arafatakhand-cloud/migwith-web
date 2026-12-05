"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "../../lib/firebase";
import { getLang } from "../../lib/i18n";
import {
  PRAYER_KEYS, PRAYER_METHODS, clock, countdown, dateLine, digits, hijriLine, prayerDefaults, prayerState, pt, qiblaOf,
  ramadanInfo, readPrayerPrefs, resolvePrefs, savePrayerPrefs, type PrayerKey, type PrayerPrefs,
  FIVE, alarmEvents, alarmsOf, zonedMs, type AlarmEvent, type AlarmSet, type CustomAlarm, type FiveKey,
} from "../../lib/prayer";
import {
  PRAYER_CITIES, PRAYER_COUNTRY_NAME, PRAYER_DUAS, PRAYER_LANG_NAMES, PRAYER_LANGS, PRAYER_NAMES_99, PRAYER_ZIKRS, type PrayerLang,
} from "../../lib/prayerData";

// =============================================================================
// 🕌 PRAYER TIMES (miglife 2026-12-04), the same as the app (Prayer.kt):
//   usePrayer      — my city / method / language: from this browser, else from my
//                    profile's country (its capital, its usual method, its language)
//   PrayerPage     — times, Sehri / Iftar, next-prayer countdown, Ramadan, and 6 tools:
//                    📿 Tasbih · ✨ 99 Names · 🤲 Duas · 🧭 Qibla · 💰 Zakat · ⏰ Prayer alarm
//   PrayerFeedCard — the small card on top of the Feed
//   PrayerSysCard  — the daily "🕌 Prayer times" System post, shown for MY city and language
// Everything is worked out here in the browser; nothing is read from the server.
// =============================================================================

const RTL: PrayerLang[] = ["ur", "ar"];
const ICONS: Record<PrayerKey, string> = { fajr: "🌄", sunrise: "🌅", dhuhr: "☀️", asr: "🌤", maghrib: "🌇", isha: "🌙" };

let profileCountry: Promise<string> | null = null;
function myCountry(): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) return Promise.resolve("");
  if (!profileCountry) profileCountry = getDoc(doc(db, "users", uid)).then((s) => String(s.get("country") || "")).catch(() => "");
  return profileCountry;
}

export function usePrayer() {
  const [prefs, setPrefsState] = useState<PrayerPrefs | null>(null);
  useEffect(() => {
    const saved = readPrayerPrefs();
    if (saved) return setPrefsState(saved);
    let live = true;
    myCountry().then((c) => live && setPrefsState(prayerDefaults(c, getLang())));
    return () => {
      live = false;
    };
  }, []);
  const setPrefs = (p: PrayerPrefs) => {
    savePrayerPrefs(p);
    setPrefsState(p);
  };
  const r = prefs ? resolvePrefs(prefs) : null;
  return { prefs, setPrefs, ...(r || {}) } as { prefs: PrayerPrefs | null; setPrefs: (p: PrayerPrefs) => void } & Partial<ReturnType<typeof resolvePrefs>>;
}

function useNow(every = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), every);
    return () => clearInterval(t);
  }, [every]);
  return now;
}

const card = "rounded-2xl border border-[#D3E4F8] bg-[#F6FAFF] p-3";

// ---------------------------------------------------------------------------- the page
type View = "home" | "tasbih" | "names" | "duas" | "qibla" | "zakat" | "alarm";

export function PrayerPage() {
  const p = usePrayer();
  const now = useNow();
  const [view, setView] = useState<View>("home");
  const [pickCity, setPickCity] = useState(false);
  const [settings, setSettings] = useState(false);
  usePrayerAlarms(p.prefs, p.city, p.method, p.hanafi, p.lang);
  if (!p.prefs || !p.city || !p.lang || !p.method || p.hanafi === undefined) {
    return <p className="py-20 text-center text-sm text-[#5B6B8C]">…</p>;
  }
  const { setPrefs, city, method, hanafi, lang } = p as Required<typeof p>;
  const prefs = p.prefs;
  const T = (k: string, v?: Record<string, string | number>) => pt(k, lang, v);
  const st = prayerState(now, city, method, hanafi);
  const ram = ramadanInfo(st.date.y, st.date.m, st.date.d);
  const isFriday = st.date.wd === 5;
  const nameOf = (k: PrayerKey) => (k === "dhuhr" && isFriday ? T("jumuah") : T(k));
  // Sehri: today's, or tomorrow's once it has passed; Iftar: today's, or tomorrow's after it
  const sehri = st.today.sehri > now ? st.today.sehri : st.tomorrow.sehri;
  const iftar = st.today.maghrib > now ? st.today.maghrib : st.tomorrow.maghrib;
  const back = () => setView("home");
  // the big countdown: Iftar during the fast, Sehri at night
  const dayFast = st.today.sehri <= now && now < st.today.maghrib;
  const A0 = alarmsOf(prefs);
  const azanOn = prefs.alarm === true && st.next.key !== "sunrise" && A0.prayer[st.next.key as FiveKey]?.on && A0.prayer[st.next.key as FiveKey]?.azan !== false;

  return (
    <div dir={RTL.includes(lang) ? "rtl" : "ltr"} className="mx-auto min-h-full w-full max-w-[560px] bg-[#FBF7FF] pb-10">
      <div className="sticky top-0 z-20 flex h-12 items-center gap-2 bg-gradient-to-r from-[#3A2C5C] to-[#2B2140] px-3 text-white">
        {view !== "home" ? (
          <button type="button" onClick={back} className="px-1 text-xl font-bold">{RTL.includes(lang) ? "→" : "←"}</button>
        ) : (
          <Link href="/feed" className="px-1 text-xl font-bold">{RTL.includes(lang) ? "→" : "←"}</Link>
        )}
        <span className="flex-1 truncate text-[16px] font-extrabold">🕌 {view === "home" ? T("title") : T(view === "names" ? "names" : view)}</span>
        <button type="button" onClick={() => setPickCity(true)} className="max-w-[45%] truncate rounded-full bg-white/15 px-3 py-1 text-[12.5px] font-bold">📍 {city.name} ▾</button>
        <button type="button" onClick={() => setSettings(true)} className="px-1 text-lg" aria-label={T("settings")}>⚙</button>
      </div>

      <div className="p-2.5">
        {view === "home" && (
          <>
            <p className="pt-0.5 text-center text-[12px] text-[#7A6C94]">{dateLine(now, city.tz, lang)} · {hijriLine(st.date.y, st.date.m, st.date.d, lang)}</p>
            <div className="relative">
            <RingClock now={now} st={st} tz={city.tz} />
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-[12px] text-[#7A6C94]">{T("next")}</span>
              <b className="text-[30px] font-black leading-tight text-[#2B2140]">{nameOf(st.next.key)}</b>
              <b className="text-[22px] font-black text-[#FF4F8B]" dir="ltr">−{countdown(st.next.at - now, lang)}</b>
              <span className="text-[12px] text-[#7A6C94]">{clock(st.next.at, city.tz, lang)}{azanOn ? ` · 🔊 ${T("azan")}` : ""}</span>
            </div>
            </div>
            <div className={`mb-2.5 rounded-[18px] px-3.5 py-3 text-center text-white ${dayFast ? "bg-gradient-to-br from-[#FF8A65] to-[#FF5E8A]" : "bg-gradient-to-br from-[#3A2C5C] to-[#2B2140]"}`}>
              <div className="text-[13px] font-bold opacity-90">{dayFast ? `🌇 ${T("iftarIn")}` : `🌙 ${T("sehriIn")}`}</div>
              <div className="text-[36px] font-black leading-tight" dir="ltr">{countdown((dayFast ? iftar : sehri) - now, lang)}</div>
              <div className="my-1.5 h-px bg-white/30" />
              <div className="flex justify-around text-[13px] font-extrabold">
                <span>🌙 {T("sehri")}: {clock(sehri, city.tz, lang)}</span>
                <span>🌇 {T("iftar")}: {clock(iftar, city.tz, lang)}</span>
              </div>
            </div>
            <div className="mb-1 grid grid-cols-3 gap-[7px]">
              {PRAYER_KEYS.map((k) => {
                const nx = st.next.key === k;
                const [bg, fg] = CHIP[k];
                return (
                  <div key={k} className="rounded-[14px] px-1 py-[9px] text-center" style={nx ? { background: "linear-gradient(135deg,#7C4DFF,#FF6FA8)", color: "#fff", boxShadow: "0 6px 14px rgba(124,77,255,.3)" } : { background: bg, color: fg }}>
                    <div className="truncate text-[12px] font-bold">{ICONS[k]} {nameOf(k)}</div>
                    <div className="text-[15px] font-black">{clock(st.today[k], city.tz, lang)}</div>
                  </div>
                );
              })}
            </div>
            <p className="my-1 text-center text-[11px] text-[#7A6C94]">🌆 {T("sunset")} {clock(st.today.sunset, city.tz, lang)} · ⚙ {PRAYER_METHODS[method]?.name} · {T("asrMethod")}: {hanafi ? T("hanafi") : T("standard").split(" (")[0]}</p>
            <div className="my-1.5 rounded-2xl bg-gradient-to-r from-[#F1EAFE] to-[#FDE8F0] p-3 text-center text-[13px] font-extrabold text-[#5E35B1]">
              🌙 {ram.inDays === 0 ? T("ramadanDay", { n: ram.day }) : T("ramadanIn", { n: ram.inDays })} <span className="font-normal opacity-70">({T("approx")})</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {([["tasbih", "📿", "#F1EAFE"], ["names", "✨", "#FFF8E1"], ["duas", "🤲", "#FFF1E6"], ["qibla", "🧭", "#E7F6F4"], ["zakat", "💰", "#E8F5E9"], ["alarm", "⏰", "#FDE8F0"]] as [View, string, string][]).map(([v, ic, bg]) => (
                <button key={v} type="button" onClick={() => setView(v)} style={{ background: bg }} className="rounded-2xl px-1 py-3 text-center text-[12px] font-bold text-[#2B2140] active:scale-[.97]">
                  <span className="mb-1 block text-[24px]">{ic}</span>
                  {T(v)}
                </button>
              ))}
            </div>
          </>
        )}
        {view === "tasbih" && <Tasbih lang={lang} />}
        {view === "names" && <Names lang={lang} />}
        {view === "duas" && <Duas lang={lang} />}
        {view === "qibla" && <Qibla lang={lang} lat={city.lat} lng={city.lng} />}
        {view === "zakat" && <Zakat lang={lang} />}
        {view === "alarm" && <AlarmSettings lang={lang} prefs={prefs} setPrefs={setPrefs} city={city} method={method} hanafi={hanafi} />}
      </div>

      {pickCity && <CityPicker lang={lang} prefs={prefs} setPrefs={setPrefs} onClose={() => setPickCity(false)} />}
      {settings && <SettingsSheet lang={lang} prefs={prefs} setPrefs={setPrefs} method={method} hanafi={hanafi} onClose={() => setSettings(false)} />}
    </div>
  );
}

// ---- design C: the day as a 24-hour ring ----------------------------------------------
const CHIP: Record<PrayerKey, [string, string]> = {
  fajr: ["#E8EAF6", "#3949AB"], sunrise: ["#E0F2F1", "#00796B"], dhuhr: ["#FFF3E0", "#E65100"],
  asr: ["#FCE4EC", "#C2185B"], maghrib: ["#FBE9E7", "#D84315"], isha: ["#EDE7F6", "#5E35B1"],
};
/** hours since local midnight (0..24) in tz */
function hourOf(ms: number, tz: string) {
  const p = new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric", minute: "numeric", second: "numeric", hourCycle: "h23" }).formatToParts(new Date(ms));
  const g = (t: string) => Number(p.find((x) => x.type === t)?.value || 0);
  return (g("hour") % 24) + g("minute") / 60 + g("second") / 3600;
}
function RingClock({ now, st, tz }: { now: number; st: ReturnType<typeof prayerState>; tz: string }) {
  // midnight on top; the daylight part gold; a dot at each prayer; the line grows with the clock
  const R = 104, C = 2 * Math.PI * R;
  const deg = (h: number) => h * 15;
  const rise = hourOf(st.today.sunrise, tz), set = hourOf(st.today.sunset, tz), cur = hourOf(now, tz);
  const pt2 = (h: number) => { const a = ((deg(h) - 90) * Math.PI) / 180; return [R * Math.cos(a), R * Math.sin(a)]; };
  return (
    <svg viewBox="-130 -130 260 260" className="mx-auto my-1 block h-[236px] w-[236px]">
      <defs><linearGradient id="pgC" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#7C4DFF" /><stop offset="1" stopColor="#FF6FA8" /></linearGradient></defs>
      <circle r={R} fill="none" stroke="#ECE4FA" strokeWidth={14} />
      <circle r={R} fill="none" stroke="#FFE6A8" strokeWidth={14} strokeDasharray={`${(C * (set - rise)) / 24} ${C}`} transform={`rotate(${deg(rise) - 90})`} />
      <circle r={R} fill="none" stroke="url(#pgC)" strokeWidth={5} strokeLinecap="round" strokeDasharray={`${(C * cur) / 24} ${C}`} transform="rotate(-90)" />
      {(["fajr", "dhuhr", "asr", "maghrib", "isha"] as PrayerKey[]).map((k) => {
        const [x, y] = pt2(hourOf(st.today[k], tz));
        return st.next.key === k ? (
          <g key={k}><circle cx={x} cy={y} r={15} fill="#FF4F8B" opacity={0.25} /><circle cx={x} cy={y} r={9} fill="#FF4F8B" /></g>
        ) : (
          <circle key={k} cx={x} cy={y} r={7} fill="#fff" stroke={CHIP[k][1]} strokeWidth={3.5} />
        );
      })}
    </svg>
  );
}

// ---------------------------------------------------------------------------- city & settings
function Sheet({ title, onClose, children, lang }: { title: string; onClose: () => void; children: React.ReactNode; lang: PrayerLang }) {
  return (
    <div className="fixed inset-0 z-[300] flex items-end justify-center bg-black/40 sm:items-center" onClick={onClose}>
      <div dir={RTL.includes(lang) ? "rtl" : "ltr"} className="max-h-[85vh] w-full max-w-[480px] overflow-y-auto rounded-t-3xl bg-white p-4 sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-2 flex items-center">
          <b className="flex-1 text-[17px] text-[#0E1B3D]">{title}</b>
          <button type="button" onClick={onClose} className="px-2 text-lg text-[#6B7A90]">✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

function CityPicker({ lang, prefs, setPrefs, onClose }: { lang: PrayerLang; prefs: PrayerPrefs; setPrefs: (p: PrayerPrefs) => void; onClose: () => void }) {
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState("");
  const T = (k: string) => pt(k, lang);
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    const all: { iso: string; i: number; name: string; country: string }[] = [];
    for (const [iso, cs] of Object.entries(PRAYER_CITIES)) cs.forEach((c, i) => all.push({ iso, i, name: c.name, country: PRAYER_COUNTRY_NAME[iso] || iso }));
    // nothing typed: my country's cities, then every country's capital
    if (!t) return all.filter((x) => x.iso === prefs.iso).concat(all.filter((x) => x.iso !== prefs.iso && x.i === 0).sort((a, b) => a.country.localeCompare(b.country)));
    return all.filter((x) => x.name.toLowerCase().includes(t) || x.country.toLowerCase().includes(t)).slice(0, 60);
  }, [q, prefs.iso]);
  const pick = (iso: string, i: number) => {
    // a new country: its usual method (unless I chose one myself) and the same language
    setPrefs({ ...prefs, iso, city: i, gps: undefined, method: iso === prefs.iso ? prefs.method : undefined, hanafi: iso === prefs.iso ? prefs.hanafi : undefined });
    onClose();
  };
  const here = () => {
    if (!navigator.geolocation) return setBusy(T("noLocation"));
    setBusy(T("finding"));
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
        setPrefs({ ...prefs, city: -1, gps: { lat: pos.coords.latitude, lng: pos.coords.longitude, tz, name: T("myLocation") } });
        onClose();
      },
      () => setBusy(T("noLocation")),
      { timeout: 15000, maximumAge: 600000 }
    );
  };
  return (
    <Sheet title={`📍 ${T("city")}`} onClose={onClose} lang={lang}>
      <button type="button" onClick={here} className="mb-2 w-full rounded-2xl bg-gradient-to-r from-[#EEF4FF] to-[#F3E8FF] px-3 py-3 text-start text-[14px] font-extrabold text-[#4F46E5]">
        🎯 {busy || T("useLocation")}
      </button>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`🔍 ${T("search")}`} className="mb-2 w-full rounded-2xl bg-[#F4F6FD] px-3 py-2.5 text-[14px] text-[#0E1B3D] outline-none" />
      {list.map((x) => (
        <button key={`${x.iso}_${x.i}`} type="button" onClick={() => pick(x.iso, x.i)} className={`flex w-full items-center gap-2 rounded-xl px-2 py-2.5 text-start ${x.iso === prefs.iso && x.i === prefs.city ? "bg-[#E3F0FF]" : ""}`}>
          <span className="text-[14px] font-bold text-[#0E1B3D]">{x.name}</span>
          <span className="text-[12px] text-[#6B7A90]">· {x.country}</span>
        </button>
      ))}
    </Sheet>
  );
}

function SettingsSheet({ lang, prefs, setPrefs, method, hanafi, onClose }: { lang: PrayerLang; prefs: PrayerPrefs; setPrefs: (p: PrayerPrefs) => void; method: string; hanafi: boolean; onClose: () => void }) {
  const T = (k: string) => pt(k, lang);
  const chip = (on: boolean) => `rounded-full border px-3 py-1.5 text-[12.5px] font-bold ${on ? "border-[#0B1A3A] bg-[#0B1A3A] text-white" : "border-[#D3E4F8] bg-white text-[#0E1B3D]"}`;
  return (
    <Sheet title={`⚙ ${T("settings")}`} onClose={onClose} lang={lang}>
      <p className="mb-1.5 mt-1 text-[12px] font-extrabold text-[#6B7A90]">{T("language")}</p>
      <div className="mb-3 flex flex-wrap gap-1.5">
        {PRAYER_LANGS.map((l, i) => (
          <button key={l} type="button" className={chip(l === lang)} onClick={() => setPrefs({ ...prefs, lang: l })}>{PRAYER_LANG_NAMES[i]}</button>
        ))}
      </div>
      <p className="mb-1.5 text-[12px] font-extrabold text-[#6B7A90]">{T("method")}</p>
      <select value={method} onChange={(e) => setPrefs({ ...prefs, method: e.target.value })} className="mb-3 w-full rounded-xl border border-[#D3E4F8] bg-white px-3 py-2.5 text-[14px] text-[#0E1B3D]">
        {Object.entries(PRAYER_METHODS).map(([k, m]) => (
          <option key={k} value={k}>{m.name}</option>
        ))}
      </select>
      <p className="mb-1.5 text-[12px] font-extrabold text-[#6B7A90]">{T("asrMethod")}</p>
      <div className="mb-3 flex flex-wrap gap-1.5">
        <button type="button" className={chip(!hanafi)} onClick={() => setPrefs({ ...prefs, hanafi: false })}>{T("standard")}</button>
        <button type="button" className={chip(hanafi)} onClick={() => setPrefs({ ...prefs, hanafi: true })}>{T("hanafi")}</button>
      </div>
      <label className="flex items-center gap-2 py-2 text-[14px] font-bold text-[#0E1B3D]">
        <input type="checkbox" checked={prefs.feed !== false} onChange={(e) => setPrefs({ ...prefs, feed: e.target.checked })} className="h-5 w-5" />
        {T("showOnFeed")}
      </label>
      <p className="mt-2 text-[11px] text-[#6B7A90]">{T("reviewNote")}</p>
    </Sheet>
  );
}

// ---------------------------------------------------------------------------- 📿 Tasbih
function Tasbih({ lang }: { lang: PrayerLang }) {
  const T = (k: string) => pt(k, lang);
  const meanIdx = lang === "ar" ? -1 : PRAYER_LANGS.indexOf(lang) > 5 ? PRAYER_LANGS.indexOf(lang) - 1 : PRAYER_LANGS.indexOf(lang);
  const read = () => {
    try {
      return JSON.parse(localStorage.getItem("miglife_tasbih") || "{}") as { z?: number; n?: number; day?: string; today?: number; total?: number; vib?: boolean };
    } catch {
      return {};
    }
  };
  const [s, setS] = useState(() => ({ z: 0, n: 0, day: "", today: 0, total: 0, vib: true, ...read() }));
  const save = (v: typeof s) => {
    setS(v);
    try { localStorage.setItem("miglife_tasbih", JSON.stringify(v)); } catch { /* */ }
  };
  const z = PRAYER_ZIKRS[s.z] || PRAYER_ZIKRS[0];
  const dayKey = new Date().toDateString();
  const tap = () => {
    const today = s.day === dayKey ? s.today + 1 : 1;
    const n = s.n + 1;
    if (s.vib && typeof navigator.vibrate === "function") navigator.vibrate(n % z.target === 0 ? [60, 60, 120] : 25);
    save({ ...s, n, today, day: dayKey, total: s.total + 1 });
  };
  return (
    <div>
      <div className="mb-2 flex gap-1.5 overflow-x-auto pb-1">
        {PRAYER_ZIKRS.map((x, i) => (
          <button key={x.tr} type="button" onClick={() => save({ ...s, z: i, n: 0 })} className={`shrink-0 rounded-full border px-3 py-1.5 text-[12px] font-bold ${i === s.z ? "border-[#0B1A3A] bg-[#0B1A3A] text-white" : "border-[#D3E4F8] bg-white text-[#0E1B3D]"}`}>
            {x.tr}
          </button>
        ))}
      </div>
      <div className={`${card} text-center`}>
        <div className="text-[26px] text-[#0E1B3D]" dir="rtl" lang="ar">{z.ar}</div>
        <div className="text-[12px] text-[#6B7A90]">{z.tr}{meanIdx >= 0 ? ` · ${z.mean[meanIdx]}` : ""}</div>
        <div className="mt-1 text-[60px] font-black leading-none text-[#0A1E63]">{digits(String(s.n % z.target || (s.n ? z.target : 0)), lang)}</div>
        <div className="text-[12px] text-[#6B7A90]">{T("target")} {digits(String(z.target), lang)} · ×{digits(String(Math.floor(s.n / z.target)), lang)}</div>
        <button type="button" onClick={tap} className="my-4 h-40 w-40 rounded-full bg-[radial-gradient(circle_at_35%_30%,#7CC0FF,#2F80ED_60%,#1E5FC0)] text-[22px] font-black text-white shadow-[0_8px_0_#174C99,0_14px_22px_rgba(23,76,153,.35)] active:translate-y-[4px] active:shadow-[0_4px_0_#174C99]">
          {T("tap")}
        </button>
        <div className="flex items-center justify-center gap-3 text-[12.5px] text-[#35507E]">
          <span>{T("today")} {digits(String(s.day === dayKey ? s.today : 0), lang)}</span>
          <span>· {T("total")} {digits(String(s.total), lang)}</span>
          <button type="button" onClick={() => save({ ...s, n: 0 })} className="font-bold text-[#2F80ED]">↺ {T("reset")}</button>
          <label className="flex items-center gap-1"><input type="checkbox" checked={s.vib} onChange={(e) => save({ ...s, vib: e.target.checked })} /> {T("vibrate")}</label>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------- ✨ 99 Names
const meanCol = (lang: PrayerLang) => ({ en: 2, bn: 3, hi: 4, ne: 5, ur: 6, ar: -1, es: 7, fr: 8, id: 9 })[lang];
function Names({ lang }: { lang: PrayerLang }) {
  const [q, setQ] = useState("");
  const col = meanCol(lang);
  const t = q.trim().toLowerCase();
  return (
    <div>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`🔍 ${pt("search", lang).split(" ")[0]}`} className="mb-2 w-full rounded-2xl bg-white px-3 py-2.5 text-[14px] text-[#0E1B3D] outline-none" />
      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
        {PRAYER_NAMES_99.map((r, i) => ({ r, i })).filter(({ r }) => !t || r.some((x) => x.toLowerCase().includes(t))).map(({ r, i }) => (
          <div key={i} className={`${card} flex items-center gap-2.5 py-2.5`}>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#E3F0FF] text-[12px] font-black text-[#1565E8]">{digits(String(i + 1), lang)}</span>
            <div className="min-w-0 flex-1">
              <div className="text-[14px] font-extrabold text-[#0E1B3D]">{r[1]}</div>
              {col >= 0 && <div className="text-[12.5px] text-[#35507E]">{r[col]}</div>}
            </div>
            <span className="text-[22px] text-[#0A1E63]" dir="rtl" lang="ar">{r[0]}</span>
          </div>
        ))}
      </div>
      <p className="mt-3 text-center text-[11px] text-[#6B7A90]">{pt("reviewNote", lang)}</p>
    </div>
  );
}

// ---------------------------------------------------------------------------- 🤲 Duas
function Duas({ lang }: { lang: PrayerLang }) {
  const [open, setOpen] = useState<string>(PRAYER_DUAS[0].id);
  const li = PRAYER_LANGS.indexOf(lang);
  const mi = lang === "ar" ? -1 : li > 5 ? li - 1 : li;
  return (
    <div className="space-y-1.5">
      {PRAYER_DUAS.map((d) => (
        <div key={d.id} className={card}>
          <button type="button" onClick={() => setOpen(open === d.id ? "" : d.id)} className="flex w-full items-center text-start">
            <b className="flex-1 text-[14.5px] text-[#0E1B3D]">🤲 {d.title[li]}</b>
            <span className="text-[#6B7A90]">{open === d.id ? "▲" : "▼"}</span>
          </button>
          {open === d.id && (
            <div className="mt-2">
              <p className="text-[22px] leading-[2] text-[#0A1E63]" dir="rtl" lang="ar">{d.ar}</p>
              <p className="mt-1 text-[13px] italic text-[#35507E]" dir="ltr">{d.tr}</p>
              {mi >= 0 && <p className="mt-1.5 text-[14px] text-[#0E1B3D]">{d.mean[mi]}</p>}
            </div>
          )}
        </div>
      ))}
      <p className="pt-2 text-center text-[11px] text-[#6B7A90]">{pt("reviewNote", lang)}</p>
    </div>
  );
}

// ---------------------------------------------------------------------------- 🧭 Qibla
function Qibla({ lang, lat, lng }: { lang: PrayerLang; lat: number; lng: number }) {
  const T = (k: string, v?: Record<string, string | number>) => pt(k, lang, v);
  const q = qiblaOf(lat, lng);
  const [heading, setHeading] = useState<number | null>(null);
  const [asked, setAsked] = useState(false);
  const start = async () => {
    setAsked(true);
    const D = (window as unknown as { DeviceOrientationEvent?: { requestPermission?: () => Promise<string> } }).DeviceOrientationEvent;
    if (D && typeof D.requestPermission === "function") {
      try { if ((await D.requestPermission()) !== "granted") return; } catch { return; }
    }
    const on = (e: DeviceOrientationEvent & { webkitCompassHeading?: number }) => {
      if (typeof e.webkitCompassHeading === "number") setHeading(e.webkitCompassHeading);
      else if (e.absolute && e.alpha !== null) setHeading((360 - e.alpha) % 360);
    };
    window.addEventListener("deviceorientationabsolute", on as EventListener);
    window.addEventListener("deviceorientation", on as EventListener);
  };
  const turn = heading === null ? q : q - heading; // arrow angle on screen
  const facing = heading !== null && Math.abs(((turn % 360) + 540) % 360 - 180) < 6;
  return (
    <div className={`${card} text-center`}>
      <div className="text-[12px] font-extrabold text-[#6B7A90]">🧭 {T("qibla")}</div>
      <div className="text-[22px] font-black text-[#0E1B3D]">{T("qiblaDeg", { d: Math.round(q) })}</div>
      <div className="relative mx-auto my-4 h-56 w-56 rounded-full border-4 border-[#D3E4F8] bg-white" style={{ transform: heading === null ? undefined : `rotate(${-heading}deg)`, transition: "transform .2s" }}>
        <span className="absolute left-0 right-0 top-1 text-[12px] font-black text-[#E5202E]">N</span>
        <span className="absolute bottom-1 left-0 right-0 text-[11px] font-bold text-[#6B7A90]">S</span>
        <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[11px] font-bold text-[#6B7A90]">W</span>
        <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[11px] font-bold text-[#6B7A90]">E</span>
        <div className="absolute inset-0" style={{ transform: `rotate(${q}deg)` }}>
          <div className={`absolute left-1/2 top-4 h-[88px] w-2 -translate-x-1/2 rounded-full ${facing ? "bg-[#14A044]" : "bg-gradient-to-b from-[#14A044] to-[#76DDA0]"}`} />
          <span className="absolute left-1/2 top-0 -translate-x-1/2 text-[22px]">🕋</span>
        </div>
        <div className="absolute left-1/2 top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#0B1A3A]" />
      </div>
      {heading === null ? (
        <>
          <button type="button" onClick={start} className="rounded-full bg-[#2F80ED] px-5 py-2 text-[14px] font-bold text-white">🧭 {T("qibla")}</button>
          {asked && <p className="mt-2 text-[12px] text-[#6B7A90]">{T("noCompass")}</p>}
        </>
      ) : (
        <p className={`text-[14px] font-extrabold ${facing ? "text-[#14A044]" : "text-[#0E1B3D]"}`}>{facing ? T("qiblaFacing") : T("qiblaTurn")}</p>
      )}
      <p className="mt-2 text-[11.5px] text-[#6B7A90]">{T("calibrate")}</p>
    </div>
  );
}

// ---------------------------------------------------------------------------- 💰 Zakat
function Zakat({ lang }: { lang: PrayerLang }) {
  const T = (k: string) => pt(k, lang);
  const [v, setV] = useState<Record<string, string>>(() => {
    try { return JSON.parse(localStorage.getItem("miglife_zakat") || "{}"); } catch { return {}; }
  });
  const set = (k: string, x: string) => {
    const n = { ...v, [k]: x.replace(/[^0-9.]/g, "") };
    setV(n);
    try { localStorage.setItem("miglife_zakat", JSON.stringify(n)); } catch { /* */ }
  };
  const num = (k: string) => Number(v[k] || 0) || 0;
  const wealth = Math.max(0, num("cash") + num("gold") + num("business") + num("owed") - num("debts"));
  const nisab = num("nisab");
  const due = nisab > 0 && wealth >= nisab ? wealth * 0.025 : 0;
  const fmt = (n: number) => digits(n.toLocaleString("en-US", { maximumFractionDigits: 2 }), lang);
  const field = (k: string, label: string) => (
    <label key={k} className="mb-2 block">
      <span className="mb-1 block text-[12.5px] font-bold text-[#35507E]">{label}</span>
      <input inputMode="decimal" value={v[k] || ""} onChange={(e) => set(k, e.target.value)} className="w-full rounded-xl border border-[#D3E4F8] bg-white px-3 py-2.5 text-[15px] text-[#0E1B3D] outline-none focus:border-[#2F80ED]" />
    </label>
  );
  return (
    <div className={card}>
      {field("cash", T("zCash"))}
      {field("gold", T("zGold"))}
      {field("business", T("zBusiness"))}
      {field("owed", T("zOwed"))}
      {field("debts", T("zDebts"))}
      {field("nisab", T("zNisab"))}
      <p className="-mt-1 mb-3 text-[11px] text-[#6B7A90]">{T("zNisabHelp")}</p>
      <div className="rounded-xl bg-[#EEF5FD] p-3">
        <div className="flex justify-between text-[13px] text-[#35507E]"><span>{T("zWealth")}</span><b>{fmt(wealth)}</b></div>
        <div className="mt-1 flex justify-between text-[16px] font-black text-[#0E1B3D]"><span>{T("zDue")}</span><span className="text-[#14A044]">{fmt(due)}</span></div>
        {nisab > 0 && wealth < nisab && <p className="mt-1 text-[12px] font-bold text-[#E5202E]">{T("zBelow")}</p>}
      </div>
      <p className="mt-2 text-[11px] text-[#6B7A90]">{T("zNote")}</p>
    </div>
  );
}

// ✨ ready-made custom alarms (same list as the app's PrayerPresets): days 0 = Sunday … 6 = Saturday
const PRESETS: { key: string; icon: string; h: number; m: number; days: number[] }[] = [
  { key: "p_quran", icon: "📖", h: 21, m: 0, days: [] },
  { key: "p_tahajjud", icon: "🌙", h: 3, m: 30, days: [] },
  { key: "p_ishraq", icon: "☀️", h: 6, m: 45, days: [] },
  { key: "p_morning", icon: "🤲", h: 5, m: 30, days: [] },
  { key: "p_evening", icon: "🌆", h: 16, m: 30, days: [] },
  { key: "p_jumuah", icon: "🕌", h: 11, m: 30, days: [5] },
  { key: "p_nafl", icon: "🍽", h: 4, m: 0, days: [1, 4] },
  { key: "p_mulk", icon: "📿", h: 22, m: 30, days: [] },
  { key: "p_kahf", icon: "🕋", h: 9, m: 0, days: [5] },
];

// ---------------------------------------------------------------------------- ⏰ alarm (while the page is open)
function AlarmSettings({ lang, prefs, setPrefs, city, method, hanafi }: { lang: PrayerLang; prefs: PrayerPrefs; setPrefs: (p: PrayerPrefs) => void; city: PrayerCityT; method: string; hanafi: boolean }) {
  const T = (k: string, v?: Record<string, string | number>) => pt(k, lang, v);
  const A = alarmsOf(prefs);
  const save = (next: AlarmSet, extra: Partial<PrayerPrefs> = {}) => setPrefs({ ...prefs, ...extra, alarms: next });
  const [edit, setEdit] = useState<CustomAlarm | null>(null);
  const now = Date.now();
  const st = prayerState(now, city, method, hanafi);
  const nextOf = (k: FiveKey | "sehri" | "maghrib") => {
    const t = st.today[k] > now ? st.today[k] : st.tomorrow[k];
    return clock(t, city.tz, lang);
  };
  const askNotify = async () => {
    if (typeof Notification !== "undefined" && Notification.permission === "default") await Notification.requestPermission().catch(() => "denied");
  };
  const tg = (on: boolean, flip: () => void) => (
    <button type="button" onClick={flip} aria-pressed={on} className={`relative h-6 w-11 shrink-0 rounded-full transition ${on ? "bg-[#2F80ED]" : "bg-[#CBD5E1]"}`}>
      <span className={`absolute top-[3px] h-[18px] w-[18px] rounded-full bg-white transition-all ${on ? "right-[3px]" : "left-[3px]"}`} />
    </button>
  );
  const beforeLabel = (n: number) => (n === 0 ? T("atTime") : T("minBefore", { n }));
  const cycle = (n: number, list: number[]) => list[(list.indexOf(n) + 1) % list.length] ?? list[0];
  const row = "flex items-center gap-2.5 rounded-2xl border border-[#D3E4F8] bg-[#F6FAFF] px-3 py-2.5 mb-1.5";
  const ic = "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E3F0FF] text-[18px]";
  const sec = "mb-1.5 mt-3 px-1 text-[12.5px] font-black text-[#0A1E63]";
  const wdName = (d: number) => digits(new Intl.DateTimeFormat(lang === "ur" ? "ur-PK" : lang, { weekday: "short", timeZone: "UTC" }).format(new Date(Date.UTC(2026, 10, 1 + d))), lang);
  return (
    <div>
      <div className="mb-2 flex items-center gap-3 rounded-2xl bg-gradient-to-br from-[#2B5FD9] to-[#0B1F3A] p-3.5 text-white">
        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15 text-[22px]">⏰</span>
        <div className="min-w-0 flex-1">
          <b className="block text-[16px]">{T("master")}</b>
          <small className="text-[11.5px] text-[#B9C8EA]">{prefs.alarm ? T("masterOn") : T("masterOff")}</small>
        </div>
        {tg(prefs.alarm === true, async () => {
          if (!prefs.alarm) await askNotify();
          // 🔔 master on with every prayer off would ring nothing: turn the five on with it
          const allOff = FIVE.every((k) => !A.prayer[k].on);
          const next = !prefs.alarm && allOff ? { ...A, prayer: Object.fromEntries(FIVE.map((k) => [k, { ...A.prayer[k], on: true }])) as AlarmSet["prayer"] } : A;
          setPrefs({ ...prefs, alarm: !prefs.alarm, alarms: next });
        })}
      </div>
      <p className="mb-1 rounded-xl border border-[#D3E4F8] bg-[#EEF5FD] px-2.5 py-2 text-[11.5px] text-[#35507E]">ⓘ {T("autoNote")} · 📍 {city.name}</p>
      <p className="mb-1 px-1 text-[11px] text-[#6B7A90]">{T("alarmWeb")}</p>
      <div className={prefs.alarm ? "" : "pointer-events-none opacity-50"}>
        <p className={sec}>🕌 {T("prayerAlarms")}</p>
        {FIVE.map((k) => (
          <div key={k} className={row}>
            <span className={ic}>{ICONS[k]}</span>
            <div className="min-w-0 flex-1"><b className="block text-[14px] text-[#0E1B3D]">{T(k)}</b><small className="text-[11px] text-[#6B7A90]">{T("nextAt", { t: nextOf(k) })}</small></div>
            <button type="button" aria-label={T("azanSound")} onClick={() => save({ ...A, prayer: { ...A.prayer, [k]: { ...A.prayer[k], azan: A.prayer[k].azan === false } } })} className={`rounded-full px-1.5 py-1 text-[16px] ${A.prayer[k].azan !== false ? "bg-[#F1EAFE]" : "bg-[#F1F1F4]"}`}>{A.prayer[k].azan !== false ? "🔊" : "🔇"}</button>
            <button type="button" onClick={() => save({ ...A, prayer: { ...A.prayer, [k]: { ...A.prayer[k], before: cycle(A.prayer[k].before, [0, 5, 10, 15]) } } })} className="mr-1 text-[11.5px] font-extrabold text-[#2F80ED]">{beforeLabel(A.prayer[k].before)}</button>
            {tg(A.prayer[k].on, () => save({ ...A, prayer: { ...A.prayer, [k]: { ...A.prayer[k], on: !A.prayer[k].on } } }))}
          </div>
        ))}
        <AzanNote lang={lang} />
        <p className={sec}>🌙 {T("fastAlarms")}</p>
        <div className={row}>
          <span className={ic}>🍽</span>
          <div className="min-w-0 flex-1"><b className="block text-[14px] text-[#0E1B3D]">{T("sehri")}</b><small className="text-[11px] text-[#6B7A90]">{T("nextAt", { t: nextOf("sehri") })}</small></div>
          <button type="button" onClick={() => save({ ...A, sehri: { ...A.sehri, before: cycle(A.sehri.before, [0, 15, 30, 45, 60]) } })} className="mr-1 text-[11.5px] font-extrabold text-[#2F80ED]">{beforeLabel(A.sehri.before)}</button>
          {tg(A.sehri.on, () => save({ ...A, sehri: { ...A.sehri, on: !A.sehri.on } }))}
        </div>
        <div className={row}>
          <span className={ic}>🌇</span>
          <div className="min-w-0 flex-1"><b className="block text-[14px] text-[#0E1B3D]">{T("iftar")}</b><small className="text-[11px] text-[#6B7A90]">{T("nextAt", { t: nextOf("maghrib") })}</small></div>
          <button type="button" onClick={() => save({ ...A, iftar: { ...A.iftar, before: cycle(A.iftar.before, [0, 5, 10, 15]) } })} className="mr-1 text-[11.5px] font-extrabold text-[#2F80ED]">{beforeLabel(A.iftar.before)}</button>
          {tg(A.iftar.on, () => save({ ...A, iftar: { ...A.iftar, on: !A.iftar.on } }))}
        </div>
        <p className={sec}>⏰ {T("customAlarms")}</p>
        {A.custom.map((c) => (
          <div key={c.id} className={row}>
            <span className={ic}>⏰</span>
            <button type="button" onClick={() => setEdit(c)} className="min-w-0 flex-1 text-start">
              <b className="block truncate text-[14px] text-[#0E1B3D]">{c.label || T("customAlarms")}</b>
              <small className="text-[11px] text-[#6B7A90]">{c.days.length && c.days.length < 7 ? c.days.map(wdName).join(" · ") : T("everyDay")} · {clock(zonedMs(2026, 1, 1, c.h, c.m, "UTC"), "UTC", lang)}</small>
            </button>
            {tg(c.on, () => save({ ...A, custom: A.custom.map((x) => (x.id === c.id ? { ...x, on: !x.on } : x)) }))}
          </div>
        ))}
        {/* ✨ ready-made ones: tap → the editor opens filled in; one already added shows "✓ Added" */}
        <p className="mb-1.5 mt-1 px-1 text-[12px] font-extrabold text-[#35507E]">{T("presetsTitle")}</p>
        <div className="mb-1 flex flex-wrap gap-[7px]">
          {PRESETS.map((pr) => {
            const have = A.custom.find((c) => c.id === pr.key);
            const name = `${pr.icon} ${T(pr.key)}`;
            const daysText = pr.days.length ? pr.days.map(wdName).join(", ") : T("everyDay");
            return (
              <button key={pr.key} type="button" onClick={() => setEdit(have || { id: pr.key, label: name, h: pr.h, m: pr.m, days: pr.days, on: true })}
                className={`rounded-2xl border-[1.5px] bg-white px-2.5 py-[7px] text-start ${have ? "border-[#EDE9F5] text-[#B4ACC8]" : "border-[#E3D6FB] text-[#4A3A78]"}`}>
                <b className="block text-[12.5px] font-extrabold">{name}</b>
                <small className={`block text-[10.5px] ${have ? "" : "text-[#7A6C94]"}`}>{have ? T("added") : `${daysText} · ${clock(zonedMs(2026, 1, 1, pr.h, pr.m, "UTC"), "UTC", lang)}`}</small>
              </button>
            );
          })}
        </div>
        <button type="button" onClick={() => setEdit({ id: `c${Date.now()}`, label: "", h: 21, m: 0, days: [], on: true })} className="w-full rounded-2xl border-[1.5px] border-dashed border-[#2F80ED] bg-white py-2.5 text-[13px] font-extrabold text-[#2F80ED]">{T("addOwn")}</button>
        <p className={sec}>🔕 {T("silentMode")}</p>
        <p className="rounded-xl border border-[#D3E4F8] bg-[#EEF5FD] px-2.5 py-2 text-[11.5px] text-[#35507E]">{T("silentWeb")}</p>
      </div>
      {edit && (
        <Sheet title={`⏰ ${T("customAlarms")}`} onClose={() => setEdit(null)} lang={lang}>
          <p className="mb-1 text-[12px] font-extrabold text-[#35507E]">{T("label")}</p>
          <input value={edit.label} maxLength={40} onChange={(e) => setEdit({ ...edit, label: e.target.value })} placeholder={T("labelHint")} className="mb-3 w-full rounded-xl border border-[#D3E4F8] px-3 py-2.5 text-[14px] text-[#0E1B3D] outline-none" />
          <p className="mb-1 text-[12px] font-extrabold text-[#35507E]">{T("time")}</p>
          <input type="time" value={`${String(edit.h).padStart(2, "0")}:${String(edit.m).padStart(2, "0")}`} onChange={(e) => { const [h, m] = e.target.value.split(":").map(Number); setEdit({ ...edit, h: h || 0, m: m || 0 }); }} className="mb-3 w-full rounded-xl border border-[#D3E4F8] px-3 py-2.5 text-[16px] font-bold text-[#0E1B3D]" />
          <p className="mb-1 text-[12px] font-extrabold text-[#35507E]">{T("days")}</p>
          <div className="mb-3 flex flex-wrap gap-1.5">
            {[0, 1, 2, 3, 4, 5, 6].map((d) => {
              const on = edit.days.includes(d);
              return <button key={d} type="button" onClick={() => setEdit({ ...edit, days: on ? edit.days.filter((x) => x !== d) : [...edit.days, d].sort() })} className={`rounded-full border px-3 py-1.5 text-[12.5px] font-bold ${on ? "border-[#0B1A3A] bg-[#0B1A3A] text-white" : "border-[#D3E4F8] bg-white text-[#0E1B3D]"}`}>{wdName(d)}</button>;
            })}
          </div>
          <p className="mb-3 text-[11px] text-[#6B7A90]">{edit.days.length ? "" : T("everyDay")}</p>
          <div className="flex items-center gap-3">
            {A.custom.some((c) => c.id === edit.id) && <button type="button" onClick={() => { save({ ...A, custom: A.custom.filter((c) => c.id !== edit.id) }); setEdit(null); }} className="text-[13px] font-bold text-[#E5202E]">{T("delete")}</button>}
            <span className="flex-1" />
            <button type="button" onClick={() => setEdit(null)} className="text-[13px] font-bold text-[#6B7A90]">{T("cancel")}</button>
            <button type="button" onClick={async () => { await askNotify(); const exists = A.custom.some((c) => c.id === edit.id); save({ ...A, custom: exists ? A.custom.map((c) => (c.id === edit.id ? edit : c)) : [...A.custom, edit] }); setEdit(null); }} className="rounded-xl bg-[#2F80ED] px-4 py-2 text-[13px] font-black text-white">{T("save")}</button>
          </div>
        </Sheet>
      )}
    </div>
  );
}

type PrayerCityT = { lat: number; lng: number; tz: string; name: string };
/** 🔊 the azan recording on the web: public/azan.mp3 (and public/azan_fajr.mp3 for Fajr, optional) */
function playAzan(fajr: boolean) {
  const a = new Audio(fajr ? "/azan_fajr.mp3" : "/azan.mp3");
  if (fajr) a.onerror = () => { new Audio("/azan.mp3").play().catch(() => {}); };
  a.play().catch(() => {});
  return a;
}
function AzanNote({ lang }: { lang: PrayerLang }) {
  const [ok, setOk] = useState<boolean | null>(null);
  const [playing, setPlaying] = useState<HTMLAudioElement | null>(null);
  useEffect(() => {
    fetch("/azan.mp3", { method: "HEAD" }).then((r) => setOk(r.ok && (r.headers.get("content-type") || "").startsWith("audio"))).catch(() => setOk(false));
  }, []);
  useEffect(() => () => { playing?.pause(); }, [playing]);
  return (
    <div className="mb-1.5 flex items-center gap-2 rounded-xl border border-[#E3D6FB] bg-[#F6F1FF] px-2.5 py-2 text-[11.5px] text-[#4A3A78]">
      <p className="flex-1">🔊 {pt("azanNote", lang)} {pt("azanWeb", lang)}{ok === false ? <><br />⚠ {pt("azanMissing", lang)}</> : null}</p>
      {ok && (
        <button type="button" className="shrink-0 rounded-[10px] bg-[#7C4DFF] px-3 py-2 text-[12px] font-black text-white" onClick={() => {
          if (playing) { playing.pause(); setPlaying(null); return; }
          const a = playAzan(false);
          a.onended = () => setPlaying(null);
          setPlaying(a);
        }}>{playing ? pt("azanStop", lang) : pt("azanPreview", lang)}</button>
      )}
    </div>
  );
}
function usePrayerAlarms(prefs: PrayerPrefs | null, city?: PrayerCityT, method?: string, hanafi?: boolean, lang?: PrayerLang) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const key = JSON.stringify([prefs?.alarm, prefs?.alarms, prefs?.before, city?.lat, city?.lng, method, hanafi, lang]);
  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    if (!prefs?.alarm || !city || !method || hanafi === undefined || !lang || typeof Notification === "undefined") return;
    let from = Date.now();
    const schedule = () => {
      const evs = alarmEvents(from, prefs, city, method, hanafi, false);
      const nx = evs[0];
      if (!nx) return;
      timer.current = setTimeout(() => {
        // every alarm of this same minute rings together
        const A = alarmsOf(prefs);
        evs.filter((e) => e.at <= nx.at + 30_000).forEach((e) => {
          // 🔊 the exact prayer minute with the azan on: play it (works while the page is open)
          if (e.kind === "prayer" && e.n === 0 && A.prayer[e.key as FiveKey]?.azan !== false) playAzan(e.key === "fajr");
          if (Notification.permission !== "granted") return;
          const title = alarmTitle(e, lang);
          new Notification(title, { body: `📍 ${city.name} · ${clock(e.time, city.tz, lang)}`, icon: "/icon-192.png" });
        });
        from = nx.at + 30_000;
        schedule();
      }, Math.min(Math.max(0, nx.at - Date.now()), 2 ** 31 - 1));
    };
    schedule();
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
}
export function alarmTitle(e: AlarmEvent, lang: PrayerLang) {
  if (e.kind === "sehri") return e.n > 0 ? pt("sehriSoon", lang, { n: e.n }) : pt("sehriNow", lang);
  if (e.kind === "iftar") return e.n > 0 ? pt("iftarSoon", lang, { n: e.n }) : pt("iftarNow", lang);
  if (e.kind === "custom") return `⏰ ${e.label}`;
  const name = pt(e.key, lang);
  return e.n > 0 ? pt("alarmSoon", lang, { p: name, n: e.n }) : pt("alarmTitle", lang, { p: name });
}

// ---------------------------------------------------------------------------- Feed card + System post
export function PrayerFeedCard() {
  const p = usePrayer();
  const now = useNow(30_000);
  if (!p.prefs || p.prefs.feed === false || !p.city || !p.lang || !p.method || p.hanafi === undefined) return null;
  const { city, method, hanafi, lang } = p as Required<typeof p>;
  const st = prayerState(now, city, method, hanafi);
  const ram = ramadanInfo(st.date.y, st.date.m, st.date.d);
  const iftar = st.today.maghrib > now ? st.today.maghrib : st.tomorrow.maghrib;
  const mins = Math.max(0, Math.round((st.next.at - now) / 60_000));
  const left = digits(`${Math.floor(mins / 60)}h ${mins % 60}m`, lang);
  return (
    <div dir={RTL.includes(lang) ? "rtl" : "ltr"} className="mb-2.5 flex items-center gap-2.5 rounded-2xl bg-gradient-to-br from-[#2B5FD9] to-[#0B1F3A] px-3 py-2.5 text-white">
      <span className="text-[30px]">🕌</span>
      <Link href="/prayer" className="min-w-0 flex-1">
        <b className="block text-[15px]">{pt(st.next.key, lang)} · {clock(st.next.at, city.tz, lang)} <span className="text-[12px] font-bold text-[#FFC94A]">({left})</span></b>
        <small className="block truncate text-[11.5px] text-[#B9C8EA]">
          📍 {city.name} · {pt("iftar", lang)} {clock(iftar, city.tz, lang)} · {ram.inDays === 0 ? pt("ramadanDay", lang, { n: ram.day }) : pt("ramadanIn", lang, { n: ram.inDays })}
        </small>
      </Link>
      <Link href="/prayer" className="rounded-xl bg-[#FFC94A] px-2.5 py-1 text-[12px] font-black text-[#14213D]">{pt("open", lang)}</Link>
      <button type="button" onClick={() => p.setPrefs({ ...(p.prefs as PrayerPrefs), feed: false })} className="px-1 text-[13px] text-white/70" aria-label={pt("hide", lang)}>✕</button>
    </div>
  );
}

/** The daily "🕌 Prayer times" System post, worked out for MY city and language. */
export function PrayerSysCard() {
  const p = usePrayer();
  if (!p.prefs || !p.city || !p.lang || !p.method || p.hanafi === undefined) return null;
  const { city, method, hanafi, lang } = p as Required<typeof p>;
  const now = Date.now();
  const st = prayerState(now, city, method, hanafi);
  const ram = ramadanInfo(st.date.y, st.date.m, st.date.d);
  const isFriday = st.date.wd === 5;
  const rows: [string, string, number][] = [
    ["🌙", pt("sehri", lang), st.today.sehri],
    ...PRAYER_KEYS.map((k) => [ICONS[k], k === "dhuhr" && isFriday ? pt("jumuah", lang) : pt(k, lang), st.today[k]] as [string, string, number]),
    ["🌇", pt("iftar", lang), st.today.maghrib],
  ];
  return (
    <Link href="/prayer" dir={RTL.includes(lang) ? "rtl" : "ltr"} className="block rounded-[18px] px-[18px] py-[18px] text-white" style={{ background: "linear-gradient(135deg,#065F46,#0F766E 60%,#CA8A04)" }}>
      <div className="text-[11.5px] font-black uppercase tracking-[.12em] opacity-90">🕌 {pt("title", lang)} · 📍 {city.name}</div>
      <div className="mt-1 text-[19px] font-black leading-tight">{dateLine(now, city.tz, lang)}</div>
      <div className="text-[12px] opacity-85">{hijriLine(st.date.y, st.date.m, st.date.d, lang)}</div>
      <div className="mt-2 grid grid-cols-2 gap-1.5">
        {rows.map(([ic, name, at]) => (
          <div key={name} className="flex items-center rounded-xl bg-white/[.18] px-2.5 py-1.5 text-[13px] font-bold">
            <span className="w-6">{ic}</span>
            <span className="flex-1">{name}</span>
            <span>{clock(at, city.tz, lang)}</span>
          </div>
        ))}
      </div>
      <div className="mt-2 text-[12.5px] font-bold opacity-90">
        🌙 {ram.inDays === 0 ? pt("ramadanDay", lang, { n: ram.day }) : pt("ramadanIn", lang, { n: ram.inDays })} · {pt("open", lang)} →
      </div>
    </Link>
  );
}

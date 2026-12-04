// 🕌 PRAYER TIMES (miglife 2026-12-04) — worked out on the phone / in the browser from the
// city's latitude and longitude (no server, no Firestore). The same maths as the app's Prayer.kt.
import {
  PRAYER_CITIES, PRAYER_COUNTRY_ISO, PRAYER_HIJRI_MONTHS, PRAYER_LANG_OF, PRAYER_LANGS, PRAYER_METHOD_OF, PRAYER_UI,
  type PrayerCity, type PrayerLang,
} from "./prayerData";

// fajr angle · isha angle (or minutes after maghrib) · maghrib angle (null = sunset)
export const PRAYER_METHODS: Record<string, { name: string; fajr: number; isha: number; ishaMin?: number; maghrib?: number }> = {
  mwl: { name: "Muslim World League", fajr: 18, isha: 17 },
  isna: { name: "ISNA (North America)", fajr: 15, isha: 15 },
  egypt: { name: "Egyptian General Authority", fajr: 19.5, isha: 17.5 },
  makkah: { name: "Umm al-Qura, Makkah", fajr: 18.5, isha: 0, ishaMin: 90 },
  karachi: { name: "University of Islamic Sciences, Karachi", fajr: 18, isha: 18 },
  tehran: { name: "Institute of Geophysics, Tehran", fajr: 17.7, isha: 14, maghrib: 4.5 },
  kemenag: { name: "Kemenag (Indonesia)", fajr: 20, isha: 18 },
  jakim: { name: "JAKIM (Malaysia)", fajr: 20, isha: 18 },
  singapore: { name: "MUIS (Singapore)", fajr: 20, isha: 18 },
  diyanet: { name: "Diyanet (Turkey)", fajr: 18, isha: 17 },
  dubai: { name: "Dubai", fajr: 18.2, isha: 18.2 },
  kuwait: { name: "Kuwait", fajr: 18, isha: 17.5 },
  qatar: { name: "Qatar", fajr: 18, isha: 0, ishaMin: 90 },
  france: { name: "UOIF (France)", fajr: 12, isha: 12 },
  moonsighting: { name: "Moonsighting Committee (UK)", fajr: 18, isha: 18 },
};
// a few minutes of care, as the local calendars do; Imsak (sehri ends) before Fajr
const CARE: Record<string, number> = { kemenag: 2, jakim: 2, singapore: 2 };
const IMSAK_MIN: Record<string, number> = { kemenag: 10, jakim: 10, singapore: 10 };

export type PrayerKey = "fajr" | "sunrise" | "dhuhr" | "asr" | "maghrib" | "isha";
export const PRAYER_KEYS: PrayerKey[] = ["fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha"];
export type PrayerDay = Record<PrayerKey | "sunset" | "sehri", number>; // epoch ms

const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;
function jdn(y: number, m: number, d: number) {
  const a = Math.floor((14 - m) / 12), y2 = y + 4800 - a, m2 = m + 12 * a - 3;
  return d + Math.floor((153 * m2 + 2) / 5) + 365 * y2 + Math.floor(y2 / 4) - Math.floor(y2 / 100) + Math.floor(y2 / 400) - 32045;
}

/** The prayer times of a city's local date y-m-d, as epoch ms. */
export function prayerTimes(y: number, m: number, d: number, lat: number, lng: number, method: string, hanafi: boolean): PrayerDay {
  const M = PRAYER_METHODS[method] || PRAYER_METHODS.mwl;
  // near the poles the sun may not rise / set: worked out at 65° instead
  const la0 = Math.max(-65, Math.min(65, lat));
  const D = jdn(y, m, d) - lng / 360 - 2451545.0;
  const g = rad((357.529 + 0.98560028 * D) % 360);
  const q = (280.459 + 0.98564736 * D) % 360;
  const L = rad((q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) % 360);
  const e = rad(23.439 - 0.00000036 * D);
  const RA = ((deg(Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L))) / 15) % 24 + 24) % 24;
  const decl = Math.asin(Math.sin(e) * Math.sin(L));
  let eqt = q / 15 - RA;
  eqt = ((((eqt + 12) % 24) + 24) % 24) - 12;
  const noon = 12 - lng / 15 - eqt;
  const ha = (angle: number, la: number) => {
    const c = (-Math.sin(rad(angle)) - Math.sin(rad(la)) * Math.sin(decl)) / (Math.cos(rad(la)) * Math.cos(decl));
    return c < -1 || c > 1 ? null : deg(Math.acos(c)) / 15;
  };
  let la = lat;
  let rise = ha(0.833, la);
  if (rise === null) { la = la0; rise = ha(0.833, la) ?? 6; }
  const night = 24 - 2 * rise;
  const f0 = ha(M.fajr, la);
  const fajr = f0 !== null && f0 < 12 ? f0 : Math.min(rise + (night * M.fajr) / 60, 12);
  const alt = Math.atan(1 / ((hanafi ? 2 : 1) + Math.tan(Math.abs(rad(la) - decl))));
  const ac = (Math.sin(alt) - Math.sin(rad(la)) * Math.sin(decl)) / (Math.cos(rad(la)) * Math.cos(decl));
  const asr = deg(Math.acos(Math.max(-1, Math.min(1, ac)))) / 15;
  const mg = M.maghrib ? ha(M.maghrib, la) ?? rise : rise;
  let isha: number;
  if (M.ishaMin) isha = rise + M.ishaMin / 60;
  else { const i = ha(M.isha, la); isha = i !== null && i < 12 ? i : rise + (night * M.isha) / 60; }
  const care = (CARE[method] || 0) / 60;
  const base = Date.UTC(y, m - 1, d);
  const at = (h: number) => base + Math.round(h * 3600_000 / 60_000) * 60_000;
  const f = noon - fajr + care;
  return {
    sehri: at(f - (IMSAK_MIN[method] ?? 5) / 60),
    fajr: at(f),
    sunrise: at(noon - rise),
    dhuhr: at(noon + 1 / 60 + care),
    asr: at(noon + asr + care),
    sunset: at(noon + rise),
    maghrib: at(noon + mg + 1 / 60 + care),
    isha: at(noon + isha + care),
  };
}

/** The city's local date (y, m, d, weekday 0=Sun) at an instant. */
export function localDate(ms: number, tz: string) {
  const p = new Intl.DateTimeFormat("en-US", { timeZone: tz, year: "numeric", month: "numeric", day: "numeric", weekday: "short" }).formatToParts(new Date(ms));
  const v = (t: string) => p.find((x) => x.type === t)?.value || "";
  return { y: Number(v("year")), m: Number(v("month")), d: Number(v("day")), wd: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(v("weekday")) };
}

/** Islamic (Hijri) date — the arithmetical calendar, ±1 day of the moon sighting. */
export function hijriOf(y: number, m: number, d: number) {
  let l = jdn(y, m, d) - 1948440 + 10632;
  const n = Math.floor((l - 1) / 10631);
  l = l - 10631 * n + 354;
  const j = Math.floor((10985 - l) / 5316) * Math.floor((50 * l) / 17719) + Math.floor(l / 5670) * Math.floor((43 * l) / 15238);
  l = l - Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) - Math.floor(j / 16) * Math.floor((15238 * j) / 43) + 29;
  const hm = Math.floor((24 * l) / 709);
  return { y: 30 * n + j - 30, m: hm, d: l - Math.floor((709 * hm) / 24) };
}

/** Days until 1 Ramadan (0 while it is Ramadan: then `day` is the day of it). */
export function ramadanInfo(y: number, m: number, d: number): { inDays: number; day: number } {
  const h = hijriOf(y, m, d);
  if (h.m === 9) return { inDays: 0, day: h.d };
  const t0 = Date.UTC(y, m - 1, d);
  for (let i = 1; i < 400; i++) {
    const t = new Date(t0 + i * 86_400_000);
    const x = hijriOf(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
    if (x.m === 9 && x.d === 1) return { inDays: i, day: 0 };
  }
  return { inDays: -1, day: 0 };
}

/** Qibla: degrees from North. */
export function qiblaOf(lat: number, lng: number) {
  const p1 = rad(lat), p2 = rad(21.4225), dl = rad(39.8262 - lng);
  return (deg(Math.atan2(Math.sin(dl), Math.cos(p1) * Math.tan(p2) - Math.sin(p1) * Math.cos(dl))) + 360) % 360;
}

// ---- words & numbers ---------------------------------------------------------
export function pt(key: string, lang: PrayerLang, vars: Record<string, string | number> = {}) {
  const row = PRAYER_UI[key];
  let s = (row && (row[PRAYER_LANGS.indexOf(lang)] || row[0])) || key;
  for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, String(v));
  return digits(s, lang);
}
const DIGITS: Partial<Record<PrayerLang, string>> = { bn: "০১২৩৪৫৬৭৮৯", ne: "०१२३४५६७८९" };
export function digits(s: string, lang: PrayerLang) {
  const set = DIGITS[lang];
  return set ? s.replace(/[0-9]/g, (c) => set[Number(c)]) : s;
}
const H24: PrayerLang[] = ["es", "fr", "id"];
export function clock(ms: number, tz: string, lang: PrayerLang) {
  const p = new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric", minute: "2-digit", hour12: !H24.includes(lang) }).formatToParts(new Date(ms));
  const v = (t: string) => p.find((x) => x.type === t)?.value || "";
  let h = v("hour");
  if (H24.includes(lang)) h = h.padStart(2, "0").replace(/^24/, "00");
  const ap = v("dayPeriod");
  const suffix = lang === "en" ? ` ${ap}` : lang === "ar" ? (ap === "AM" ? " ص" : " م") : "";
  return digits(`${h}:${v("minute")}${suffix}`, lang);
}
export function countdown(ms: number, lang: PrayerLang) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const t = `${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  return digits(t, lang);
}
export function dateLine(ms: number, tz: string, lang: PrayerLang) {
  const loc = lang === "ur" ? "ur-PK" : lang === "ar" ? "ar" : lang;
  let s = "";
  try {
    s = new Intl.DateTimeFormat(`${loc}-u-nu-latn`, { timeZone: tz, weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date(ms));
  } catch {
    s = new Date(ms).toDateString();
  }
  return digits(s, lang);
}
export function hijriLine(y: number, m: number, d: number, lang: PrayerLang) {
  const h = hijriOf(y, m, d);
  const months = PRAYER_HIJRI_MONTHS[lang] || PRAYER_HIJRI_MONTHS.en;
  return digits(`${h.d} ${months[h.m - 1]} ${h.y}`, lang);
}

// ---- the person's choices (browser storage) -----------------------------------
export type PrayerPrefs = {
  iso: string; // the country of the chosen city
  city: number; // index in PRAYER_CITIES[iso], or -1 = my location
  gps?: { lat: number; lng: number; tz: string; name: string };
  method?: string;
  hanafi?: boolean;
  lang?: PrayerLang;
  feed?: boolean;
  alarm?: boolean; // ⏰ the master switch
  before?: number;
  alarms?: Partial<AlarmSet>;
};
const KEY = "miglife_prayer";
export function readPrayerPrefs(): PrayerPrefs | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "null");
    return v && typeof v.iso === "string" ? v : null;
  } catch {
    return null;
  }
}
export function savePrayerPrefs(p: PrayerPrefs) {
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* private window */ }
}
/** The defaults from the profile's country: its capital, its method, its language. */
export function prayerDefaults(country: string, siteLang: string): PrayerPrefs {
  const iso = PRAYER_COUNTRY_ISO[country.trim().toLowerCase()] || "BD";
  const lang: PrayerLang = PRAYER_LANG_OF[iso] || ((PRAYER_LANGS as readonly string[]).includes(siteLang) ? (siteLang as PrayerLang) : "en");
  return { iso, city: 0, lang, feed: true, alarm: false, before: 0 };
}
export function resolvePrefs(p: PrayerPrefs) {
  const list = PRAYER_CITIES[p.iso] || PRAYER_CITIES.BD;
  const city: PrayerCity = p.city === -1 && p.gps ? { name: p.gps.name, lat: p.gps.lat, lng: p.gps.lng, tz: p.gps.tz } : list[Math.max(0, Math.min(list.length - 1, p.city))];
  const [m0, h0] = PRAYER_METHOD_OF[p.iso] || ["mwl", false];
  return { city, method: p.method || m0, hanafi: p.hanafi ?? h0, lang: (p.lang || "en") as PrayerLang };
}

/** Today's (and tomorrow's) times and which prayer is now / next. */
export function prayerState(now: number, city: PrayerCity, method: string, hanafi: boolean) {
  const t = localDate(now, city.tz);
  const today = prayerTimes(t.y, t.m, t.d, city.lat, city.lng, method, hanafi);
  const tm = new Date(Date.UTC(t.y, t.m - 1, t.d) + 86_400_000);
  const tomorrow = prayerTimes(tm.getUTCFullYear(), tm.getUTCMonth() + 1, tm.getUTCDate(), city.lat, city.lng, method, hanafi);
  const order: PrayerKey[] = ["fajr", "dhuhr", "asr", "maghrib", "isha"];
  let next: { key: PrayerKey; at: number } = { key: "fajr", at: tomorrow.fajr };
  for (const k of order) if (today[k] > now) { next = { key: k, at: today[k] }; break; }
  let current: PrayerKey | null = null;
  for (const k of order) if (today[k] <= now) current = k;
  if (current === "fajr" && now >= today.sunrise) current = null; // after sunrise, before Dhuhr: no prayer time
  if (current === null && now < today.fajr) current = "isha"; // after midnight, before Fajr
  return { date: t, today, tomorrow, next, current };
}

// ---- ⏰ alarms (v2, miglife 2026-12-04): master · each prayer · Sehri / Iftar · custom · silent ----
export type FiveKey = "fajr" | "dhuhr" | "asr" | "maghrib" | "isha";
export const FIVE: FiveKey[] = ["fajr", "dhuhr", "asr", "maghrib", "isha"];
export type CustomAlarm = { id: string; label: string; h: number; m: number; days: number[]; on: boolean };
export type AlarmSet = {
  prayer: Record<FiveKey, { on: boolean; before: number; azan?: boolean }>;
  sehri: { on: boolean; before: number };
  iftar: { on: boolean; before: number };
  custom: CustomAlarm[];
  silent: Record<FiveKey, { on: boolean; after: number; dur: number; clock?: boolean; start?: number; end?: number }>; // the app only (clock: every day from start to end, minutes since midnight)
};
export function alarmsOf(p: PrayerPrefs): AlarmSet {
  const a = (p as PrayerPrefs & { alarms?: Partial<AlarmSet> }).alarms || {};
  const b = p.before || 0;
  const SIL: Record<FiveKey, [number, number]> = { fajr: [20, 15], dhuhr: [15, 20], asr: [15, 15], maghrib: [5, 15], isha: [20, 15] };
  return {
    prayer: Object.fromEntries(FIVE.map((k) => [k, { on: a.prayer?.[k]?.on ?? true, before: a.prayer?.[k]?.before ?? b, azan: a.prayer?.[k]?.azan ?? true }])) as AlarmSet["prayer"],
    sehri: { on: a.sehri?.on ?? false, before: a.sehri?.before ?? 30 },
    iftar: { on: a.iftar?.on ?? false, before: a.iftar?.before ?? 0 },
    custom: Array.isArray(a.custom) ? a.custom : [],
    silent: Object.fromEntries(FIVE.map((k) => [k, { on: a.silent?.[k]?.on ?? false, after: a.silent?.[k]?.after ?? SIL[k][0], dur: a.silent?.[k]?.dur ?? SIL[k][1] }])) as AlarmSet["silent"],
  };
}
/** epoch ms of a wall-clock time in a time zone */
export function zonedMs(y: number, m: number, d: number, h: number, mi: number, tz: string) {
  const guess = Date.UTC(y, m - 1, d, h, mi);
  const p = new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" }).formatToParts(new Date(guess));
  const v = (t: string) => Number(p.find((x) => x.type === t)?.value || 0);
  const asIf = Date.UTC(v("year"), v("month") - 1, v("day"), v("hour") % 24, v("minute"));
  return guess - (asIf - guess);
}
export type AlarmEvent = { at: number; kind: "prayer" | "sehri" | "iftar" | "custom" | "silentOn" | "silentOff"; key: string; label: string; n: number; time: number };
/** Every alarm moment from [from] on, for the next [days] days, soonest first. */
export function alarmEvents(from: number, p: PrayerPrefs, city: PrayerCity, method: string, hanafi: boolean, withSilent: boolean, days = 2): AlarmEvent[] {
  if (!p.alarm) return [];
  const A = alarmsOf(p);
  const out: AlarmEvent[] = [];
  const t0 = localDate(from, city.tz);
  for (let i = 0; i < Math.max(days, 8); i++) {
    const dt = new Date(Date.UTC(t0.y, t0.m - 1, t0.d) + i * 86_400_000);
    const y = dt.getUTCFullYear(), m = dt.getUTCMonth() + 1, d = dt.getUTCDate(), wd = dt.getUTCDay();
    if (i < days) {
      const t = prayerTimes(y, m, d, city.lat, city.lng, method, hanafi);
      for (const k of FIVE) {
        const a = A.prayer[k];
        if (a.on) out.push({ at: t[k] - a.before * 60_000, kind: "prayer", key: k, label: k, n: a.before, time: t[k] });
        const s = A.silent[k];
        if (withSilent && s.on) {
          out.push({ at: t[k] + s.after * 60_000, kind: "silentOn", key: k, label: k, n: s.dur, time: t[k] });
          out.push({ at: t[k] + (s.after + s.dur) * 60_000, kind: "silentOff", key: k, label: k, n: 0, time: t[k] });
        }
      }
      if (A.sehri.on) out.push({ at: t.sehri - A.sehri.before * 60_000, kind: "sehri", key: "sehri", label: "sehri", n: A.sehri.before, time: t.sehri });
      if (A.iftar.on) out.push({ at: t.maghrib - A.iftar.before * 60_000, kind: "iftar", key: "iftar", label: "iftar", n: A.iftar.before, time: t.maghrib });
    }
    for (const c of A.custom) {
      if (!c.on || (c.days.length && !c.days.includes(wd))) continue;
      const at = zonedMs(y, m, d, c.h, c.m, city.tz);
      out.push({ at, kind: "custom", key: c.id, label: c.label, n: 0, time: at });
    }
  }
  return out.filter((e) => e.at > from).sort((a, b) => a.at - b.at);
}

// 🌈 2026-12-30 (miglife): the Luxury Festival's top winners get a rainbow ID colour by itself —
// the same as the app's FestivalRainbow.kt. The server puts one mark per winner in
// app_settings/rainbow_names.names:
//   "!fest|<until ms>|<look>|<id>"
//   look = "r0"…"r5" (a ready animation) or "hex.hex…" (own colours, "~" = still)
export const FESTIVAL_STYLE = 100; // style of a winner with own colours: this + which set
export const FEST_ALWAYS = 4102444800000; // "Always" = until the year 2100
const FEST_MARK = "!fest|";

export type FestWin = { until: number; look: string };

export function parseFestival(names: string[]): Map<string, FestWin> {
  const out = new Map<string, FestWin>();
  for (const m of names) {
    if (!m.startsWith(FEST_MARK)) continue;
    const p = m.split("|");
    const until = Number(p[1]);
    const id = p.slice(3).join("|").trim();
    if (id && Number.isFinite(until)) out.set(id, { until, look: p[2] });
  }
  return out;
}

export const presetOf = (look: string): number | null => (/^r[0-5]$/.test(look) ? Number(look[1]) : null);

export const lookColors = (look: string): string[] =>
  look
    .replace(/~$/, "")
    .split(".")
    .filter((h) => /^[0-9a-f]{6}$/.test(h))
    .map((h) => `#${h}`);

/** The own-colour looks in use, in a fixed order (style FESTIVAL_STYLE + index). */
export const ownLooks = (wins: Map<string, FestWin>): string[] =>
  [...new Set([...wins.values()].map((w) => w.look).filter((l) => presetOf(l) === null))].sort();

/** What Festival controls saves in app_settings/luxury_festival_admin.rainbow. */
export type RainbowForm = { on: boolean; top: number; days: number; same: boolean; looks: string[] };

export function readRainbowForm(raw: unknown): RainbowForm {
  const m = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const num = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? Math.floor(v) : d);
  const looks = Array.isArray(m.looks) ? (m.looks as unknown[]) : [];
  return {
    on: m.on === true,
    top: Math.min(25, Math.max(1, num(m.top, 3))),
    days: Math.min(365, Math.max(0, num(m.days, 30))),
    same: m.same !== false,
    looks: Array.from({ length: 25 }, (_, i) => (typeof looks[i] === "string" && looks[i] ? (looks[i] as string) : "r0")),
  };
}

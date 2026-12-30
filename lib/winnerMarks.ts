// 🎄 Contest winners (miglife) — the same as the app's ContestWinners.kt. Everything is kept
// as marks inside app_settings/rainbow_names.names, so the rules need no change:
//   "!xmas|<until ms>|<id>"        a winner (15 days)
//   "!color|contest_winner|#hex"   the winners' colour
//   "!color2|contest_winner|#hex#hex…"  their other colours, up to 4
//   "!still|contest_winner"        the colours stand still along the name
//   "!auto|id|id…"                 put there by the server for older apps
//   "!miglife-off"                 miglife's own rainbow is off
import { doc, runTransaction, serverTimestamp } from "./cloud";
import { db } from "./firebase";
import { parseFestival, type FestWin } from "./festivalRainbow";

export const WIN_DAYS = 15;
export const DAY_MS = 86_400_000;
export const WINNER_STYLE = 8;
export const MIGLIFE_RAINBOW_OFF = "!miglife-off";
const WIN_MARK = "!xmas|";
const NAMES_LIMIT = 200; // firestore.rules

export type NameMarks = { winners: Map<string, number>; colors: string[]; still: boolean; auto: Set<string>; miglifeOff: boolean; festival: Map<string, FestWin> };
export const NO_MARKS: NameMarks = { winners: new Map(), colors: [], still: false, auto: new Set(), miglifeOff: false, festival: new Map() };

export function parseWinners(names: Iterable<string>): Map<string, number> {
  const out = new Map<string, number>();
  for (const m of names) {
    if (!m.startsWith(WIN_MARK)) continue;
    const p = m.split("|");
    const until = Number(p[1]);
    const id = p.slice(2).join("|").trim();
    if (id && Number.isFinite(until)) out.set(id, until);
  }
  return out;
}

export function readMarks(names: string[]): NameMarks {
  const hexes = (prefix: string) =>
    (names.find((n) => n.startsWith(prefix))?.split("|").pop() || "")
      .split("#")
      .filter((h) => /^[0-9a-f]{6}$/.test(h))
      .map((h) => `#${h}`);
  const first = hexes("!color|contest_winner|").slice(0, 1);
  return {
    winners: parseWinners(names),
    colors: first.length ? [...first, ...hexes("!color2|contest_winner|").slice(0, 4)] : [],
    still: names.includes("!still|contest_winner"),
    auto: new Set((names.find((n) => n.startsWith("!auto|")) || "").slice(6).split("|").filter(Boolean)),
    miglifeOff: names.includes(MIGLIFE_RAINBOW_OFF),
    festival: parseFestival(names), // 💎 Luxury Festival winners
  };
}

export const WINNER_COLORS_MAX = 5;

/** The winners' 1–5 colours ("#RRGGBB"); an empty list = back to red · gold · green.
 *  Only these marks change, like the app's saveWinnerColors. */
export async function saveWinnerColors(hex: string[], still: boolean): Promise<void> {
  const stillMark = "!still|contest_winner";
  const first = "!color|contest_winner|";
  const others = "!color2|contest_winner|";
  const all = hex.slice(0, WINNER_COLORS_MAX).map((h) => h.toLowerCase());
  const ref = doc(db, "app_settings", "rainbow_names");
  await runTransaction(db, async (tx) => {
    const saved = (((await tx.get(ref)).get("names") as unknown[]) || []).filter((n): n is string => typeof n === "string");
    const next = saved.filter((n) => !n.startsWith(first) && !n.startsWith(others) && n !== stillMark);
    if (still && all.length) next.push(stillMark);
    if (all.length) next.push(first + all[0]);
    if (all.length > 1) next.push(others + all.slice(1).join(""));
    if (next.length > NAMES_LIMIT) throw new Error(`The list is full (${NAMES_LIMIT} IDs). Remove some first.`);
    tx.set(ref, { names: next.sort(), updatedAt: serverTimestamp() });
  });
}

/** Changes the SAVED list (never the one on screen), so nothing else in it is lost. */
export async function editNameList(change: (saved: string[]) => string[]): Promise<void> {
  const ref = doc(db, "app_settings", "rainbow_names");
  await runTransaction(db, async (tx) => {
    const saved = (((await tx.get(ref)).get("names") as unknown[]) || []).filter((n): n is string => typeof n === "string");
    const next = change(saved);
    if (next.length > NAMES_LIMIT) throw new Error(`The list is full (${NAMES_LIMIT} IDs). Remove some first.`);
    tx.set(ref, { names: next.sort(), updatedAt: serverTimestamp() });
  });
}

/** Add winners (15 days) / remove one. Reads the saved list first, so nothing else is lost. */
export async function editWinners(add: string[], remove?: string): Promise<void> {
  const ref = doc(db, "app_settings", "rainbow_names");
  await runTransaction(db, async (tx) => {
    const saved = (((await tx.get(ref)).get("names") as unknown[]) || []).filter((n): n is string => typeof n === "string");
    const now = Date.now();
    const list = new Map([...parseWinners(saved)].filter(([, until]) => until > now)); // ended ones go
    add.forEach((n) => list.set(n, now + WIN_DAYS * DAY_MS));
    if (remove) list.delete(remove);
    const next = [...saved.filter((n) => !n.startsWith(WIN_MARK)), ...[...list].map(([n, until]) => `${WIN_MARK}${until}|${n}`)];
    if (next.length > NAMES_LIMIT) throw new Error(`The list is full (${NAMES_LIMIT} IDs). Remove some first.`);
    tx.set(ref, { names: next.sort(), updatedAt: serverTimestamp() });
  });
}

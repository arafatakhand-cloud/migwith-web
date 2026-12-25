// 🎉 Smart Wishes on the web — the same as the app's RoomWishes.kt.
// The SERVER (roomWish) writes the line and checks the room, mute / silence and the
// once-a-day (roast: once-an-hour) rule. The phone / browser only asks.
import { httpsCallable } from "firebase/functions";
import { functions } from "./firebase";
import { WISH_ITEMS } from "./wishItems";

export const WISH_CATS: [string, string][] = [
  ["birthday", "🎂 Birthday"], ["love", "❤️ Love"], ["marriage", "💍 Marriage"], ["islamic", "🕌 Islamic"],
  ["bangladesh", "🇧🇩 Bangladesh"], ["world", "🌍 World Days"], ["friendship", "🤝 Friendship"],
  ["daily", "🌞 Daily"], ["congrats", "🎉 Congrats"], ["support", "💐 Support"], ["fun", "💌 Fun & Cute"],
  ["bangla", "🇧🇩 বাংলা"], ["share", "💬 Share"],
];

// 💬 Share: the short commands (one line at random). needs = a person is required.
export const WISH_SHARE: { kind: string; label: string; needs: boolean }[] = [
  { kind: "quote", label: "✨ Quote", needs: false }, { kind: "fact", label: "🧠 Fun Fact", needs: false },
  { kind: "dua", label: "🤲 Dua", needs: false }, { kind: "joke", label: "😂 Joke", needs: false },
  { kind: "poem", label: "🌹 Poem", needs: false }, { kind: "motivate", label: "💪 Motivation", needs: false },
  { kind: "compliment", label: "🌟 Compliment", needs: true }, { kind: "roast", label: "😂 Roast", needs: true },
  { kind: "apologize", label: "💐 Apologize", needs: true },
];
/** A person may be given to these (optional). */
export const WISH_SHARE_OPTIONAL = new Set(["dua", "joke", "poem", "motivate"]);

export const WISH_COMMANDS = ["/wish", "/quote", "/dua", "/joke", "/poem", "/motivate", "/fact", "/compliment", "/roast", "/apologize"];

export type WishLine = { kind: string; cat: string; emoji: string; header: string; quote: string; to: string };

export function wishLineOf(raw: unknown): WishLine | undefined {
  const w = raw as Record<string, unknown> | null | undefined;
  if (!w || typeof w !== "object") return undefined;
  const s = (k: string) => String(w[k] ?? "");
  return { kind: s("kind"), cat: s("cat"), emoji: s("emoji"), header: s("header"), quote: s("quote"), to: s("to") };
}

/** ✨ The wish that fits today (Dhaka time) — shown on top of the list. */
export function wishOfToday(now = Date.now()): string | null {
  const d = new Date(now + 6 * 3_600_000); // Bangladesh = UTC+6
  const md = (d.getUTCMonth() + 1) * 100 + d.getUTCDate();
  const byDate: Record<number, string> = { 101: "NY", 214: "VAL", 221: "EKUSHE", 308: "WOMEN", 326: "INDEP", 414: "POHELA", 1216: "BIJOY", 1225: "XMAS", 1231: "NYE" };
  if (byDate[md]) return byDate[md];
  if (d.getUTCDay() === 5) return "JUMMA";
  const h = d.getUTCHours();
  if (h >= 5 && h <= 10) return "GM";
  if (h >= 17 && h <= 19) return "GE";
  if ((h >= 21 && h <= 23) || (h >= 0 && h <= 2)) return "GN";
  return null;
}

const roomWishFn = httpsCallable<Record<string, unknown>, unknown>(functions, "roomWish");

/** Ask the server to write the line. Returns "" or an error message. */
export async function sendRoomWish(room: string, kind: string, o: { code?: string; to?: string; lang?: string } = {}): Promise<string> {
  const args: Record<string, unknown> = { room, kind, lang: o.lang || "en" };
  if (o.code) args.code = o.code;
  if (o.to) args.to = o.to;
  try {
    await roomWishFn(args);
    return "";
  } catch (e: any) {
    return e?.message || "Could not send. Try again.";
  }
}

/** A typed command. Returns true when it was one of ours. */
export function handleWishCommand(clean: string, room: string, say: (line: string) => void): boolean {
  const parts = clean.trim().split(/\s+/);
  const cmd = (parts[0] || "").toLowerCase();
  if (!WISH_COMMANDS.includes(cmd)) return false;
  const done = (err: string) => {
    if (err) say(`${room}: ${err}`);
  };
  const name = (parts[1] || "").replace(/^@/, "");
  if (cmd === "/wish") {
    if (parts.length < 3) {
      say(`${room}: 🎉 /wish name CODE  (add bn for বাংলা) — or tap 🎉. Share: /quote /fact /dua /joke /poem /motivate [name] · /compliment /roast /apologize name`);
      WISH_CATS.filter(([k]) => k !== "share").forEach(([k, label]) =>
        say(`${label}: ${WISH_ITEMS.filter((i) => i.cat === k).map((i) => i.code).join(" · ")}`)
      );
      return true;
    }
    const lang = ["bn", "bangla", "বাংলা"].includes((parts[3] || "").toLowerCase()) ? "bn" : "en";
    void sendRoomWish(room, "wish", { code: parts[2].toUpperCase(), to: name, lang }).then(done);
    return true;
  }
  if (["/compliment", "/roast", "/apologize"].includes(cmd)) {
    if (!name) {
      say(`${room}: Usage: ${cmd} name`);
      return true;
    }
    void sendRoomWish(room, cmd.slice(1), { to: name }).then(done);
    return true;
  }
  // /dua /joke /poem /motivate: a name is optional
  void sendRoomWish(room, cmd.slice(1), { to: name }).then(done);
  return true;
}

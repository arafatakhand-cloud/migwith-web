import { countryFlag, countryInfoFor } from "./countries";
import { OFFICIAL_COUNTRY_ROOMS } from "./rooms";

/** The picture on a room's tile (the app's nightRoomEmoji). */
export function roomEmoji(room: string): string {
  if (OFFICIAL_COUNTRY_ROOMS.includes(room)) {
    const c = countryInfoFor(room);
    return c ? countryFlag(c.iso) : "🌍";
  }
  const n = room.toLowerCase();
  if (n.includes("cricket")) return "🏏";
  if (n.includes("ludo")) return "🎲";
  if (n.includes("teen patti") || n.includes("29") || n.includes("lowcard")) return "🃏";
  if (n.includes("royale")) return "👑";
  if (n.includes("trivia") || n.includes("quiz")) return "🧠";
  if (n.includes("luxury")) return "🎰";
  if (n.includes("gift")) return "🎁";
  if (n.includes("music")) return "🎵";
  return "💬";
}

export const ROOM_TINTS = ["#3D7BFF", "#FFB23D", "#E8457D", "#17B890", "#9B5CFF"];
export const roomTint = (title: string, game: boolean) =>
  game ? ROOM_TINTS[1] : ROOM_TINTS[title.split("").reduce((n, c) => n + c.charCodeAt(0), 0) % ROOM_TINTS.length];

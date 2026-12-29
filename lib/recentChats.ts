// 💬 Who I talked to, kept on this browser for the Chats list (the app's NightChats):
// newest first, at most 40.
const key = (uid: string) => `migwith.recentChats.${uid}`;

export function readRecentChats(uid: string): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(key(uid)) || "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x.trim() !== "") : [];
  } catch {
    return [];
  }
}

export function rememberRecentChats(uid: string, names: string[]) {
  if (!names.length) return;
  const seen = new Set<string>();
  const next = [...names, ...readRecentChats(uid)].filter((n) => !seen.has(n.toLowerCase()) && !!seen.add(n.toLowerCase())).slice(0, 40);
  try {
    localStorage.setItem(key(uid), JSON.stringify(next));
  } catch {
    // storage blocked
  }
}

export function forgetRecentChat(uid: string, name: string) {
  try {
    localStorage.setItem(key(uid), JSON.stringify(readRecentChats(uid).filter((n) => n.toLowerCase() !== name.toLowerCase())));
  } catch {
    // storage blocked
  }
}

/** The first time on this browser: the friends I already talked to are looked up once. */
export function chatsSeeded(uid: string): boolean {
  try {
    return localStorage.getItem(`${key(uid)}.seeded`) === "1";
  } catch {
    return true;
  }
}
export function setChatsSeeded(uid: string) {
  try {
    localStorage.setItem(`${key(uid)}.seeded`, "1");
  } catch {
    // storage blocked
  }
}

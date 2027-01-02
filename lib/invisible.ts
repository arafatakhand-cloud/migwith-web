
// 🫥 WHO MAY BE INVISIBLE (the app's maCanBeInvisible): only the "miglife" ID
// (Presence Status → Invisible). "Login as Invisible" and INVISIBLE are ignored
// for everyone else (miglife asked — invisible entering caused trouble).

export function canBeInvisibleByRole(username: string | null | undefined, role: string | null | undefined): boolean {
  void role;
  return String(username || "").trim().toLowerCase() === "miglife";
}

export async function canBeInvisible(uid: string, username: string | null | undefined, role: string | null | undefined): Promise<boolean> {
  void uid;
  return canBeInvisibleByRole(username, role);
}

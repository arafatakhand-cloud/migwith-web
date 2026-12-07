// 🔒 Locked room, checked when a room is picked from a list (like the app):
// a normal person gets a popup "Chat room X is locked!" and stays on the list.
// Who may still enter = the same people the rules let in: app admin / staff,
// the room's Owner, Super Mods and Mods (and miglife).
import { doc, getDoc } from "firebase/firestore";
import { db } from "./firebase";
import { normRole, roomInfoFrom, roomPerms } from "./roomModeration";

export async function roomLockedForMe(roomName: string, uid: string, username: string): Promise<boolean> {
  try {
    const mod = await getDoc(doc(db, "room_moderation", roomName));
    if (mod.get("locked") !== true) return false;
    const [room, me, founder] = await Promise.all([
      getDoc(doc(db, "rooms", roomName)),
      getDoc(doc(db, "users", uid)),
      getDoc(doc(db, "founders", uid)),
    ]);
    const role = normRole(me.get("membershipRole") || me.get("memberType") || me.get("role") || "user");
    const perms = roomPerms(roomInfoFrom(room.data()), uid, username, role, founder.exists());
    const allowed =
      perms.isAppStaffHere ||
      perms.isRoomMod ||
      perms.isThisRoomOwner ||
      perms.isPrivateSuperMod ||
      perms.isPrivateMod ||
      perms.isPublicMod;
    return !allowed;
  } catch {
    // unknown → let the room page decide (it also shows the lock)
    return false;
  }
}

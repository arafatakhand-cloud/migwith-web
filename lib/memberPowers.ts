"use client";

// 🔐 Member Powers (miglife secret → Member Powers), the same as the app's MemberPowers:
// what a NEX, Country Rep, Honor Member, Mentor or Merchant may do in PUBLIC rooms.
// firestore.rules memberPower() checks the same thing, so this only shows the buttons.
import { useCallback, useEffect, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "./firebase";

const ROLES = ["country_representative", "elite_user", "mentor", "merchant"];

export type MemberPower = "silence" | "lock" | "kick" | "mute" | "announce" | "popup";

export function useMemberPowers(uid: string | undefined): (k: MemberPower) => boolean {
  const [saved, setSaved] = useState<Record<string, Record<string, boolean>> | null>(null);
  const [me, setMe] = useState<{ nex: boolean; role: string }>({ nex: false, role: "" });

  useEffect(() => {
    if (!uid) {
      setSaved(null);
      setMe({ nex: false, role: "" });
      return;
    }
    const a = onSnapshot(
      doc(db, "app_settings", "member_powers"),
      (s) => setSaved((s.data() as Record<string, Record<string, boolean>>) || {}),
      () => {}
    );
    const b = onSnapshot(
      doc(db, "users", uid),
      (s) =>
        setMe({
          nex: s.get("nex") === true,
          role: String(s.get("role") || "").trim().toLowerCase().replace(/[- ]/g, "_"),
        }),
      () => {}
    );
    return () => {
      a();
      b();
    };
  }, [uid]);

  return useCallback(
    (k: MemberPower) => {
      // a NEX has 🤫 silence until miglife saves the NEX powers
      const nexMap = saved && typeof saved.nex === "object" ? saved.nex : { silence: true };
      if (me.nex && (nexMap as Record<string, boolean>)[k] === true) return true;
      return ROLES.includes(me.role) && saved?.[me.role]?.[k] === true;
    },
    [saved, me]
  );
}

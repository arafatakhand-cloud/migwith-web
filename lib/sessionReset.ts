"use client";

import { useEffect } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { signOut } from "firebase/auth";
import { auth, db, functions } from "./firebase";

// 🔐 2026-12-15 (miglife: "password change করলে automatic logout"): after a password change
// the server writes users/{uid}.sessionsValidAfter. Every browser that signed in BEFORE that
// time logs out — the one that changed it too — so everyone signs in again with the new
// password. Same as the app (SessionReset.kt). The page already listens to this document,
// so this adds no extra reads.
export function useSessionReset(uid: string | undefined) {
  useEffect(() => {
    if (!uid) return;
    let done = false;
    return onSnapshot(
      doc(db, "users", uid),
      async (snap) => {
        const after = Number(snap.get("sessionsValidAfter") || 0);
        const u = auth.currentUser;
        if (!after || done || !u || u.uid !== uid) return;
        try {
          const t = await u.getIdTokenResult();
          const signedInMs = Date.parse(t.authTime);
          if (signedInMs > 0 && after > signedInMs + 1000 && !done) {
            done = true;
            alert("Your password was changed. Please log in again.");
            await signOut(auth);
          }
        } catch {
          // token refresh failed: the sign-in has ended anyway
        }
      },
      () => {}
    );
  }, [uid]);
}

/** Right after the password was changed here: every session logs out. */
export async function requestSessionsReset() {
  await httpsCallable(functions, "sessionsReset")({}).catch(() => {});
}

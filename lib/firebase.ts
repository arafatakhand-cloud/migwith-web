import { getApps, getApp, initializeApp } from "firebase/app";
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from "firebase/app-check";
import { getAuth } from "./auth";
import { doc, getFirestore, initializeFirestore, onSnapshot, persistentLocalCache, persistentMultipleTabManager, startDataSwitch, type Firestore } from "./cloud";
import { getFunctions } from "firebase/functions";
import { getStorage } from "firebase/storage";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID,
};

const app = getApps().length
  ? getApp()
  : initializeApp(firebaseConfig);

// 🛡️ App Check (like the app's Play Integrity): every request carries a
// reCAPTCHA pass proving it comes from the real miGlife web. Only when the
// site key is set (Vercel env NEXT_PUBLIC_RECAPTCHA_SITE_KEY). It must be set
// up BEFORE App Check is ever enforced in the console — while it is only
// monitored, nothing is refused either way.
const appCheckKey = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY;
if (typeof window !== "undefined" && appCheckKey) {
  try {
    initializeAppCheck(app, { provider: new ReCaptchaEnterpriseProvider(appCheckKey), isTokenAutoRefreshEnabled: true });
  } catch (e) {
    console.error("App Check could not start", e);
  }
}

export const auth = getAuth(app);
// ☁️ which data already lives on miGlife's server (lib/cloud.ts); none today
startDataSwitch(auth);
// ⚡ 2026-12-15 (miglife: "page load হতে টাইম নেয়"): the browser keeps a copy of what it
// read (IndexedDB), so a page opened again shows its lists AT ONCE from that copy while
// the fresh data comes in. Shared by every open tab. A browser without IndexedDB
// (private window) simply works as before, without the copy.
function makeDb(): Firestore {
  if (typeof window === "undefined") return getFirestore(app);
  try {
    return initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
  } catch (e) {
    console.warn("Firestore cache off", e);
    return getFirestore(app);
  }
}
export const db = makeDb();
export const storage = getStorage(app);

// Must match FUNCTIONS_REGION in the Cloud Functions index.js.
export const functions = getFunctions(app, "asia-south1");

// 🌐 2026-11-27 (leaving Firebase billing, step 1): the same functions also run on
// miGlife's own server. app_settings/api.useVps chooses where every call goes; the
// Firebase copies stay as the backup (the server turns useVps off if the VPS stops).
// The Firebase SDK reads `customDomain` on every call, so switching needs no reload.
export const API_VPS_URL = "https://api.miglife.app";
// Until app_settings/api has answered, calls already go to miGlife's server: Firebase's own
// copies of the functions stop on the free (Spark) plan.
(functions as unknown as { customDomain: string | null }).customDomain = API_VPS_URL;
/** Live switches from app_settings/api (read once for the whole site). */
export const apiFlags = { useVps: false, livePresence: false, liveChat: false, liveOnline: false, lbOnVps: false };
// 🗄️ 2026-12-17: pages that must react when a flag changes (Luxury Bet on the VPS database)
const apiFlagSubs = new Set<() => void>();
export function onApiFlags(cb: () => void): () => void {
  apiFlagSubs.add(cb);
  return () => {
    apiFlagSubs.delete(cb);
  };
}
/** Resolves once the switches above are known (for calls that only the server has). */
let apiFlagsLoaded: () => void = () => {};
export const apiReady = new Promise<void>((resolve) => {
  apiFlagsLoaded = resolve;
});
if (typeof window !== "undefined") {
  onSnapshot(
    doc(db, "app_settings", "api"),
    (s) => {
      apiFlags.useVps = s.get("useVps") === true;
      // 📡 step 2a: room presence from the server's live feed (lib/livePresence.ts)
      apiFlags.livePresence = apiFlags.useVps && s.get("livePresence") === true;
      apiFlags.liveChat = apiFlags.useVps && s.get("liveChat") === true;
      // 🟢 2026-12-04: the online heartbeat through the server's memory (lib/liveOnline.ts)
      apiFlags.liveOnline = apiFlags.useVps && s.get("liveOnline") === true;
      // 🗄️ step 2a: Luxury Bet runs on the VPS database → only the live server has it (never Firestore)
      apiFlags.lbOnVps = s.get("lbOnVps") === true;
      (functions as unknown as { customDomain: string | null }).customDomain = apiFlags.useVps ? API_VPS_URL : null;
      apiFlagSubs.forEach((f) => f());
      apiFlagsLoaded();
    },
    () => apiFlagsLoaded()
  );
}

export default app;

// 🔑 Login on miGlife's own server (api.miglife.app/auth), beside Firebase Auth.
// Same names as "firebase/auth", so the pages did not change. The server decides
// who logs in here (app_settings/auth); a browser already logged in with
// Firebase moves over by itself, without typing the password. Same as the app
// (cloud/Auth.kt).
/* eslint-disable @typescript-eslint/no-explicit-any */
import * as fb from "firebase/auth";
import type { FirebaseApp } from "firebase/app";

export { browserLocalPersistence, inMemoryPersistence } from "firebase/auth";

const API = "https://api.miglife.app/auth";
const STORE = "migwith.login";
const KNOWN_SERVER = "migwith.loginServer";

export type IdTokenResult = { token: string; claims: Record<string, unknown>; authTime: string };
export type User = {
  uid: string;
  email: string | null;
  metadata: { lastSignInTime?: string; creationTime?: string };
  getIdToken(forceRefresh?: boolean): Promise<string>;
  getIdTokenResult(forceRefresh?: boolean): Promise<IdTokenResult>;
};

type Session = { uid: string; email: string; idToken: string; refreshToken: string; expiresAt: number };
type Watch = (user: User | null) => void;

function authError(code: string, message: string) {
  return Object.assign(new Error(message), { code, name: "FirebaseError" });
}
const codeOf = (e: unknown) => String((e as { code?: string })?.code || "");

/** What is written inside a token (only read here; the server checks it). */
function payload(token: string | undefined): Record<string, any> {
  try {
    const b = String(token).split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(decodeURIComponent(Array.from(atob(b), (c) => "%" + c.charCodeAt(0).toString(16).padStart(2, "0")).join("")));
  } catch {
    return {};
  }
}

/** One request to /auth/<action>; errors carry the same codes as Firebase Auth. */
async function post(action: string, body: unknown, token?: string): Promise<any> {
  let res: Response;
  try {
    res = await fetch(`${API}/${action}`, {
      method: "POST",
      headers: token ? { "Content-Type": "application/json", Authorization: `Bearer ${token}` } : { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw authError("auth/network-request-failed", "No connection to the server.");
  }
  const json = await res.json().catch(() => null);
  if (res.ok && json) return json;
  const code = json?.error?.code || (res.status === 404 ? "auth/operation-not-allowed" : res.status >= 500 ? "auth/network-request-failed" : "auth/internal-error");
  throw authError(String(code), String(json?.error?.message || `HTTP ${res.status}`));
}

const sessionOf = (r: any): Session => ({
  uid: String(r.uid),
  email: String(r.email || ""),
  idToken: String(r.idToken),
  refreshToken: String(r.refreshToken),
  expiresAt: Date.now() + Number(r.expiresIn || 3600) * 1000,
});

const inBrowser = typeof window !== "undefined";
// who to ask when a page changes the password of a login made on our server
const owners = new WeakMap<User, Auth>();

export class Auth {
  private session: Session | null = null;
  private serverUser: User | null = null;
  private ready = false;
  private told: string | null | undefined = undefined;
  private authWatch = new Set<Watch>();
  private tokenWatch = new Set<Watch>();
  private renewing: Promise<Session> | null = null;
  private checkedPassword = "";

  constructor(
    private readonly real: fb.Auth,
    private readonly keep: boolean
  ) {
    if (!inBrowser) return;
    if (keep) {
      this.take(this.stored());
      if (this.session) {
        this.ready = true;
        this.told = this.session.uid;
      }
      // another tab logged in, out, or renewed
      window.addEventListener("storage", (e) => {
        if (e.key !== STORE && e.key !== null) return;
        this.take(this.stored());
        this.emit(true);
      });
    }
    fb.onIdTokenChanged(this.real, () => {
      this.ready = true;
      this.emit(!this.session);
    });
    if (keep) this.moveOver().catch(() => {});
  }

  get currentUser(): User | null {
    return this.session ? this.serverUser : (this.real.currentUser as User | null);
  }

  /** True = this browser's login is miGlife's own (calls must carry our token). */
  get onServer(): boolean {
    return !!this.session;
  }

  authStateReady(): Promise<void> {
    return this.session ? Promise.resolve() : this.real.authStateReady();
  }

  onAuthStateChanged(cb: Watch): () => void {
    return this.watch(this.authWatch, cb);
  }

  onIdTokenChanged(cb: Watch): () => void {
    return this.watch(this.tokenWatch, cb);
  }

  private watch(set: Set<Watch>, cb: Watch): () => void {
    set.add(cb);
    if (this.ready)
      queueMicrotask(() => {
        if (set.has(cb)) cb(this.currentUser);
      });
    return () => {
      set.delete(cb);
    };
  }

  private emit(tokenChanged: boolean) {
    if (!this.ready) return;
    const user = this.currentUser;
    if (tokenChanged) this.tokenWatch.forEach((f) => f(user));
    const uid = user?.uid ?? null;
    if (uid === this.told) return;
    this.told = uid;
    this.authWatch.forEach((f) => f(user));
  }

  private stored(): Session | null {
    try {
      const s = JSON.parse(window.localStorage.getItem(STORE) || "null");
      return s && s.uid && s.refreshToken ? (s as Session) : null;
    } catch {
      return null;
    }
  }

  private take(next: Session | null) {
    this.session = next;
    if (!next) this.serverUser = null;
    else if (this.serverUser?.uid !== next.uid) this.serverUser = this.userOf(next);
  }

  private save(next: Session) {
    this.take(next);
    if (!this.keep) return;
    try {
      window.localStorage.setItem(STORE, JSON.stringify(next));
    } catch {
      // storage blocked: logged in until the page is closed
    }
  }

  private forget() {
    this.take(null);
    this.checkedPassword = "";
    if (!this.keep) return;
    try {
      window.localStorage.removeItem(STORE);
    } catch {
      // storage blocked
    }
  }

  private userOf(s: Session): User {
    const signedIn = () => {
      const at = Number(payload(this.session?.idToken).auth_time || 0);
      return at ? new Date(at * 1000).toUTCString() : undefined;
    };
    const user: User = {
      uid: s.uid,
      email: s.email || null,
      get metadata() {
        return { lastSignInTime: signedIn() };
      },
      getIdToken: (fresh) => this.idToken(!!fresh),
      getIdTokenResult: async (fresh) => {
        const token = await this.idToken(!!fresh);
        const claims = payload(token);
        return { token, claims, authTime: new Date(Number(claims.auth_time || 0) * 1000).toUTCString() };
      },
    };
    owners.set(user, this);
    return user;
  }

  /** The server login token, renewed when it is about to run out. */
  async idToken(fresh: boolean): Promise<string> {
    const s = this.session;
    if (!s) throw authError("auth/user-token-expired", "Please log in.");
    if (!fresh && s.expiresAt - Date.now() > 5 * 60_000) return s.idToken;
    try {
      this.renewing ||= post("refresh", { refreshToken: s.refreshToken })
        .then((r) => {
          const next = sessionOf(r);
          if (this.session?.refreshToken === s.refreshToken) {
            this.save(next);
            this.emit(true);
          }
          return next;
        })
        .finally(() => {
          this.renewing = null;
        });
      return (await this.renewing).idToken;
    } catch (e) {
      // logged out everywhere, suspended, password changed
      if (codeOf(e) === "auth/user-token-expired" || codeOf(e) === "auth/user-disabled") {
        if (this.session?.refreshToken === s.refreshToken) await this.signOut();
        throw e;
      }
      if (!fresh && s.expiresAt > Date.now()) return s.idToken;
      throw e;
    }
  }

  private async wantsServer(email: string): Promise<boolean> {
    try {
      const yes = (await post("mode", { email })).vps === true;
      try {
        window.localStorage.setItem(KNOWN_SERVER, yes ? "1" : "0");
      } catch {
        // storage blocked
      }
      return yes;
    } catch (e) {
      let known = false;
      try {
        known = window.localStorage.getItem(KNOWN_SERVER) === "1";
      } catch {
        // storage blocked
      }
      if (codeOf(e) === "auth/network-request-failed" && known) throw e;
      return false;
    }
  }

  // a browser still logged in with Firebase gets its login here, without the password
  private async moveOver() {
    if (this.session) return;
    await this.real.authStateReady();
    const user = this.real.currentUser;
    if (!user?.email || this.session) return;
    if (!(await this.wantsServer(user.email))) return;
    const next = sessionOf(await post("exchange", { firebaseIdToken: await user.getIdToken() }));
    if (!this.session && this.real.currentUser?.uid === next.uid) this.save(next);
  }

  async signInWithEmailAndPassword(email: string, password: string): Promise<{ user: User }> {
    const mail = email.trim();
    if (await this.wantsServer(mail)) {
      const next = sessionOf(await post("login", { email: mail, password }));
      this.save(next);
      if (this.keep) {
        if (this.real.currentUser && this.real.currentUser.uid !== next.uid) await fb.signOut(this.real).catch(() => {});
        // the emergency VPS restart button lives on Firebase and needs its login too
        if (mail.startsWith("miglife@")) fb.signInWithEmailAndPassword(this.real, mail, password).catch(() => {});
      }
    } else {
      await fb.signInWithEmailAndPassword(this.real, email, password);
      this.forget();
    }
    this.ready = true;
    this.emit(true);
    return { user: this.currentUser as User };
  }

  async signInWithCustomToken(token: string): Promise<{ user: User }> {
    if (payload(token).iss === "miglife-custom") {
      this.save(sessionOf(await post("custom", { token })));
      if (this.real.currentUser) await fb.signOut(this.real).catch(() => {});
    } else {
      await fb.signInWithCustomToken(this.real, token);
      this.forget();
    }
    this.ready = true;
    this.emit(true);
    return { user: this.currentUser as User };
  }

  async signOut(): Promise<void> {
    const s = this.session;
    if (s) {
      this.forget();
      post("logout", { refreshToken: s.refreshToken }).catch(() => {});
    }
    await fb.signOut(this.real);
    this.emit(true);
  }

  setPersistence(p: fb.Persistence) {
    return fb.setPersistence(this.real, p);
  }

  async checkPassword(email: string, password: string): Promise<void> {
    try {
      const r = await post("login", { email, password });
      post("logout", { refreshToken: r.refreshToken }).catch(() => {});
    } catch (e) {
      // the password change itself still checks the old one
      if (codeOf(e) !== "auth/operation-not-allowed") throw e;
    }
    this.checkedPassword = password;
  }

  async changePassword(newPassword: string): Promise<void> {
    if (!this.checkedPassword) throw authError("auth/requires-recent-login", "Enter your current password again.");
    const token = await this.idToken(false);
    this.save(sessionOf(await post("password", { oldPassword: this.checkedPassword, newPassword }, token)));
    this.checkedPassword = "";
  }
}

const logins = new Map<string, Auth>();

/** The main app's login is kept; a second app's is a throw-away one. */
export function getAuth(app: FirebaseApp): Auth {
  let a = logins.get(app.name);
  if (!a) logins.set(app.name, (a = new Auth(fb.getAuth(app), app.name === "[DEFAULT]")));
  return a;
}

export const onAuthStateChanged = (auth: Auth, cb: Watch) => auth.onAuthStateChanged(cb);
export const signInWithEmailAndPassword = (auth: Auth, email: string, password: string) => auth.signInWithEmailAndPassword(email, password);
export const signInWithCustomToken = (auth: Auth, token: string) => auth.signInWithCustomToken(token);
export const signOut = (auth: Auth) => auth.signOut();
export const setPersistence = (auth: Auth, p: fb.Persistence) => auth.setPersistence(p);

export const EmailAuthProvider = { credential: (email: string, password: string) => ({ email, password }) };

export async function reauthenticateWithCredential(user: User, c: { email: string; password: string }): Promise<void> {
  const own = owners.get(user);
  if (own) return own.checkPassword(c.email, c.password);
  await fb.reauthenticateWithCredential(user as fb.User, fb.EmailAuthProvider.credential(c.email, c.password));
}

export async function updatePassword(user: User, newPassword: string): Promise<void> {
  const own = owners.get(user);
  if (own) return own.changePassword(newPassword);
  await fb.updatePassword(user as fb.User, newPassword);
}

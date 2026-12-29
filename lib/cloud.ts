// ☁️ The database as the web sees it: the same names and calls as
// "firebase/firestore", so pages do not change. Where the data is:
//   • normally: Firestore, exactly as before (every call goes straight to the SDK)
//   • a collection switched to the VPS: api.miglife.app/data
// The server decides what is switched (data/config); nothing is switched today.
// (The same layer as the Android app's cloud package.)
/* eslint-disable @typescript-eslint/no-explicit-any */
import * as fs from "firebase/firestore";
import type { Auth } from "./auth";

export { collection, doc, getFirestore, initializeFirestore, persistentLocalCache, persistentMultipleTabManager, Timestamp } from "firebase/firestore";
export type { DocumentData, DocumentReference, DocumentSnapshot, Firestore, QueryDocumentSnapshot } from "firebase/firestore";

const API = "https://api.miglife.app/data";
const STORE = "migwith.dataSwitch";

// ---------------------------------------------------------------- the switch
let vps = new Set<string>();
let authRef: Auth | null = null;
if (typeof window !== "undefined") {
  try {
    vps = new Set<string>(JSON.parse(window.localStorage.getItem(STORE) || '["*"]')); // everything has moved
  } catch {
    vps = new Set(["*"]);
  }
}

/** Called once by lib/firebase.ts: asks the server at start and at every login. */
export function startDataSwitch(auth: Auth) {
  authRef = auth;
  if (typeof window === "undefined") return;
  const check = async () => {
    try {
      const list: string[] = (await post("config", {})).vps;
      if (list.length === vps.size && list.every((k) => vps.has(k))) return;
      window.localStorage.setItem(STORE, JSON.stringify(list));
      // what is on screen still listens to the old place, so the page loads again
      // (this happens only when miGlife moves data)
      window.location.reload();
    } catch {
      /* no answer (or no storage): keep what we knew */
    }
  };
  // asked at start, when someone logs in or out, and every few minutes
  auth.onAuthStateChanged(check);
  window.setInterval(check, 3 * 60 * 1000);
}

/** Is this collection key switched? ("*" = everything has moved) */
const moved = (key: string) => vps.has("*") || vps.has(key);

/** "users/abc/coin_transactions" → "users/coin_transactions" */
const keyOf = (path: string) => path.split("/").filter((_, i) => i % 2 === 0).join("/");

// ---------------------------------------------------------------- errors, HTTP
class CloudError extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = "FirebaseError";
    this.code = code;
  }
}

async function send(action: string, body: unknown, fresh: boolean, signal?: AbortSignal) {
  await authRef?.authStateReady();
  const token = await authRef?.currentUser?.getIdToken(fresh);
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  return fetch(`${API}/${action}`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
    signal,
  });
}

async function failure(res: Response) {
  const error = (await res.json().catch(() => null))?.error;
  const code = String(error?.status || (res.status >= 500 ? "UNAVAILABLE" : "UNKNOWN")).toLowerCase().replace(/_/g, "-");
  return new CloudError(code, String(error?.message || `HTTP ${res.status}`));
}

async function post(action: string, body: unknown): Promise<any> {
  let fresh = false;
  for (;;) {
    let res: Response;
    try {
      res = await send(action, body, fresh);
    } catch {
      throw new CloudError("unavailable", "no connection to the server");
    }
    if (res.ok) return res.json();
    if (res.status === 401 && !fresh) {
      fresh = true; // the login token had run out: once more with a new one
      continue;
    }
    throw await failure(res);
  }
}

// ---------------------------------------------------------------- values
// The SDK's "special values" cannot be read back, so what each one means is noted
const specials = new WeakMap<object, { $fv: string; v?: unknown }>();
function special<T extends object>(value: T, $fv: string, v?: unknown): T {
  specials.set(value, v === undefined ? { $fv } : { $fv, v });
  return value;
}
export const serverTimestamp: typeof fs.serverTimestamp = () => special(fs.serverTimestamp(), "serverTimestamp");
export const deleteField: typeof fs.deleteField = () => special(fs.deleteField(), "delete");
export const increment: typeof fs.increment = (n) => special(fs.increment(n), "increment", n);
export const arrayUnion: typeof fs.arrayUnion = (...items) => special(fs.arrayUnion(...items), "arrayUnion", items);
export const arrayRemove: typeof fs.arrayRemove = (...items) => special(fs.arrayRemove(...items), "arrayRemove", items);

function encode(value: unknown): unknown {
  if (value === null || typeof value === "boolean" || typeof value === "string") return value;
  if (typeof value === "number") return Number.isFinite(value) ? value : { $num: String(value) };
  if (value === undefined) throw new CloudError("invalid-argument", "Unsupported field value: undefined");
  if (value instanceof fs.Timestamp) return { $ts: value.seconds * 1_000_000 + Math.floor(value.nanoseconds / 1000) };
  if (value instanceof Date) return { $ts: value.getTime() * 1000 };
  if (value instanceof fs.DocumentReference) return { $ref: value.path };
  if (Array.isArray(value)) return value.map(encode);
  if (typeof value === "object") {
    const note = specials.get(value);
    if (note) return note.v === undefined ? { $fv: note.$fv } : { $fv: note.$fv, v: encode(note.v) };
    const proto = Object.getPrototypeOf(value);
    if (proto === Object.prototype || proto === null) {
      return Object.fromEntries(Object.entries(value as Record<string, unknown>).map(([k, v]) => [k, encode(v)]));
    }
  }
  throw new CloudError("invalid-argument", "Unsupported field value");
}

function decode(db: fs.Firestore, value: any): any {
  if (value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map((v) => decode(db, v));
  const keys = Object.keys(value);
  if (keys.length === 1) {
    if (keys[0] === "$ts" && typeof value.$ts === "number") {
      const seconds = Math.floor(value.$ts / 1_000_000);
      return new fs.Timestamp(seconds, (value.$ts - seconds * 1_000_000) * 1000);
    }
    if (keys[0] === "$ref" && typeof value.$ref === "string") return fs.doc(db, value.$ref);
    if (keys[0] === "$num" && typeof value.$num === "string") return Number(value.$num);
  }
  return Object.fromEntries(keys.map((k) => [k, decode(db, value[k])]));
}

// ---------------------------------------------------------------- snapshots
type WireDoc = { path: string; exists: boolean; data?: unknown; v?: string };
const METADATA = { fromCache: false, hasPendingWrites: false, isEqual: (o: any) => !o?.fromCache && !o?.hasPendingWrites };

function lookup(data: any, field: string) {
  let at = data;
  for (const part of field.split(".")) {
    if (at === null || typeof at !== "object") return undefined;
    at = at[part];
  }
  return at;
}

function docSnap(db: fs.Firestore, d: WireDoc): any {
  const data = d.exists ? decode(db, d.data) : undefined;
  const ref = fs.doc(db, d.path);
  return {
    id: ref.id,
    ref,
    metadata: METADATA,
    exists: () => data !== undefined,
    data: () => (data === undefined ? undefined : { ...data }),
    get: (field: string) => lookup(data, field),
  };
}

function querySnap(docs: any[], changes: any[]): any {
  return {
    docs,
    size: docs.length,
    empty: docs.length === 0,
    metadata: METADATA,
    forEach: (f: (d: any) => void) => docs.forEach(f),
    docChanges: () => changes,
  };
}

// ---------------------------------------------------------------- queries
type Field = string | fs.FieldPath;
type Part =
  | { kind: "where"; field: Field; op: string; value: unknown }
  | { kind: "order"; field: Field; dir: string }
  | { kind: "limit" | "limitToLast"; n: number }
  | { kind: "start" | "end"; args: unknown[]; inclusive: boolean };
type Spec = { collection: string; parts: Part[] };

// what each SDK query was built from
const parts = new WeakMap<object, Part>();
const queries = new WeakMap<object, Spec>();
function noted<T extends object>(value: T, part: Part): T {
  parts.set(value, part);
  return value;
}

export const where: typeof fs.where = (field, op, value) => noted(fs.where(field, op, value), { kind: "where", field, op, value });
export const orderBy: typeof fs.orderBy = (field, dir) => noted(fs.orderBy(field, dir), { kind: "order", field, dir: dir || "asc" });
export const limit: typeof fs.limit = (n) => noted(fs.limit(n), { kind: "limit", n });
export const limitToLast: typeof fs.limitToLast = (n) => noted(fs.limitToLast(n), { kind: "limitToLast", n });
export const startAfter = ((...args: unknown[]) =>
  noted<any>((fs.startAfter as any)(...args), { kind: "start", args, inclusive: false })) as unknown as typeof fs.startAfter;
export const documentId: typeof fs.documentId = () => fs.documentId();

function specOf(x: any): Spec | undefined {
  return x?.type === "collection" ? { collection: x.path, parts: [] } : queries.get(x);
}

export const query = ((base: any, ...constraints: any[]) => {
  const made = (fs.query as any)(base, ...constraints);
  const from = specOf(base);
  if (from && constraints.every((c) => parts.has(c))) {
    queries.set(made, { collection: from.collection, parts: [...from.parts, ...constraints.map((c) => parts.get(c)!)] });
  }
  return made;
}) as unknown as typeof fs.query;

/** Is this document / collection / query on the VPS? */
function onVps(target: any): boolean {
  if (!vps.size) return false;
  const path: string | undefined = target?.type === "document" ? target.path : specOf(target)?.collection;
  return path !== undefined && moved(keyOf(path));
}

const wireField = (f: Field) => (typeof f === "string" ? f : f.isEqual(fs.documentId()) ? "__name__" : String(f));

// cursor values from a document: one for every field the server orders by
function cursor(spec: Spec, part: { args: unknown[]; inclusive: boolean }) {
  let values = part.args;
  const first = part.args[0] as any;
  if (part.args.length === 1 && first && typeof first.data === "function" && first.ref) {
    let fields = spec.parts.flatMap((p) => (p.kind === "order" ? [wireField(p.field)] : []));
    if (!fields.length) {
      const range = spec.parts.find((p) => p.kind === "where" && ["<", "<=", ">", ">=", "!=", "not-in"].includes(p.op));
      if (range?.kind === "where") fields = [wireField(range.field)];
    }
    values = fields.map((f) => (f === "__name__" ? first.id : first.get(f)));
    if (!fields.includes("__name__")) values = [...values, first.id];
  }
  return { values: encode(values), inclusive: part.inclusive };
}

function queryJson(spec: Spec) {
  const q: any = { collection: spec.collection, where: [], orderBy: [] };
  for (const p of spec.parts) {
    if (p.kind === "where") q.where.push([wireField(p.field), p.op, encode(p.value)]);
    else if (p.kind === "order") q.orderBy.push([wireField(p.field), p.dir]);
    else if ("n" in p) q[p.kind] = p.n;
    else q[p.kind] = cursor(spec, p);
  }
  return q;
}

// ---------------------------------------------------------------- reading
async function vpsGet(ref: any) {
  return docSnap(ref.firestore, (await post("get", { paths: [ref.path] })).docs[0]);
}

export const getDoc = ((ref: any) => (onVps(ref) ? vpsGet(ref) : fs.getDoc(ref))) as unknown as typeof fs.getDoc;
export const getDocFromServer = ((ref: any) => (onVps(ref) ? vpsGet(ref) : fs.getDocFromServer(ref))) as unknown as typeof fs.getDocFromServer;

export const getDocs = (async (q: any) => {
  if (!onVps(q)) return fs.getDocs(q);
  const res = await post("query", { query: queryJson(specOf(q)!) });
  const docs = (res.docs as WireDoc[]).map((d) => docSnap(q.firestore, d));
  return querySnap(docs, docs.map((doc, i) => ({ type: "added", doc, oldIndex: -1, newIndex: i })));
}) as unknown as typeof fs.getDocs;

export const getCountFromServer = (async (q: any) => {
  if (!onVps(q)) return fs.getCountFromServer(q);
  const res = await post("query", { query: queryJson(specOf(q)!), count: true });
  return { data: () => ({ count: res.count as number }) } as any;
}) as unknown as typeof fs.getCountFromServer;

// ---------------------------------------------------------------- live
/** One open stream; reconnects by itself until stopped or refused. */
function live(body: unknown, onEvent: (event: any, first: boolean) => void, onError: (e: Error) => void) {
  let stopped = false;
  let control: AbortController | null = null;
  void (async () => {
    let wait = 1000;
    let fresh = false;
    while (!stopped) {
      const current = (control = new AbortController());
      let watchdog: ReturnType<typeof setTimeout> | undefined;
      // the server writes a ping every 25 s: silence means the line is dead
      const beat = () => {
        clearTimeout(watchdog);
        watchdog = setTimeout(() => current.abort(), 60_000);
      };
      try {
        beat();
        const res = await send("listen", body, fresh, current.signal);
        fresh = false;
        if (res.ok && res.body) {
          const reader = res.body.getReader();
          const text = new TextDecoder();
          let buffer = "";
          let first = true;
          let open = true;
          while (open && !stopped) {
            const { value, done } = await reader.read();
            if (done) break;
            beat();
            buffer += text.decode(value, { stream: true });
            let end: number;
            while ((end = buffer.indexOf("\n")) >= 0) {
              const line = buffer.slice(0, end);
              buffer = buffer.slice(end + 1);
              if (!line.startsWith("data: ")) continue;
              const event = JSON.parse(line.slice(6));
              if (event.type === "error") {
                if (event.code === "PERMISSION_DENIED") {
                  stopped = true;
                  onError(new CloudError("permission-denied", "Missing or insufficient permissions."));
                } else if (event.code === "UNAUTHENTICATED") fresh = true;
                open = false;
                break;
              }
              const wasFirst = first;
              first = false;
              wait = 1000;
              if (stopped) break;
              try {
                onEvent(event, wasFirst);
              } catch (e) {
                console.error(e);
              }
            }
          }
        } else if (res.status === 401) {
          fresh = true;
        } else if (res.status === 400 || res.status === 403) {
          // only "not allowed" or "bad request" ends it: anything else (a 404 while
          // the server restarts, a busy 429) is tried again
          const error = await failure(res);
          if (!stopped) {
            stopped = true;
            onError(error);
          }
        }
      } catch {
        /* no network, or stopped: try again below (or leave) */
      } finally {
        clearTimeout(watchdog);
        current.abort();
      }
      if (stopped) return;
      await new Promise((resolve) => setTimeout(resolve, wait));
      wait = Math.min(wait * 2, 30_000);
    }
  })();
  return () => {
    stopped = true;
    control?.abort();
  };
}

function listenDoc(ref: any, next: (s: any) => void, error: (e: Error) => void) {
  let seen: string | null = null;
  return live(
    { path: ref.path },
    (event) => {
      const version = `${event.doc.exists}:${event.doc.v}`;
      if (version === seen) return;
      seen = version;
      next(docSnap(ref.firestore, event.doc));
    },
    error
  );
}

function listenQuery(q: any, next: (s: any) => void, error: (e: Error) => void) {
  let shown: { snap: any; v?: string }[] | null = null;
  return live(
    { query: queryJson(specOf(q)!) },
    (event, first) => {
      // the list as the server has it now: the first answer of a stream is
      // complete, later ones only say what changed
      const before = shown ?? [];
      const slots: ({ snap: any; v?: string } | undefined)[] = new Array(event.size).fill(undefined);
      const changed = new Set<string>();
      for (const change of event.changes) {
        changed.add(change.doc.path);
        if (change.type !== "removed") slots[change.newIndex] = { snap: docSnap(q.firestore, change.doc), v: change.doc.v };
      }
      if (!first) {
        const kept = before.filter((e) => !changed.has(e.snap.ref.path));
        let k = 0;
        for (let i = 0; i < slots.length; i++) if (!slots[i] && k < kept.length) slots[i] = kept[k++];
      }
      const now = slots.filter((e): e is { snap: any; v?: string } => !!e);
      const oldAt = new Map(before.map((e, i) => [e.snap.ref.path, i] as const));
      const present = new Set(now.map((e) => e.snap.ref.path));
      const difference: any[] = [];
      before.forEach((e, i) => {
        if (!present.has(e.snap.ref.path)) difference.push({ type: "removed", doc: e.snap, oldIndex: i, newIndex: -1 });
      });
      now.forEach((e, i) => {
        const was = oldAt.get(e.snap.ref.path);
        if (was === undefined) difference.push({ type: "added", doc: e.snap, oldIndex: -1, newIndex: i });
        else if (before[was].v !== e.v) difference.push({ type: "modified", doc: e.snap, oldIndex: was, newIndex: i });
      });
      if (shown !== null && !difference.length) return;
      shown = now;
      next(querySnap(now.map((e) => e.snap), difference));
    },
    error
  );
}

export const onSnapshot = ((target: any, ...rest: any[]) => {
  if (!onVps(target)) return (fs.onSnapshot as any)(target, ...rest);
  // (options such as includeMetadataChanges mean nothing on the VPS)
  const args = rest[0] && typeof rest[0] === "object" && !rest[0].next && !rest[0].error ? rest.slice(1) : rest;
  const observer = typeof args[0] === "function" ? { next: args[0], error: args[1] } : args[0] || {};
  const next = (s: any) => observer.next?.(s);
  const error = (e: Error) => (observer.error ? observer.error(e) : console.error("Uncaught error in snapshot listener:", e));
  return target.type === "document" ? listenDoc(target, next, error) : listenQuery(target, next, error);
}) as unknown as typeof fs.onSnapshot;

// ---------------------------------------------------------------- writing
type Wire = { type: "set" | "update" | "delete"; path: string; data?: unknown; merge?: boolean; mergeFields?: string[]; fields?: unknown[] };

function setWire(ref: any, data: unknown, options?: any): Wire {
  const wire: Wire = { type: "set", path: ref.path, data: encode(data) };
  if (options?.merge) wire.merge = true;
  if (options?.mergeFields) wire.mergeFields = options.mergeFields.map(wireField);
  return wire;
}

function updateWire(ref: any, args: any[]): Wire {
  if (args.length === 1) return { type: "update", path: ref.path, data: encode(args[0]) };
  const fields: unknown[] = [];
  for (let i = 0; i < args.length; i += 2) fields.push([wireField(args[i]), encode(args[i + 1])]);
  return { type: "update", path: ref.path, fields };
}

// writes leave the browser in the order they were made
let chain: Promise<unknown> = Promise.resolve();
function commit(writes: Wire[]): Promise<void> {
  const done = chain.catch(() => {}).then(() => post("commit", { writes }));
  chain = done;
  return done.then(() => {});
}

export const setDoc = (async (ref: any, ...rest: any[]) =>
  onVps(ref) ? commit([setWire(ref, rest[0], rest[1])]) : (fs.setDoc as any)(ref, ...rest)) as unknown as typeof fs.setDoc;

export const updateDoc = (async (ref: any, ...args: any[]) =>
  onVps(ref) ? commit([updateWire(ref, args)]) : (fs.updateDoc as any)(ref, ...args)) as unknown as typeof fs.updateDoc;

export const deleteDoc = (async (ref: any) =>
  onVps(ref) ? commit([{ type: "delete", path: ref.path }]) : fs.deleteDoc(ref)) as unknown as typeof fs.deleteDoc;

export const addDoc = (async (coll: any, data: any) => {
  if (!onVps(coll)) return fs.addDoc(coll, data);
  const ref = fs.doc(coll); // only makes the new id, writes nothing
  await commit([setWire(ref, data)]);
  return ref;
}) as unknown as typeof fs.addDoc;

export const writeBatch = ((db: fs.Firestore) => {
  const real = fs.writeBatch(db);
  if (!vps.size) return real;
  const mine: Wire[] = [];
  let others = 0;
  const batch: any = {
    set(ref: any, ...rest: any[]) {
      if (onVps(ref)) mine.push(setWire(ref, rest[0], rest[1]));
      else {
        others++;
        (real.set as any)(ref, ...rest);
      }
      return batch;
    },
    update(ref: any, ...args: any[]) {
      if (onVps(ref)) mine.push(updateWire(ref, args));
      else {
        others++;
        (real.update as any)(ref, ...args);
      }
      return batch;
    },
    delete(ref: any) {
      if (onVps(ref)) mine.push({ type: "delete", path: ref.path });
      else {
        others++;
        real.delete(ref);
      }
      return batch;
    },
    async commit() {
      if (others) await real.commit();
      if (mine.length) await commit(mine);
    },
  };
  return batch as unknown as fs.WriteBatch;
}) as unknown as typeof fs.writeBatch;

// ---------------------------------------------------------------- transactions
class Probe {
  constructor(readonly key: string) {}
}
const probe = (ref: any): never => {
  throw new Probe(keyOf(ref.path));
};

export const runTransaction = (async (db: fs.Firestore, update: (tx: any) => Promise<any>, options?: fs.TransactionOptions) => {
  if (!vps.size) return fs.runTransaction(db, update, options);
  // where are its documents? look at the first one it asks for
  let key: string | null = null;
  try {
    await update({ get: probe, set: probe, update: probe, delete: probe });
  } catch (e) {
    if (!(e instanceof Probe)) throw e;
    key = e.key;
  }
  if (key === null || !moved(key)) return fs.runTransaction(db, update, options);

  for (let attempt = 1; ; attempt++) {
    const reads: { path: string; v: string | null }[] = [];
    const writes: Wire[] = [];
    const tx: any = {
      async get(ref: any) {
        if (writes.length) throw new CloudError("invalid-argument", "Firestore transactions require all reads to be executed before all writes.");
        const wire: WireDoc = (await post("get", { paths: [ref.path] })).docs[0];
        reads.push({ path: ref.path, v: wire.exists ? wire.v! : null });
        return docSnap(db, wire);
      },
      set(ref: any, data: unknown, setOptions?: unknown) {
        writes.push(setWire(ref, data, setOptions));
        return tx;
      },
      update(ref: any, ...args: any[]) {
        writes.push(updateWire(ref, args));
        return tx;
      },
      delete(ref: any) {
        writes.push({ type: "delete", path: ref.path });
        return tx;
      },
    };
    const result = await update(tx);
    try {
      await post("commit", { writes, reads });
      return result;
    } catch (e) {
      // someone changed what we read: read it again
      if ((e as CloudError).code !== "aborted" || attempt >= 5) throw e;
      await new Promise((resolve) => setTimeout(resolve, 50 * attempt));
    }
  }
}) as unknown as typeof fs.runTransaction;

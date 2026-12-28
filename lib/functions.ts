// ☁️ Server calls with the same name as "firebase/functions". A browser logged in
// with Firebase calls through Firebase's own library, exactly as before; one
// logged in on miGlife's server sends the same request with our token.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { httpsCallable as firebaseCallable, type Functions, type HttpsCallableOptions } from "firebase/functions";
import { API_VPS_URL, auth } from "./firebase";

export function httpsCallable<RequestData = unknown, ResponseData = unknown>(
  functions: Functions,
  name: string,
  options?: HttpsCallableOptions
) {
  return async (data?: RequestData | null): Promise<{ data: ResponseData }> => {
    if (!auth.onServer) return firebaseCallable<RequestData, ResponseData>(functions, name, options)(data);
    return { data: (await send(name, data, options?.timeout ?? 70_000)) as ResponseData };
  };
}

function callError(code: string, message: string, details?: unknown) {
  return Object.assign(new Error(message), { name: "FirebaseError", code: `functions/${code}`, details });
}

const codeOf = (status: number) =>
  ({ 400: "invalid-argument", 401: "unauthenticated", 403: "permission-denied", 404: "not-found", 409: "aborted", 429: "resource-exhausted", 501: "unimplemented", 503: "unavailable", 504: "deadline-exceeded" })[status] || "internal";

async function send(name: string, data: unknown, timeout: number): Promise<unknown> {
  let fresh = false;
  for (;;) {
    const token = await auth.currentUser?.getIdToken(fresh).catch(() => undefined);
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), timeout);
    let res: Response;
    let json: any;
    try {
      res = await fetch(`${API_VPS_URL}/${name}`, {
        method: "POST",
        headers: token ? { "Content-Type": "application/json", Authorization: `Bearer ${token}` } : { "Content-Type": "application/json" },
        body: JSON.stringify({ data: encode(data) }),
        signal: stop.signal,
      });
      json = await res.json().catch(() => null);
    } catch {
      const code = stop.signal.aborted ? "deadline-exceeded" : "internal";
      throw callError(code, code);
    } finally {
      clearTimeout(timer);
    }
    if (!res.ok || json?.error) {
      const code = json?.error?.status ? String(json.error.status).toLowerCase().replace(/_/g, "-") : codeOf(res.status);
      const message = String(json?.error?.message || code);
      if (res.status === 401 && !fresh && message.includes("login has expired")) {
        fresh = true; // the token had run out: once more with a new one
        continue;
      }
      throw callError(code, message, decode(json?.error?.details));
    }
    if (!json || !("result" in json || "data" in json)) throw callError("internal", "Response is missing data field.");
    return decode("result" in json ? json.result : json.data);
  }
}

// the same wire form as Firebase's library
function encode(value: unknown): unknown {
  if (value === undefined || value === null) return null;
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string" || typeof value === "boolean") return value;
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(encode);
  return Object.fromEntries(Object.entries(value as Record<string, unknown>).map(([k, v]) => [k, encode(v)]));
}

function decode(value: any): any {
  if (value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map(decode);
  const type = String(value["@type"] || "");
  if (type.endsWith("Int64Value") || type.endsWith("UInt64Value")) return Number(value.value);
  return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, decode(v)]));
}

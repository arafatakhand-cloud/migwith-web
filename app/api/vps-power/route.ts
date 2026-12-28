// 🔌 Restart the VPS through DigitalOcean, from Vercel: it needs neither the VPS
// nor Firebase, so it works when the VPS answers nothing (nobody can even log in
// then, so this has its own password). Settings in Vercel → Environment Variables:
//   DO_API_TOKEN          DigitalOcean token (droplet: read + update)
//   VPS_RESTART_PASSWORD  at least 12 characters, only miGlife knows it
// Optional: DO_DROPLET_ID, or VPS_PUBLIC_IP.
import { createHash, timingSafeEqual } from "node:crypto";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DO_API = "https://api.digitalocean.com/v2";
const GAP_MS = 10 * 60_000;
const MIN_PASSWORD = 12;
const POWER = ["reboot", "power_cycle", "power_on"];

/* eslint-disable @typescript-eslint/no-explicit-any */
class Refused extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

const reply = (status: number, body: unknown) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
const sha = (t: string) => createHash("sha256").update(t).digest();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// wrong passwords per network in 15 minutes (each server copy counts its own)
const wrong = new Map<string, number[]>();

async function checkPassword(given: string, ip: string) {
  const real = String(process.env.VPS_RESTART_PASSWORD || "").trim();
  if (real.length < MIN_PASSWORD) throw new Refused(503, `Not set up yet: add VPS_RESTART_PASSWORD (${MIN_PASSWORD}+ characters) in Vercel.`);
  const recent = (wrong.get(ip) || []).filter((t) => t > Date.now() - 15 * 60_000);
  if (recent.length >= 5) throw new Refused(429, "Too many wrong tries. Wait 15 minutes.");
  if (timingSafeEqual(sha(given), sha(real))) return;
  if (wrong.size > 5000) wrong.clear();
  wrong.set(ip, [...recent, Date.now()]);
  await sleep(1500); // slows down guessing
  throw new Refused(401, "Wrong restart password.");
}

async function digitalOcean(path: string, body?: unknown): Promise<any> {
  const token = String(process.env.DO_API_TOKEN || "").trim();
  if (!token) throw new Refused(503, "Not set up yet: add DO_API_TOKEN in Vercel.");
  const r = await fetch(`${DO_API}${path}`, {
    method: body ? "POST" : "GET",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(8_000),
    cache: "no-store",
  });
  const json: any = await r.json().catch(() => ({}));
  if (r.ok) return json;
  if (r.status === 401) throw new Refused(502, "DigitalOcean refused the token (expired or wrong). Make a new one.");
  if (r.status === 403) throw new Refused(502, "The DigitalOcean token is not allowed to do this (it needs droplet read + update).");
  throw new Refused(502, String(json?.message || `DigitalOcean answered ${r.status}`).slice(0, 200));
}

async function findDroplet() {
  const id = String(process.env.DO_DROPLET_ID || "").trim();
  if (/^\d+$/.test(id)) return (await digitalOcean(`/droplets/${id}`)).droplet;
  const ip = String(process.env.VPS_PUBLIC_IP || "168.144.180.48").trim();
  const list = await digitalOcean("/droplets?per_page=200");
  const found = (list.droplets || []).find((d: any) => (d.networks?.v4 || []).some((n: any) => n.ip_address === ip));
  if (!found) throw new Refused(404, `No droplet with the IP ${ip} in this DigitalOcean account.`);
  return found;
}

/** The newest restart DigitalOcean itself remembers, whoever asked for it. */
async function lastPower(id: number) {
  const { actions } = await digitalOcean(`/droplets/${id}/actions?per_page=50`);
  const newest = (actions || [])
    .filter((a: any) => POWER.includes(a.type))
    .map((a: any) => ({ action: String(a.type), at: Date.parse(a.started_at) || 0 }))
    .sort((a: { at: number }, b: { at: number }) => b.at - a.at)[0];
  return (newest as { action: string; at: number } | undefined) || null;
}

export async function POST(request: Request) {
  try {
    const data: any = await request.json().catch(() => null);
    const ip = String(request.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown";
    await checkPassword(String(data?.password || "").trim(), ip);

    const action = String(data?.action || "status");
    if (action !== "status" && action !== "reboot" && action !== "power_cycle") throw new Refused(400, "Unknown action.");
    const d = await findDroplet();
    const last = await lastPower(d.id);
    const info = {
      name: String(d.name || ""),
      status: String(d.status || "unknown"), // active · off · new · archive
      memoryMb: Number(d.memory || 0),
      vcpus: Number(d.vcpus || 0),
      last,
    };
    if (action === "status") return reply(200, info);

    if (last && Date.now() - last.at < GAP_MS) {
      throw new Refused(429, `The VPS was just restarted. Wait ${Math.ceil((GAP_MS - (Date.now() - last.at)) / 60000)} min.`);
    }
    // reboot needs a running machine; a machine that is off is powered on instead
    const type = d.status === "off" ? "power_on" : action;
    await digitalOcean(`/droplets/${d.id}/actions`, { type });
    return reply(200, { ...info, sent: type, last: { action: type, at: Date.now() } });
  } catch (e) {
    if (e instanceof Refused) return reply(e.status, { error: e.message });
    console.error("vps-power", e);
    return reply(502, { error: "Could not reach DigitalOcean. Try again." });
  }
}

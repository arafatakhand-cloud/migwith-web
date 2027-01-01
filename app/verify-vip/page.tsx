"use client";

// ✔👑 Verification & VIP (like the app's VerifyVip.kt, miglife 2026-12-09) — from Discover →
// COMMUNITY. 2027-01-01: nobody applies any more. miglife (or a founder with the "verified" /
// "vip" permission) approves last month's Top 3 from the "Last month" list.
// Everything goes through the callable "verifyVipRequest".

import { useCallback, useEffect, useState } from "react";
import { httpsCallable } from "../../lib/functions";
import { functions } from "../../lib/firebase";
import { useRequireLogin } from "../../lib/useRequireLogin";
import { PageShell } from "../_components/PageShell";
import { PeachHeader, peachColors } from "../_components/DiscoverPeach";
import { useDarkTheme } from "../_components/SideMenuQ";

type Check = { key: string; label: string; have: number; need: number; ok: boolean };
type Gate = { ok: boolean; checks: Check[] };
type Points = {
  month: string; points: number; activeDays: number; coinsSpent: number; today: number;
  bySource: Record<string, number>; activeMap: Record<string, boolean>;
  verified: Gate; vip: Gate; rules: Record<string, string>;
  // 🏆 Top 3 (Admin, Staff and Founder are not ranked)
  staff?: boolean; ptsRank?: number; coinRank?: number; ptsThird?: number; coinsThird?: number;
  topPoints?: Top[]; topCoins?: Top[];
};
// "uid" and "done" come only to who may approve
type Top = { rank: number; username: string; value: number; unit: string; uid?: string; done?: boolean };
type Last = { month: string; topPoints?: Top[]; topCoins?: Top[] };
type Req = { id: string; username: string; type: string; status: string; reason: string; createdAtMs: number };
const call = httpsCallable<Record<string, unknown>, Record<string, unknown>>(functions, "verifyVipRequest");
const rows = (raw: unknown): Req[] =>
  (Array.isArray(raw) ? raw : []).map((m: Record<string, unknown>) => ({
    id: String(m.id || ""), username: String(m.username || ""), type: String(m.type || ""),
    status: String(m.status || ""), reason: String(m.reason || ""), createdAtMs: Number(m.createdAtMs || 0),
  }));
const when = (ms: number) =>
  ms > 0 ? new Date(ms).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true }).replace(",", " ·") : "";
const typeLabel = (t: string) => (t === "vip" ? "VIP" : "Verification");
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const monthName = (m: string) => MONTHS[Number(m.slice(-2)) - 1] || "Last month";
const errText = (e: unknown) => (e as { message?: string })?.message || "Something went wrong. Try again.";

const BLUE = "#1D9BF0", ORANGE = "#F2711C", GREEN = "#0F8A55", GREEN_BG = "#E7F8EF", RED = "#D32F2F", RED_BG = "#FDECEC", PENDING_BG = "#FFF1E4", LABEL = "#8A5A38";

export default function VerifyVipPage() {
  const ready = useRequireLogin();
  const c = peachColors(useDarkTheme());
  const [loading, setLoading] = useState(true);
  const [verified, setVerified] = useState(false);
  const [vipUntil, setVipUntil] = useState(0);
  const [mine, setMine] = useState<Req[]>([]);
  const [canReview, setCanReview] = useState(false);
  const [pending, setPending] = useState<Req[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ text: string; error: boolean } | null>(null);
  // 🏅 2026-12-09: this month's points (server) and what each request still needs
  const [points, setPoints] = useState<Points | null>(null);
  const [showRules, setShowRules] = useState(false);
  const [last, setLast] = useState<Last | null>(null);

  const reload = useCallback(async () => {
    let review = false;
    try {
      const r = (await call({ action: "mine" })).data || {};
      setVerified(r.verified === true);
      setVipUntil(Number(r.vipUntil || 0));
      setMine(rows(r.requests));
      review = r.canReview === true;
      setPoints((r.points as Points) || null);
      setLast((r.last as Last) || null);
      setCanReview(review);
    } catch (e) {
      setMsg({ text: errText(e), error: true });
    }
    if (review) {
      try {
        setPending(rows((await call({ action: "list" })).data?.requests));
      } catch {
        /* the list stays as it was */
      }
    }
    setLoading(false);
  }, []);
  useEffect(() => {
    if (ready) reload();
  }, [ready, reload]);

  // one winner (type + uid), or every winner still waiting (no arguments)
  const grant = async (type?: string, uid?: string) => {
    if (busy) return;
    setBusy(uid ? `${type}:${uid}` : "all");
    setMsg(null);
    try {
      const r = (await call(uid ? { action: "grant", type, uid } : { action: "grantAll" })).data || {};
      const n = Number(r.count || 0);
      setMsg({ text: n > 0 ? `✅ ${n} approved` : "Already approved.", error: false });
    } catch (e) {
      setMsg({ text: errText(e), error: true });
    }
    await reload();
    setBusy(null);
  };
  const review = async (r: Req, approve: boolean) => {
    if (busy) return;
    setBusy(r.id);
    setMsg(null);
    try {
      await call({ action: approve ? "approve" : "reject", id: r.id });
      setMsg({ text: approve ? `✅ ${r.username} · ${typeLabel(r.type)} approved` : `${r.username} · ${typeLabel(r.type)} rejected`, error: false });
    } catch (e) {
      setMsg({ text: errText(e), error: true });
    }
    await reload();
    setBusy(null);
  };

  const vipOn = vipUntil > Date.now();

  type Btn = { kind: "plain" | "done"; text: string };
  const vBtn: Btn = loading
    ? { kind: "plain", text: "Loading…" }
    : verified
      ? { kind: "done", text: "✔ You are verified" }
      : { kind: "plain", text: "Top 3 in points win it" };
  const pBtn: Btn = loading
    ? { kind: "plain", text: "Loading…" }
    : vipOn
      ? { kind: "done", text: `👑 VIP until ${when(vipUntil).split(" ·")[0]}` }
      : { kind: "plain", text: "Top 3 in coins spent win it" };

  const Card = ({ seal, title, text, btn }: { seal: React.ReactNode; title: string; text: string; btn: Btn }) => (
    <div className="mx-4 mt-3.5 rounded-[20px] p-4" style={{ background: c.card, boxShadow: c.shadow }}>
      <div className="flex gap-3.5">
        <span className="h-[50px] w-[50px] shrink-0">{seal}</span>
        <div className="min-w-0 flex-1">
          <p className="text-[17px] font-extrabold" style={{ color: c.ink }}>{title}</p>
          <p className="mt-1 text-[13px]" style={{ color: c.muted }}>{text}</p>
        </div>
      </div>
      <div className="mt-3.5">
        <span className="inline-block rounded-3xl px-[18px] py-[11px] text-[14.5px] font-bold" style={btn.kind === "done" ? { background: GREEN_BG, color: GREEN } : { background: PENDING_BG, color: LABEL }}>
          {btn.text}
        </span>
      </div>
    </div>
  );
  const Section = ({ text }: { text: string }) => (
    <p className="pb-2 pl-[18px] pt-[22px] text-[13px] font-bold tracking-[1.5px]" style={{ color: LABEL }}>{text}</p>
  );
  const Chip = ({ status }: { status: string }) => {
    const [fg, bg] = status === "approved" ? [GREEN, GREEN_BG] : status === "rejected" ? [RED, RED_BG] : [LABEL, PENDING_BG];
    return <span className="rounded-xl px-2.5 py-1 text-[12px] font-bold" style={{ color: fg, background: bg }}>{status}</span>;
  };

  return (
    <PageShell light>
      <div className="min-h-dvh pb-6" style={{ background: c.bg }}>
        <PeachHeader title="Verification & VIP" subtitle="Every month the Top 3 win" />
        <div className="mx-auto max-w-2xl">
          {points && (
            <PointsCard p={points} last={last} busy={busy} onGrant={grant} showRules={showRules} onToggle={() => setShowRules((v) => !v)} card={c.card} shadow={c.shadow} ink={c.ink} />
          )}
          {msg && <p className="px-5 pt-3 text-[13px] font-semibold" style={{ color: msg.error ? RED : GREEN }}>{msg.text}</p>}
          <Card seal={<Seal color={BLUE} check />} title="Profile verification" text="For each month's Top 3 in points. The blue tick shows next to your name across the app." btn={vBtn} />
          <Card seal={<Seal color={ORANGE} />} title="VIP membership" text="For each month's Top 3 in coins spent. The purple 👑 VIP badge shows next to your name for 30 days." btn={pBtn} />

          {mine.length > 0 && (
            <>
              <Section text="YOUR HISTORY" />
              <div className="mx-4 divide-y rounded-[18px]" style={{ background: c.card, boxShadow: c.shadow, borderColor: "#FBEADC" }}>
                {mine.map((r) => (
                  <div key={r.id} className="flex items-center gap-2 px-3.5 py-[11px]">
                    <div className="min-w-0 flex-1">
                      <p className="text-[14.5px] font-bold" style={{ color: c.ink }}>{typeLabel(r.type)}</p>
                      <p className="line-clamp-2 text-[11.5px]" style={{ color: LABEL }}>{when(r.createdAtMs)}{r.reason ? ` · ${r.reason}` : ""}</p>
                    </div>
                    <Chip status={r.status} />
                  </div>
                ))}
              </div>
            </>
          )}

          {canReview && pending.length > 0 && (
            <>
              <Section text={`👑 FOUNDER · PENDING (${pending.length})`} />
              <div className="mx-4 rounded-[18px] py-0.5" style={{ background: "#FFF6EE", border: "1.5px solid #F2C39E" }}>
                {pending.map((r, i) => (
                  <div key={r.id} className="flex items-center gap-1.5 px-3 py-2.5" style={i > 0 ? { borderTop: "1px solid #FBEADC" } : undefined}>
                    <div className="min-w-0 flex-1">
                      <p data-notranslate className="truncate text-[14.5px] font-bold" style={{ color: "#2B1406" }}>{r.username}</p>
                      <p className="truncate text-[11.5px]" style={{ color: LABEL }}>{typeLabel(r.type)} · {when(r.createdAtMs)}</p>
                    </div>
                    <button type="button" disabled={!!busy} onClick={() => review(r, true)} className="rounded-[14px] px-[11px] py-[7px] text-[12.5px] font-bold text-white disabled:opacity-50" style={{ background: "#10B981" }}>
                      Approve
                    </button>
                    <button type="button" disabled={!!busy} onClick={() => review(r, false)} className="rounded-[14px] px-[11px] py-[7px] text-[12.5px] font-bold disabled:opacity-50" style={{ background: RED_BG, color: RED }}>
                      Reject
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </PageShell>
  );
}

/** a scalloped seal: blue with a white tick, or orange with "VIP" */
function Seal({ color, check }: { color: string; check?: boolean }) {
  const pts = Array.from({ length: 24 }, (_, i) => {
    const a = (Math.PI * 2 * i) / 24 - Math.PI / 2;
    const r = i % 2 === 0 ? 24 : 24 * 0.84;
    return `${24 + r * Math.cos(a)},${24 + r * Math.sin(a)}`;
  }).join(" ");
  return (
    <svg viewBox="0 0 48 48" className="h-full w-full" aria-hidden>
      <polygon points={pts} fill={color} />
      {check ? (
        <path d="M15 24.5 L21 30.5 L33 18.5" fill="none" stroke="#fff" strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round" />
      ) : (
        <text x="24" y="29.5" textAnchor="middle" fontSize="15" fontWeight="900" fill="#2B1406">VIP</text>
      )}
    </svg>
  );
}

/** 🏅 this month's points and Top 3 · "Last month": the winners to approve · "How do I earn points?" */
function PointsCard({ p, last, busy, onGrant, showRules, onToggle, card, shadow, ink }: {
  p: Points; last: Last | null; busy: string | null; onGrant: (type?: string, uid?: string) => void;
  showRules: boolean; onToggle: () => void; card: string; shadow: string; ink: string;
}) {
  const [showLast, setShowLast] = useState(false);
  // 🏆 the ring runs to the 3rd place (full once you are in the Top 3)
  const ptsRank = p.ptsRank || 0;
  const vNeed = Math.max(1, p.ptsThird || 0);
  const inTop = (r: number) => r >= 1 && r <= 3;
  const frac = inTop(ptsRank) ? 1 : Math.min(1, p.points / vNeed);
  const Top3 = ({ title, list, type, empty = "Nobody yet this month" }: { title: string; list?: Top[]; type?: string; empty?: string }) => (
    <div className="mt-2">
      <p className="text-[12.5px] font-bold" style={{ color: LABEL }}>{title}</p>
      {!list || list.length === 0 ? (
        <p className="py-1 text-[12px]" style={{ color: "#6E4122" }}>{empty}</p>
      ) : (
        list.map((t) => (
          <div key={t.rank} className="flex items-center gap-2 py-[3px] text-[13px]">
            <span>{t.rank === 1 ? "🥇" : t.rank === 2 ? "🥈" : "🥉"}</span>
            <span className="min-w-0 flex-1 truncate font-bold" style={{ color: ink }}>{t.username}</span>
            <span className="whitespace-nowrap text-[12px] font-bold" style={{ color: "#6E4122" }}>
              {t.value.toLocaleString("en-US")} {t.unit === "coins" ? "coins" : "pts"}
            </span>
            {t.uid &&
              (t.done ? (
                <span className="shrink-0 rounded-[14px] px-[11px] py-[6px] text-[12px] font-bold" style={{ background: GREEN_BG, color: GREEN }}>✔ Approved</span>
              ) : (
                <button type="button" disabled={!!busy} onClick={() => onGrant(type, t.uid)} className="shrink-0 rounded-[14px] px-[11px] py-[6px] text-[12px] font-bold text-white disabled:opacity-50" style={{ background: "#10B981" }}>
                  {busy === `${type}:${t.uid}` ? "…" : "Approve"}
                </button>
              ))}
          </div>
        ))
      )}
    </div>
  );
  const R = 46, C = 2 * Math.PI * R;
  const now = new Date(Date.now() + 6 * 3600_000);
  const days = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0)).getUTCDate();
  const tabs = last && (
    <div className="mb-2.5 grid grid-cols-2 rounded-xl p-1" style={{ background: PENDING_BG }}>
      {["This month", "🏆 Last month"].map((label, i) => (
        <button key={label} type="button" onClick={() => setShowLast(i === 1)} className="rounded-[9px] py-2 text-[12.5px] font-bold" style={(i === 1) === showLast ? { background: "#2B1406", color: "#fff" } : { color: LABEL }}>
          {label}
        </button>
      ))}
    </div>
  );
  if (showLast && last) {
    const waiting = [...(last.topPoints || []), ...(last.topCoins || [])].some((t) => t.done === false);
    return (
      <div className="mx-4 mt-3.5 rounded-[20px] p-4" style={{ background: card, boxShadow: shadow }}>
        {tabs}
        <p className="text-center text-[11.5px]" style={{ color: LABEL }}>Winners of {monthName(last.month)} {last.month.slice(0, 4)}</p>
        <Top3 title="🏆 Top 3 · points (✔ blue tick)" list={last.topPoints} type="verified" empty="Nobody" />
        <Top3 title="👑 Top 3 · coins spent (VIP 30 days)" list={last.topCoins} type="vip" empty="Nobody" />
        {waiting && (
          <button type="button" disabled={!!busy} onClick={() => onGrant()} className="mt-2.5 w-full rounded-xl py-2.5 text-[13.5px] font-extrabold text-white disabled:opacity-50" style={{ background: "#10B981" }}>
            {busy === "all" ? "Approving…" : "✔ Approve all"}
          </button>
        )}
      </div>
    );
  }
  return (
    <div className="mx-4 mt-3.5 rounded-[20px] p-4" style={{ background: card, boxShadow: shadow }}>
      {tabs}
      <div className="relative mx-auto h-[120px] w-[120px]">
        <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90" aria-hidden>
          <circle cx="60" cy="60" r={R} fill="none" stroke="#F6E3D3" strokeWidth="14" />
          <circle cx="60" cy="60" r={R} fill="none" stroke={BLUE} strokeWidth="14" strokeLinecap="round" strokeDasharray={`${C * frac} ${C}`} />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-[22px] font-black" style={{ color: ink }}>{p.points.toLocaleString("en-US")}</span>
          <span className="text-[11px]" style={{ color: "#6E4122" }}>
            {p.staff ? "not ranked" : inTop(ptsRank) ? `pts · #${ptsRank} 🏆` : ptsRank > 0 ? `pts · #${ptsRank}` : "pts"}
          </span>
        </div>
      </div>
      <p className="mt-1.5 text-center text-[11.5px]" style={{ color: LABEL }}>{p.month} · today +{p.today} · resets on the 1st</p>
      <Top3 title="🏆 Top 3 · points (✔ blue tick)" list={p.topPoints} />
      <Top3 title="👑 Top 3 · coins spent (VIP)" list={p.topCoins} />
      <p className="mt-2.5 rounded-[10px] px-2.5 py-2 text-[11.5px]" style={{ background: PENDING_BG, color: "#6E4122" }}>
        🎁 No need to apply. At the end of the month miGlife approves the winners.
      </p>
      <button type="button" onClick={onToggle} className="mt-2.5 w-full rounded-[14px] py-2.5 text-[13.5px] font-bold" style={{ background: PENDING_BG, color: LABEL }}>
        {showRules ? "▲ Hide" : "❓ How do I earn points?"}
      </button>
      {showRules && (
        <div className="mt-2">
          {["chat", "min", "gift", "game", "active", "penalty", "max"].map((k) =>
            p.rules[k] ? (
              <p key={k} className={`py-[3px] text-[12.5px] ${k === "max" ? "font-bold" : ""}`} style={{ color: k === "penalty" ? RED : ink }}>{p.rules[k]}</p>
            ) : null
          )}
          <p className="mt-1.5 text-[11.5px]" style={{ color: "#6E4122" }}>
            This month: 💬 {p.bySource.chat || 0} · ⏱ {p.bySource.min || 0} · 🎁 {p.bySource.gift || 0} · 🎮 {p.bySource.game || 0} · 🔥 {p.bySource.active || 0}
            {(p.bySource.penalty || 0) < 0 ? ` · ${p.bySource.penalty}` : ""}
          </p>
          <p className="mt-2 text-[13.5px] font-bold" style={{ color: ink }}>🔥 Active days · {p.activeDays}</p>
          <div className="mt-1.5 grid grid-cols-10 gap-1">
            {Array.from({ length: days }, (_, i) => String(i + 1).padStart(2, "0")).map((d) => (
              <span key={d} className="h-4 rounded" style={{ background: p.activeMap[d] ? ORANGE : "#F6E3D3" }} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

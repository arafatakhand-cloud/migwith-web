"use client";

import { StaffMfaTargetDialog } from "../../_components/StaffMfa";
import { useEffect, useState } from "react";
import { httpsCallable } from "../../../lib/functions";
import { functions } from "../../../lib/firebase";
import { FOUNDER_PERMS, FOUNDER_PERM_GROUPS, useFounderPerms } from "../../../lib/founder";
import { FounderShell, card, input } from "../_Shell";

// 👥 Founders (migwith only), like the app: add a founder with permissions,
// change their permissions, remove them — all through manageFounder.

const manageFounder = httpsCallable<Record<string, unknown>, Record<string, any>>(functions, "manageFounder");

type Founder = { uid: string; username: string; perms: string[]; addedAt: number | null; role?: string };

// 🧰 2026-11-26: every Secret tool, in the Secret page's groups. One switch per group
// turns the whole group on / off; "Give all" / "Remove all" do every tool at once.
function PermList({ selected, onToggle, onReplace }: { selected: Set<string>; onToggle: (p: string) => void; onReplace?: (s: Set<string>) => void }) {
  const label = Object.fromEntries(FOUNDER_PERMS);
  const grouped = new Set(FOUNDER_PERM_GROUPS.flatMap(([, ps]) => ps));
  const groups: [string, string[]][] = [...FOUNDER_PERM_GROUPS, ["Other", FOUNDER_PERMS.map(([p]) => p).filter((p) => !grouped.has(p))]];
  const total = FOUNDER_PERMS.length;
  const on = FOUNDER_PERMS.filter(([p]) => selected.has(p)).length;
  const setGroup = (ps: string[], turnOn: boolean) => {
    if (!onReplace) return ps.forEach((p) => selected.has(p) !== turnOn && onToggle(p));
    const n = new Set(selected);
    ps.forEach((p) => (turnOn ? n.add(p) : n.delete(p)));
    onReplace(n);
  };
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <button type="button" onClick={() => setGroup(FOUNDER_PERMS.map(([p]) => p), true)} className="flex-1 rounded-xl bg-[#0B1F3A] py-2 text-[12.5px] font-extrabold text-white">
          ✓ Give all tools
        </button>
        <button type="button" onClick={() => setGroup(FOUNDER_PERMS.map(([p]) => p), false)} className="flex-1 rounded-xl bg-[#E9EEF6] py-2 text-[12.5px] font-extrabold text-[#334155]">
          ✕ Remove all
        </button>
      </div>
      <p className="text-[12px] text-[#6B7A99]">
        <b className="text-[#1D4ED8]">{on}</b> of {total} tools on
      </p>
      {groups
        .filter(([, ps]) => ps.length > 0)
        .map(([g, ps]) => {
          const n = ps.filter((p) => selected.has(p)).length;
          const all = n === ps.length;
          return (
            <div key={g} className="border-t border-[#E3E9F2] pt-2">
              <div className="mb-1.5 flex items-center gap-2">
                <p className="flex-1 text-[13.5px] font-bold">{g}</p>
                <span className="rounded-full bg-white px-2 text-[11px] font-extrabold text-[#6B7A99]">
                  {n}/{ps.length}
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={all}
                  aria-label={`All of ${g}`}
                  onClick={() => setGroup(ps, !all)}
                  className={`relative h-5 w-9 rounded-full transition ${all ? "bg-[#16A34A]" : "bg-[#CBD5E1]"}`}
                >
                  <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all ${all ? "left-[18px]" : "left-0.5"}`} />
                </button>
                <span className="text-[11px] font-bold text-[#6B7A99]">All</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {ps.map((p) => {
                  const has = selected.has(p);
                  return (
                    <button
                      key={p}
                      type="button"
                      aria-pressed={has}
                      onClick={() => onToggle(p)}
                      className={`rounded-full border-[1.5px] px-2.5 py-1 text-[12px] font-bold ${has ? "border-[#BFD0FF] bg-[#E8F0FF] text-[#1D4ED8]" : "border-transparent bg-white text-[#5B6478]"}`}
                    >
                      {has ? "✓ " : ""}
                      {label[p] || p}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
    </div>
  );
}

// 👥 TEAM (miglife 2026-12-12, B + C): Founder → Admin → Staff, each a group you open to see
// its names; tap a name → that one person's page (role, tools, remove). Search finds anyone.
const KINDS = [
  { key: "founder", label: "Founders", one: "founder", icon: "👑", bg: "#FFF1C9", tint: "#D97706" },
  { key: "admin", label: "Admins", one: "admin", icon: "⚙️", bg: "#DDE9FB", tint: "#2563EB" },
  { key: "staff", label: "Staff", one: "staff", icon: "🛠", bg: "#DDF3E4", tint: "#0F9D58" },
] as const;
type Kind = (typeof KINDS)[number]["key"];
const AV_COLORS = ["#2563EB", "#7C3AED", "#0F9D58", "#E11D48", "#D97706", "#0EA5E9", "#9333EA"];
const avColor = (n: string) => AV_COLORS[[...n].reduce((a, c) => a + c.charCodeAt(0), 0) % AV_COLORS.length];
const addedText = (ms: number | null) => (ms ? `Added ${new Date(ms).toLocaleString(undefined, { day: "numeric", month: "short" })}` : "");

function PersonRow({ p, onOpen, first }: { p: Founder; onOpen: () => void; first: boolean }) {
  return (
    <button type="button" onClick={onOpen} className={`flex w-full items-center gap-2.5 px-3 py-2.5 text-left hover:bg-[#FFFAF5] ${first ? "" : "border-t border-[#F4EAE1]"}`}>
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[13px] font-black text-white" style={{ background: avColor(p.username) }}>
        {(p.username[0] || "?").toUpperCase()}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14px] font-bold text-[#2B1B12]">{p.username}</span>
        {p.addedAt && <span className="block text-[11px] text-[#8A7A70]">{addedText(p.addedAt)}</span>}
      </span>
      <span className="rounded-full bg-[#F1F5FB] px-2 py-0.5 text-[11px] font-extrabold text-[#475569]">{p.perms.length} tools</span>
      <span className="text-[#C2A58E]">›</span>
    </button>
  );
}

// 🎭 the tools everyone with a role gets
function RoleToolsBox() {
  const [roles, setRoles] = useState<Record<string, Set<string>>>({});
  const [pick, setPick] = useState<string>("admin");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    manageFounder({ action: "roleList" })
      .then(({ data }) => {
        const out: Record<string, Set<string>> = {};
        for (const k of ["staff", "admin", "founder"]) out[k] = new Set(Array.isArray(data.roles?.[k]) ? data.roles[k].map(String) : []);
        setRoles(out);
      })
      .catch(() => setMsg("❌ Could not load role tools."));
  }, []);
  const cur = roles[pick] || new Set<string>();
  const save = async () => {
    setBusy(true);
    setMsg("");
    try {
      await manageFounder({ action: "roleSet", role: pick, perms: [...cur] });
      setMsg(`✅ ${pick} tools saved.`);
    } catch (e: any) {
      setMsg("❌ " + (e?.message || "Could not save."));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="space-y-2 border-t border-[#F4EAE1] p-3">
      <p className="text-xs text-gray-500">Everyone with the role gets the ticked tools.</p>
      <div className="flex gap-1.5">
        {KINDS.map((k) => (
          <button key={k.key} type="button" onClick={() => setPick(k.key)} className={`flex-1 rounded-full py-1.5 text-[12.5px] font-extrabold ${pick === k.key ? "bg-[#2563EB] text-white" : "bg-[#F3EAE2] text-[#5B3A26]"}`}>
            {k.icon} {k.label}
          </button>
        ))}
      </div>
      <PermList
        selected={cur}
        onReplace={(n) => setRoles((r) => ({ ...r, [pick]: n }))}
        onToggle={(p) =>
          setRoles((r) => {
            const n = new Set(r[pick] || []);
            if (n.has(p)) n.delete(p);
            else n.add(p);
            return { ...r, [pick]: n };
          })
        }
      />
      <button type="button" disabled={busy} onClick={save} className="w-full rounded-full bg-[#2F80ED] py-2 text-[13px] font-bold text-white disabled:opacity-40">
        Save {pick} tools
      </button>
      {msg && <p className="text-[13px] font-bold text-gray-600">{msg}</p>}
    </div>
  );
}

export default function FoundersPage() {
  const f = useFounderPerms();
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [founders, setFounders] = useState<Founder[]>([]);
  const [staff, setStaff] = useState<Founder[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [open, setOpen] = useState<string | null>("admin");
  const [search, setSearch] = useState("");
  // C · one person's page / ➕ adding someone
  const [person, setPerson] = useState<{ kind: Kind; uid: string } | null>(null);
  const [adding, setAdding] = useState<Kind | null>(null);
  const [name, setName] = useState("");
  const [perms, setPerms] = useState(new Set<string>());
  const [edit, setEdit] = useState(new Set<string>());
  const [mfaAsk, setMfaAsk] = useState("");

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setStatus("");
    try {
      await fn();
    } catch (e: any) {
      setStatus("❌ " + (e?.message || "Failed"));
      if (String(e?.message || "").includes("2-step verification") && name.trim()) setMfaAsk(name.trim());
    } finally {
      setBusy(false);
    }
  };
  const refresh = async () => {
    const { data } = await manageFounder({ action: "list" });
    setFounders(
      (Array.isArray(data.founders) ? data.founders : []).map((m: any) => ({
        uid: String(m.uid || ""),
        username: String(m.username || ""),
        perms: Array.isArray(m.perms) ? m.perms.map(String) : [],
        addedAt: typeof m.addedAt === "number" ? m.addedAt : null,
      }))
    );
    setStaff(
      (Array.isArray(data.staff) ? data.staff : []).map((m: any) => ({
        uid: String(m.uid || ""),
        username: String(m.username || ""),
        role: String(m.role || "staff"),
        perms: Array.isArray(m.perms) ? m.perms.map(String) : [],
        addedAt: typeof m.addedAt === "number" ? m.addedAt : null,
      }))
    );
    setLoaded(true);
  };
  useEffect(() => {
    if (f.isMigwith) run(refresh);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [f.isMigwith]);

  const listOf = (k: Kind): Founder[] =>
    (k === "founder" ? founders : staff.filter((x) => (x.role === "admin" ? "admin" : "staff") === k)).slice().sort((a, b) => a.username.localeCompare(b.username));
  const kindOf = (k: Kind) => KINDS.find((x) => x.key === k)!;
  const who = person ? listOf(person.kind).find((x) => x.uid === person.uid) || null : null;
  useEffect(() => {
    if (who) setEdit(new Set(who.perms));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [who?.uid, who?.perms.join(",")]);
  const back = person || adding ? () => { setPerson(null); setAdding(null); setStatus(""); } : undefined;

  const title = who ? who.username : adding ? `➕ Add ${kindOf(adding).one}` : "👥 Team";
  const q = search.trim().toLowerCase();

  return (
    <FounderShell title={title} allowed={f.isMigwith} loaded={f.loaded} onBack={back}>
      {mfaAsk && <StaffMfaTargetDialog username={mfaAsk} onClose={() => setMfaAsk("")} />}
      {busy && <div className="h-1 animate-pulse rounded bg-[#2F80ED]/60" />}

      {/* ➕ add a founder / admin / staff */}
      {adding && (
        <div className={`${card} space-y-2`}>
          <p className="text-xs text-[#8A6A55]">Team › {kindOf(adding).icon} {kindOf(adding).label} › Add</p>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="MIG ID" className={input} />
          <p className="text-xs text-gray-500">Tools for this person</p>
          <PermList
            selected={perms}
            onReplace={setPerms}
            onToggle={(p) => {
              const n = new Set(perms);
              if (n.has(p)) n.delete(p);
              else n.add(p);
              setPerms(n);
            }}
          />
          <button
            type="button"
            disabled={!name.trim() || busy}
            onClick={() =>
              run(async () => {
                const { data } =
                  adding === "founder"
                    ? await manageFounder({ action: "add", username: name.trim(), perms: [...perms] })
                    : await manageFounder({ action: "setUserRole", username: name.trim(), role: adding, perms: [...perms] });
                const added = String(data.username || name.trim());
                setName("");
                setPerms(new Set());
                await refresh();
                setOpen(adding);
                setAdding(null);
                setStatus(`✅ ${added} added as ${adding}.`);
              })
            }
            className="w-full rounded-full bg-[#2F80ED] py-2.5 font-bold text-white disabled:opacity-40"
          >
            Add {kindOf(adding).one}
          </button>
        </div>
      )}

      {/* C · one person */}
      {!adding && person && who && (
        <div className={`${card} space-y-3`}>
          <p className="text-xs text-[#8A6A55]">Team › {kindOf(person.kind).icon} {kindOf(person.kind).label} › {who.username}</p>
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-full text-[17px] font-black text-white" style={{ background: avColor(who.username) }}>
              {(who.username[0] || "?").toUpperCase()}
            </span>
            <span>
              <b className="block text-[16px]">{who.username}</b>
              <span className="text-xs text-[#8A7A70]">
                {kindOf(person.kind).icon} {kindOf(person.kind).one}
                {who.addedAt ? ` · ${addedText(who.addedAt).toLowerCase()}` : ""}
              </span>
            </span>
          </div>
          <div className="flex gap-1.5">
            {person.kind !== "founder" && (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  const to = person.kind === "admin" ? "staff" : "admin";
                  run(async () => {
                    await manageFounder({ action: "setUserRole", username: who.username, role: to, perms: [...edit] });
                    await refresh();
                    setPerson({ kind: to, uid: who.uid });
                    setStatus(`✅ ${who.username} is now ${to}.`);
                  });
                }}
                className="flex-1 rounded-[10px] bg-[#F1F5FB] py-2 text-[12.5px] font-extrabold text-[#334155] disabled:opacity-50"
              >
                {person.kind === "admin" ? "🛠 Make staff" : "⚙️ Make admin"}
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                if (!window.confirm(`Remove ${who.username} from ${kindOf(person.kind).label}?`)) return;
                run(async () => {
                  if (person.kind === "founder") await manageFounder({ action: "remove", uid: who.uid });
                  else await manageFounder({ action: "setUserRole", username: who.username, role: "user", perms: [] });
                  await refresh();
                  setPerson(null);
                  setStatus(`✅ Removed ${who.username}`);
                });
              }}
              className="flex-1 rounded-[10px] bg-[#FEE2E2] py-2 text-[12.5px] font-extrabold text-[#B91C1C] disabled:opacity-50"
            >
              Remove
            </button>
          </div>
          <p className="text-[11px] font-extrabold tracking-wide text-[#8A6A55]">TOOLS ({edit.size})</p>
          <PermList
            selected={edit}
            onReplace={setEdit}
            onToggle={(p) => {
              const n = new Set(edit);
              if (n.has(p)) n.delete(p);
              else n.add(p);
              setEdit(n);
            }}
          />
          <button
            type="button"
            disabled={busy || (edit.size === who.perms.length && who.perms.every((p) => edit.has(p)))}
            onClick={() =>
              run(async () => {
                if (person.kind === "founder") await manageFounder({ action: "update", uid: who.uid, perms: [...edit] });
                else await manageFounder({ action: "setUserRole", username: who.username, role: person.kind, perms: [...edit] });
                await refresh();
                setStatus(`✅ Saved ${who.username}`);
              })
            }
            className="w-full rounded-xl bg-[#3B2A1E] py-2.5 font-bold text-white disabled:opacity-40"
          >
            💾 Save changes
          </button>
        </div>
      )}

      {/* B · Founder → Admin → Staff */}
      {!adding && !person && (
        <div className="space-y-2.5">
          <p className="text-[12.5px] text-[#8A6A55]">Founder → Admin → Staff. Tap a group to see its names, a name to change its tools.</p>
          <input value={search} onChange={(e) => setSearch(e.target.value.slice(0, 40))} placeholder="🔍 Search any name…" className={`${input} rounded-full`} />
          {!loaded ? (
            <p className="text-sm text-gray-500">{busy ? "Loading…" : status || "Loading…"}</p>
          ) : q ? (
            (() => {
              const found = KINDS.flatMap((k) => listOf(k.key).filter((p) => p.username.toLowerCase().includes(q)).map((p) => ({ k: k.key, p })));
              return found.length ? (
                <div className="overflow-hidden rounded-[16px] border border-[#F0E2D6] bg-white">
                  {found.map(({ k, p }, i) => (
                    <div key={`${k}_${p.uid}`} className="relative">
                      <PersonRow p={p} first={i === 0} onOpen={() => setPerson({ kind: k, uid: p.uid })} />
                      <span className="pointer-events-none absolute right-[86px] top-1/2 -translate-y-1/2 text-[11px] font-bold text-[#8A7A70]">{kindOf(k).icon}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="py-6 text-center text-[13px] text-[#9AA1AB]">No one named &quot;{search.trim()}&quot;</p>
              );
            })()
          ) : (
            <>
              {KINDS.map((k) => {
                const list = listOf(k.key);
                const isOpen = open === k.key;
                return (
                  <div key={k.key} className="overflow-hidden rounded-[16px] border border-[#F0E2D6] bg-white">
                    <div className="flex items-center gap-2.5 px-3 py-3">
                      <button type="button" onClick={() => setOpen(isOpen ? null : k.key)} className="flex min-w-0 flex-1 items-center gap-2.5 text-left">
                        <span className="flex h-9 w-9 items-center justify-center rounded-[10px] text-[18px]" style={{ background: k.bg }}>
                          {k.icon}
                        </span>
                        <b className="text-[15.5px] text-[#2B1B12]">{k.label}</b>
                        <span className="text-[12px] font-bold text-[#8A7A70]">{list.length}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAdding(k.key);
                          setName("");
                          setPerms(new Set());
                          setStatus("");
                        }}
                        className="rounded-full px-3 py-1 text-[12.5px] font-extrabold text-white"
                        style={{ background: k.tint }}
                      >
                        ➕ Add
                      </button>
                      <button type="button" onClick={() => setOpen(isOpen ? null : k.key)} className="px-1 text-[#B69A86]">
                        {isOpen ? "▾" : "▸"}
                      </button>
                    </div>
                    {isOpen &&
                      (list.length ? (
                        list.map((p, i) => <PersonRow key={p.uid} p={p} first={false} onOpen={() => setPerson({ kind: k.key, uid: p.uid })} />)
                      ) : (
                        <p className="border-t border-[#F4EAE1] px-3 py-3 text-[13px] text-[#9AA1AB]">No {k.label.toLowerCase()} yet.</p>
                      ))}
                  </div>
                );
              })}
              <div className="overflow-hidden rounded-[16px] border border-[#F0E2D6] bg-white">
                <button type="button" onClick={() => setOpen(open === "roles" ? null : "roles")} className="flex w-full items-center gap-2.5 px-3 py-3 text-left">
                  <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[#ECEEF3] text-[18px]">🎭</span>
                  <b className="flex-1 text-[15.5px] text-[#2B1B12]">Tools by role</b>
                  <span className="px-1 text-[#B69A86]">{open === "roles" ? "▾" : "▸"}</span>
                </button>
                {open === "roles" && <RoleToolsBox />}
              </div>
            </>
          )}
        </div>
      )}
      {status && <p className="text-[13px] font-bold text-gray-600">{status}</p>}
    </FounderShell>
  );
}

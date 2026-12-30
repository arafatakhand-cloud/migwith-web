"use client";

// 🌙 Mentors, then merchants (with the Merchant Program's running ones): online ones
// first. A seller may switch "Coins available" on for their own name; nobody's
// balance is ever shown (the app's NightMerchantsPage).
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { collection, doc, getDoc, getDocs, limit, query, updateDoc, where, type DocumentData } from "../../../lib/cloud";
import { db } from "../../../lib/firebase";
import { chatHref } from "../../../lib/privateChat";
import { chatLockedFor, lockedChatText } from "../../../lib/privacy";
import { useSenderColors } from "../../../lib/senderColors";
import { isOnlineNow } from "../../../lib/heartbeat";
import { freshBeat, useLiveOnline } from "../../../lib/liveOnline";
import { useSession } from "../AppSession";
import { NightToggle } from "./Auth";
import { NIGHT_PRIMARY, NightEmpty, NightIcon, NightPersonRow, NightRound, presenceColor } from "./parts";

type Seller = { name: string; place: string; photo: string; mentor: boolean; presence: string; lastActiveAt: unknown; selling: boolean };

async function sellers(): Promise<Seller[]> {
  const links = await getDocs(collection(db, "mentor_merchants")).catch(() => null);
  const running = new Map<string, string>(); // lower → name
  links?.docs.forEach((d) => {
    const name = String(d.get("merchantUsername") || "").trim();
    if (name && (d.get("expiresAt")?.toMillis?.() || 0) > Date.now()) running.set(name.toLowerCase(), name);
  });
  const col = collection(db, "profiles");
  const names = Array.from(running.values());
  const chunks: string[][] = [];
  for (let i = 0; i < names.length; i += 10) chunks.push(names.slice(i, i + 10));
  const snaps = await Promise.all([
    getDocs(query(col, where("role", "in", ["merchant", "Merchant", "MERCHANT"]), limit(500))).catch(() => null),
    getDocs(query(col, where("roles", "array-contains", "merchant"), limit(500))).catch(() => null),
    getDocs(query(col, where("role", "in", ["mentor", "Mentor", "MENTOR"]), limit(500))).catch(() => null),
    getDocs(query(col, where("roles", "array-contains", "mentor"), limit(500))).catch(() => null),
    ...chunks.map((c) => getDocs(query(col, where("username", "in", c))).catch(() => null)),
  ]);
  if (snaps.every((s) => !s)) throw new Error("offline");
  const out = new Map<string, Seller>();
  snaps.forEach((s) =>
    s?.docs.forEach((d) => {
      const x: DocumentData = d.data();
      const name = String(x.username || "").trim();
      const roles = [...(Array.isArray(x.roles) ? x.roles : []), x.role, x.memberType].map((r) => String(r || "").trim().toLowerCase());
      const until = x.mentorUntil?.toMillis?.() ?? (Number(x.mentorUntil) || 0);
      const mentor = roles.includes("mentor") && (until <= 0 || until > Date.now());
      const merchant = roles.includes("merchant") || running.has(name.toLowerCase());
      if (!name || (!mentor && !merchant)) return;
      out.set(name.toLowerCase(), {
        name,
        mentor,
        presence: String(x.presenceStatus || "ONLINE").trim().toUpperCase(),
        lastActiveAt: x.lastActiveAt,
        selling: x.sellingCoins === true,
        place: String(x.country || "").trim(),
        photo: String(x.photoUrl || x.profilePic || x.avatarUrl || x.imageUrl || "").trim(),
      });
    })
  );
  return Array.from(out.values()).sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()));
}

export function NightMerchants({ me, onBack }: { me: string; onBack: () => void }) {
  const router = useRouter();
  const [list, setList] = useState<Seller[] | null>(null);
  const [asking, setAsking] = useState(false);
  const { user } = useSession();
  const uid = user?.uid;
  // my own switch is read from my own document: the public copy follows a moment later
  const [mySelling, setMySelling] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (!uid) return;
    let live = true;
    getDoc(doc(db, "users", uid))
      .then((d) => live && setMySelling(d.get("sellingCoins") === true))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [uid]);
  const liveAt = useLiveOnline((list || []).map((s) => s.name));
  useEffect(() => {
    let live = true;
    sellers()
      .then((v) => live && setList(v))
      .catch(() => live && setList([]));
    return () => {
      live = false;
    };
  }, []);
  useSenderColors((list || []).map((s) => s.name));

  // 🔒 private chat is for friends: else their profile, to add them
  const message = async (name: string) => {
    if (asking) return;
    setAsking(true);
    const locked = await chatLockedFor(me, name);
    setAsking(false);
    if (locked) {
      window.alert(lockedChatText(name));
      router.push(`/profile/${encodeURIComponent(name)}`);
    } else router.push(chatHref(name));
  };

  const isMe = (m: Seller) => m.name.toLowerCase() === me.toLowerCase();
  const online = (m: Seller) =>
    m.presence !== "OFFLINE" && m.presence !== "INVISIBLE" && (isOnlineNow(m) || freshBeat(liveAt[m.name.toLowerCase()] || 0));
  const sorted = [...(list || [])].sort((a, b) => Number(online(b)) - Number(online(a)) || a.name.toLowerCase().localeCompare(b.name.toLowerCase()));
  const groups: [string, Seller[]][] = [
    ["Mentors", sorted.filter((m) => m.mentor)],
    ["Merchants", sorted.filter((m) => !m.mentor)],
  ];
  const mine = (list || []).find(isMe);
  const myValue = mySelling ?? mine?.selling ?? false;

  const flip = async () => {
    if (!uid || saving) return;
    const next = !myValue;
    setSaving(true);
    setMySelling(next);
    try {
      await updateDoc(doc(db, "users", uid), { sellingCoins: next });
    } catch {
      setMySelling(!next);
      window.alert("Couldn't save. Check your internet and try again.");
    }
    setSaving(false);
  };

  const row = (m: Seller) => {
    const on = online(m);
    const word = !on ? "Offline" : m.presence === "AWAY" ? "Away" : m.presence === "BUSY" || m.presence === "DND" ? "Busy" : "Online";
    const dot = on ? presenceColor(true, m.presence === "DND" ? "BUSY" : m.presence) : "#8A84AE";
    const role = m.mentor ? "Mentor" : "Merchant";
    const selling = isMe(m) ? myValue : m.selling;
    return (
      <NightPersonRow
        key={m.name.toLowerCase()}
        name={m.name}
        photo={m.photo}
        dot={dot}
        line={m.place ? `${role} · ${m.place}` : role}
        below={
          <span className="block">
            {selling && <span className="my-0.5 inline-block rounded-[9px] bg-[#22C98A]/15 px-2 text-[12px] font-bold leading-[20px] text-[#0F8F60]">🪙 Coins available</span>}
            <span className="block text-[12.5px] font-semibold" style={{ color: dot }}>{word}</span>
          </span>
        }
        href={`/profile/${encodeURIComponent(m.name)}`}
        end={
          isMe(m) ? null : (
            <button type="button" disabled={asking} onClick={() => message(m.name)} className={`${NIGHT_PRIMARY} h-[38px] px-4 text-[14px]`}>
              Message
            </button>
          )
        }
      />
    );
  };

  return (
    <div data-night="" data-nodark="" className="nt mx-auto min-h-dvh max-w-[520px] pb-6">
      <div className="flex items-center gap-[13px] px-[18px] pb-3.5 pt-[max(10px,env(safe-area-inset-top))]">
        <NightRound icon="back" label="Back to Wallet" onClick={onBack} />
        <h1 className="nt-display min-w-0 flex-1 truncate text-[24px] font-extrabold">Merchants & Mentors</h1>
      </div>
      <div className="mx-[18px] mb-2 flex items-center gap-3 rounded-[20px] border border-[var(--nt-line)] bg-[var(--nt-surface)] px-[15px] py-3">
        <NightIcon name="shield" size={20} className="text-[var(--nt-link)]" />
        <p className="min-w-0 flex-1 text-[13.5px] text-[var(--nt-soft)]">Buy coins only from the sellers on this list. Never share your password or PIN.</p>
      </div>
      {mine && uid && (
        <button type="button" role="switch" aria-checked={myValue} disabled={saving} onClick={flip} className="mx-[18px] mb-2 flex w-[calc(100%-36px)] items-center gap-3 rounded-[20px] bg-[var(--nt-raise)] px-[15px] py-3 text-left">
          <span className="min-w-0 flex-1">
            <span className="block text-[14.5px] font-semibold text-[var(--nt-ink)]">I have coins to sell</span>
            <span className="block text-[12.5px] text-[var(--nt-soft)]">Shows "Coins available" under your name. Only mentors and merchants see this switch.</span>
          </span>
          <NightToggle on={myValue} />
        </button>
      )}
      {list === null ? (
        <p className="px-5 py-10 text-center text-[15px] text-[var(--nt-muted)]">Loading…</p>
      ) : list.length === 0 ? (
        <NightEmpty title="No sellers to show" text="Check your internet, then open this page again.">
          <button type="button" onClick={onBack} className={`${NIGHT_PRIMARY} h-12 px-8 text-[15px]`}>Back to Wallet</button>
        </NightEmpty>
      ) : (
        groups.map(
          ([title, people]) =>
            people.length > 0 && (
              <div key={title}>
                <p className="px-5 pb-1 pt-4 text-[14px] font-semibold text-[var(--nt-link)]">{title}</p>
                {people.map(row)}
              </div>
            )
        )
      )}
    </div>
  );
}

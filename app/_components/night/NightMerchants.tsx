"use client";

// 🌙 Everyone with the Merchant role (and the Merchant Program's running ones): tap
// to see them or message them (the app's NightMerchantsPage).
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { collection, getDocs, limit, query, where, type DocumentData } from "firebase/firestore";
import { db } from "../../../lib/firebase";
import { chatHref } from "../../../lib/privateChat";
import { chatLockedFor, lockedChatText } from "../../../lib/privacy";
import { useSenderColors } from "../../../lib/senderColors";
import { NIGHT_PRIMARY, NightEmpty, NightIcon, NightPersonRow, NightRound } from "./parts";

type Seller = { name: string; place: string; photo: string };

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
    ...chunks.map((c) => getDocs(query(col, where("username", "in", c))).catch(() => null)),
  ]);
  if (snaps.every((s) => !s)) throw new Error("offline");
  const out = new Map<string, Seller>();
  snaps.forEach((s) =>
    s?.docs.forEach((d) => {
      const x: DocumentData = d.data();
      const name = String(x.username || "").trim();
      const roles = [...(Array.isArray(x.roles) ? x.roles : []), x.role, x.memberType].map((r) => String(r || "").trim().toLowerCase());
      if (!name || (!roles.includes("merchant") && !running.has(name.toLowerCase()))) return;
      out.set(name.toLowerCase(), {
        name,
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

  return (
    <div data-night="" data-nodark="" className="nt mx-auto min-h-dvh max-w-[520px] pb-6">
      <div className="flex items-center gap-[13px] px-[18px] pb-3.5 pt-[max(10px,env(safe-area-inset-top))]">
        <NightRound icon="back" label="Back to Wallet" onClick={onBack} />
        <h1 className="nt-display min-w-0 flex-1 truncate text-[27px] font-extrabold">Merchants</h1>
      </div>
      <div className="mx-[18px] mb-2 flex items-center gap-3 rounded-[20px] border border-[var(--nt-line)] bg-[var(--nt-surface)] px-[15px] py-3">
        <NightIcon name="shield" size={20} className="text-[var(--nt-link)]" />
        <p className="min-w-0 flex-1 text-[13.5px] text-[var(--nt-soft)]">Buy coins only from the sellers on this list. Never share your password or PIN.</p>
      </div>
      {list === null ? (
        <p className="px-5 py-10 text-center text-[15px] text-[var(--nt-muted)]">Loading…</p>
      ) : list.length === 0 ? (
        <NightEmpty title="No merchants to show" text="Check your internet, then open this page again.">
          <button type="button" onClick={onBack} className={`${NIGHT_PRIMARY} h-12 px-8 text-[15px]`}>Back to Wallet</button>
        </NightEmpty>
      ) : (
        list.map((m) => (
          <NightPersonRow
            key={m.name.toLowerCase()}
            name={m.name}
            photo={m.photo}
            line={m.place ? `Merchant · ${m.place}` : "Merchant"}
            href={`/profile/${encodeURIComponent(m.name)}`}
            end={
              m.name.toLowerCase() === me.toLowerCase() ? null : (
                <button type="button" disabled={asking} onClick={() => message(m.name)} className={`${NIGHT_PRIMARY} h-[38px] px-4 text-[14px]`}>
                  Message
                </button>
              )
            }
          />
        ))
      )}
    </div>
  );
}

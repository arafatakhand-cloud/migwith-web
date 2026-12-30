"use client";

// 🌙 Add friends (the app's NightAddFriends): search a miG ID and add it; while
// nothing is typed, the unread messages and the waiting requests are here.
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { collection, getDocs, limit, query, where } from "../../lib/cloud";
import { db } from "../../lib/firebase";
import { useCurrentUser } from "../../lib/useCurrentUser";
import { useFriendRequests } from "../../lib/friends";
import { chatHref, useUnreadChats } from "../../lib/privateChat";
import { useSenderColors } from "../../lib/senderColors";
import { PageShell } from "../_components/PageShell";
import { AskNote, AskRows, nightAgo, useAskActions } from "../_components/night/AskRows";
import { NIGHT_PRIMARY, NIGHT_SECONDARY, NightCount, NightEmpty, NightIcon, NightPersonRow, NightRound } from "../_components/night/parts";

export default function FriendsPage() {
  const router = useRouter();
  const { user, username, loading } = useCurrentUser();
  const fr = useFriendRequests(username);
  const act = useAskActions();
  // the red number on "Friends" counts these, so they are listed here too (newest first)
  const unread = useUnreadChats(username);
  const [search, setSearch] = useState("");
  const [results, setResults] = useState<{ username: string; level: number }[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  // username prefix search (as typed, lowercase and Capitalized)
  useEffect(() => {
    const q = search.trim();
    if (!user || q.length < 2) {
      setResults([]);
      return;
    }
    setSearching(true);
    let gone = false;
    const t = setTimeout(() => {
      const variants = Array.from(new Set([q, q.toLowerCase(), q[0].toUpperCase() + q.slice(1).toLowerCase()]));
      Promise.all(variants.map((v) => getDocs(query(collection(db, "profiles"), where("username", ">=", v), where("username", "<=", v + "\uf8ff"), limit(20)))))
        .then((snaps) => {
          const seen = new Map<string, { username: string; level: number }>();
          snaps.forEach((s) =>
            s.docs.forEach((d) => {
              const name = String(d.get("username") || "").trim();
              if (name && name.toLowerCase() !== username.toLowerCase()) seen.set(name.toLowerCase(), { username: name, level: Number(d.get("level") || 1) });
            })
          );
          if (!gone) setResults(Array.from(seen.values()));
        })
        .catch(() => !gone && setResults([]))
        .finally(() => !gone && setSearching(false));
    }, 350);
    return () => {
      gone = true;
      clearTimeout(t);
    };
  }, [search, user, username]);

  useSenderColors([...results.map((r) => r.username), ...unread.map((u) => u.from), ...fr.incoming.map((r) => r.from), ...fr.sent.map((r) => r.to)]);

  const q = search.trim();
  const action = (name: string) => {
    const rel = fr.relationTo(name);
    const busy = act.isBusy(name);
    if (rel === "friend")
      return (
        <Link href={chatHref(name)} aria-label={`Chat with ${name}`} className={`${NIGHT_SECONDARY} h-[42px] w-[42px]`}>
          <NightIcon name="chat" size={19} />
        </Link>
      );
    const incoming = fr.incoming.find((r) => r.from.toLowerCase() === name.toLowerCase());
    if (incoming)
      return (
        <button type="button" data-nodark="" disabled={busy} onClick={() => act.run(name, () => fr.accept(incoming), `You and ${name} are friends now.`)} className={`${NIGHT_PRIMARY} h-[38px] px-4 text-[14px]`}>
          {busy ? "…" : "Accept"}
        </button>
      );
    const sent = fr.sent.find((r) => r.to.toLowerCase() === name.toLowerCase());
    if (sent)
      return (
        <button type="button" disabled={busy} onClick={() => act.run(name, () => fr.cancel(sent), `Cancelled your request to ${name}.`)} className={`${NIGHT_SECONDARY} h-[38px] px-4 text-[14px]`}>
          {busy ? "…" : "Cancel request"}
        </button>
      );
    return (
      <button type="button" data-nodark="" disabled={busy} onClick={() => act.run(name, () => fr.send(name), `Friend request sent to ${name}.`)} className={`${NIGHT_PRIMARY} h-[38px] px-5 text-[14px]`}>
        {busy ? "…" : "Add"}
      </button>
    );
  };

  return (
    <PageShell light hideTopBar>
      <div data-night="" className="nt mx-auto min-h-dvh max-w-[520px] pb-10">
        <div className="flex items-center gap-[13px] px-[18px] pb-3.5 pt-2">
          <NightRound icon="back" label="Back to friends" href="/" />
          <h1 className="nt-display min-w-0 flex-1 truncate text-[25px] font-extrabold">Add friends</h1>
        </div>
        <div className="mx-[18px] mb-2 flex h-[52px] items-center gap-2.5 rounded-full border border-[var(--nt-line)] bg-[var(--nt-surface)] px-4 focus-within:border-[#3D7BFF]">
          <NightIcon name="search" size={18} className="text-[var(--nt-muted)]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search a miG ID"
            className="h-full min-w-0 flex-1 bg-transparent text-[15px] text-[var(--nt-ink)] outline-none placeholder:text-[var(--nt-muted)]"
          />
        </div>
        <AskNote act={act} />

        {!q ? (
          <>
            {unread.length > 0 && (
              <>
                <p className="px-5 pb-1 pt-4 text-[14px] font-semibold text-[#E0660A]">New messages</p>
                {unread.map((u) => (
                  <NightPersonRow
                    key={u.from}
                    name={u.from}
                    strong
                    line={u.last || "New message"}
                    href={chatHref(u.from)}
                    end={
                      <span className="flex shrink-0 flex-col items-end">
                        <span className="text-[12px] font-medium text-[#FF7A1A]">{nightAgo(u.lastMs)}</span>
                        <span className="mt-1 flex h-[19px]">
                          <NightCount n={u.count} />
                        </span>
                      </span>
                    }
                  />
                ))}
                <div className="mx-[18px] my-1.5 h-px bg-[var(--nt-line)]" />
              </>
            )}
            <AskRows fr={fr} act={act} />
            {fr.incoming.length === 0 && fr.sent.length === 0 && <NightEmpty title="Find your people" text="Type a miG ID above to find someone and add them." />}
          </>
        ) : q.length < 2 || searching || results.length === 0 ? (
          <p className="px-5 py-10 text-center text-[15px] text-[var(--nt-muted)]">
            {q.length < 2 ? "Type at least 2 letters." : searching ? "Searching…" : "No one found with that ID."}
          </p>
        ) : (
          results.map((r) => (
            <NightPersonRow key={r.username} name={r.username} level={r.level} line={fr.relationTo(r.username) === "friend" ? "Friends" : undefined} href={`/profile/${encodeURIComponent(r.username)}`} end={action(r.username)} />
          ))
        )}
      </div>
    </PageShell>
  );
}

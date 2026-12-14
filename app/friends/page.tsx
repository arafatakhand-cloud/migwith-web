"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { collection, getDocs, limit, query, where } from "firebase/firestore";
import { db } from "../../lib/firebase";
import { useCurrentUser } from "../../lib/useCurrentUser";
import { chatHref, lastSeenLabel, useUnreadBySender } from "../../lib/privateChat";
import { useFriendRequests, type FriendRequest } from "../../lib/friends";
import { PageShell } from "../_components/PageShell";
import { BackButton } from "../_components/BackButton";
import { isOnlineNow } from "../../lib/heartbeat";
import { freshBeat, useLiveOnline } from "../../lib/liveOnline";

// Same three tabs as the app's FriendsPage: My Friends / Requests / Find Friends.

type Info = { level: number; online: boolean; photo: string; lastMs: number };

function photoOf(d: Record<string, unknown>): string {
  for (const k of ["photoUrl", "profilePic", "avatarUrl", "imageUrl"]) {
    const v = String(d[k] || "").trim();
    if (v) return v;
  }
  return "";
}
const msOf = (v: unknown): number => {
  const t = v as { toMillis?: () => number } | number | undefined;
  return typeof t === "number" ? t : typeof t?.toMillis === "function" ? t.toMillis() : 0;
};
const letterOf = (name: string) => {
  const c = name.trim().charAt(0).toUpperCase();
  return c >= "A" && c <= "Z" ? c : "#";
};
// ★ favourites live in this browser only (like the app keeps them on the phone)
const FAV_KEY = (u: string) => `mig_friend_favs_${u.toLowerCase()}`;
function readFavs(u: string): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(FAV_KEY(u)) || "[]");
    return Array.isArray(v) ? v.map(String) : [];
  } catch {
    return [];
  }
}

const profileHref = (u: string) => `/profile/${encodeURIComponent(u)}`;

// Same colours and pick as the app's avatarColorFor().
const AVATAR_COLORS = ["#43B65A", "#3984D9", "#E9A625", "#7B1FB8", "#12AFC7", "#E12A2A", "#D4AF37", "#3F55C7"];
const avatarColorFor = (name: string) => {
  const n = name.trim().toLowerCase();
  if (!n) return AVATAR_COLORS[0];
  let sum = 0;
  for (const ch of n) sum += ch.codePointAt(0) || 0;
  return AVATAR_COLORS[sum % AVATAR_COLORS.length];
};

function Avatar({ name, photo, online }: { name: string; photo?: string; online?: boolean }) {
  return (
    <div className="relative h-[42px] w-[42px] shrink-0">
      <div
        className="flex h-full w-full items-center justify-center overflow-hidden rounded-full font-bold text-white"
        style={{ backgroundColor: photo ? "#E0E8F4" : avatarColorFor(name) }}
      >
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo} alt="" className="h-full w-full object-cover" />
        ) : (
          name.slice(0, 1).toUpperCase()
        )}
      </div>
      {online !== undefined && (
        <span
          className={`absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-white ${online ? "bg-[#22C55E]" : "bg-[#C3CBD8]"}`}
        />
      )}
    </div>
  );
}

// A solid white card, like the app (the Glass theme would make it see-through).
const CARD = "fr-solid flex items-center gap-3 rounded-2xl bg-white px-3 py-3 shadow-sm";

export default function FriendsPage() {
  const router = useRouter();
  const { user, username, loading } = useCurrentUser();
  const fr = useFriendRequests(username);
  // 🟢 friends' heartbeats from miGlife's server (liveOnline), on top of Firestore's
  const liveAt = useLiveOnline(fr.friends);

  // 2026-12-09 (miglife): "My Friends" removed — the friend list lives in the Lobby now
  const [tab, setTab] = useState<"FRIENDS" | "REQUESTS" | "FIND">("REQUESTS");
  const [reqTab, setReqTab] = useState<"INCOMING" | "SENT">("INCOMING");
  // 👥 A–Z list (miglife picked D): "ALL", "★" or one letter
  const [letter, setLetter] = useState("ALL");
  const [friendQuery, setFriendQuery] = useState("");
  const [favs, setFavs] = useState<string[]>([]);
  const unreadBy = useUnreadBySender(username);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [info, setInfo] = useState<Record<string, Info>>({});
  const [search, setSearch] = useState("");
  const [results, setResults] = useState<{ username: string; level: number }[]>([]);
  const [searching, setSearching] = useState(false);
  const [busy, setBusy] = useState<Set<string>>(new Set());
  const [msg, setMsg] = useState<{ text: string; error: boolean } | null>(null);

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);
  useEffect(() => {
    if (username) setFavs(readFavs(username));
  }, [username]);
  const toggleFav = (name: string) => {
    const k = name.toLowerCase();
    const next = favs.includes(k) ? favs.filter((x) => x !== k) : [...favs, k];
    setFavs(next);
    try {
      localStorage.setItem(FAV_KEY(username), JSON.stringify(next));
    } catch {}
  };

  // Level and online status for my friends (Firestore "in" takes 30 at a time).
  const friendsKey = fr.friends.join("|");
  useEffect(() => {
    if (!user || fr.friends.length === 0) return;
    const chunks: string[][] = [];
    for (let i = 0; i < fr.friends.length; i += 30) chunks.push(fr.friends.slice(i, i + 30));
    Promise.all(chunks.map((c) => getDocs(query(collection(db, "profiles"), where("username", "in", c)))))
      .then((snaps) => {
        const next: Record<string, Info> = {};
        snaps.forEach((s) =>
          s.docs.forEach((d) => {
            next[String(d.get("username")).toLowerCase()] = {
              level: Number(d.get("level") || 1),
              // A fresh heartbeat, like the app (presenceStatus alone stayed ONLINE forever).
              online: isOnlineNow(d.data()),
              photo: photoOf(d.data()),
              lastMs: msOf(d.get("lastActiveAt")),
            };
          })
        );
        setInfo(next);
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, friendsKey]);

  // Find: username prefix search (as typed, lowercase and Capitalized).
  useEffect(() => {
    const q = search.trim();
    if (!user || q.length < 2) {
      setResults([]);
      return;
    }
    setSearching(true);
    const t = setTimeout(() => {
      const variants = Array.from(new Set([q, q.toLowerCase(), q[0].toUpperCase() + q.slice(1).toLowerCase()]));
      Promise.all(
        variants.map((v) =>
          getDocs(
            query(collection(db, "profiles"), where("username", ">=", v), where("username", "<=", v + ""), limit(20))
          )
        )
      )
        .then((snaps) => {
          const seen = new Map<string, { username: string; level: number }>();
          snaps.forEach((s) =>
            s.docs.forEach((d) => {
              const name = String(d.get("username") || "").trim();
              if (name) seen.set(name.toLowerCase(), { username: name, level: Number(d.get("level") || 1) });
            })
          );
          setResults(Array.from(seen.values()).filter((r) => fr.relationTo(r.username) !== "self"));
        })
        .catch(() => setResults([]))
        .finally(() => setSearching(false));
    }, 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, user]);

  const act = async (k: string, fn: () => Promise<unknown>, ok: string) => {
    if (busy.has(k)) return;
    setBusy((s) => new Set(s).add(k));
    try {
      await fn();
      setMsg({ text: ok, error: false });
    } catch (err: any) {
      setMsg({ text: err?.message || "Something went wrong.", error: true });
    } finally {
      setBusy((s) => {
        const n = new Set(s);
        n.delete(k);
        return n;
      });
    }
  };

  if (loading || !user) {
    return (
      <PageShell light>
        <p className="py-20 text-center text-sm text-[#5B6B8C]">Loading…</p>
      </PageShell>
    );
  }

  const unreadOf = (name: string) =>
    Object.entries(unreadBy).reduce((n, [k, v]) => (k.toLowerCase() === name.toLowerCase() ? n + v : n), 0);
  const friendRows = fr.friends
    .map((name) => ({ name, ...(info[name.toLowerCase()] || { level: 1, online: false, photo: "", lastMs: 0 }) }))
    .map((f) => {
      const live = liveAt[f.name.toLowerCase()] || 0;
      return !f.online && freshBeat(live) ? { ...f, online: true, lastMs: Math.max(f.lastMs, live) } : { ...f, lastMs: Math.max(f.lastMs, live) };
    })
    .map((f) => ({ ...f, unread: unreadOf(f.name) }))
    .sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()));
  type Row = (typeof friendRows)[number];
  const online = friendRows.filter((f) => f.online);
  const q = friendQuery.trim().toLowerCase();
  const shownFriends = friendRows.filter((f) => !q || f.name.toLowerCase().includes(q));
  const favRows = shownFriends.filter((f) => favs.includes(f.name.toLowerCase()));
  const newRows = shownFriends.filter((f) => f.unread > 0).sort((a, b) => b.unread - a.unread);
  const letters = Array.from(new Set(friendRows.map((f) => letterOf(f.name)))).sort();
  const groups = letters
    .map((l) => [l, shownFriends.filter((f) => letterOf(f.name) === l)] as const)
    .filter(([, list]) => list.length > 0);

  const tabBtn = (id: typeof tab, label: string) => (
    <button
      type="button"
      onClick={() => setTab(id)}
      // like the app: the chosen tab navy → gold with a gold rim, the others white
      className={`fr-solid min-w-0 flex-1 truncate rounded-full border py-2.5 text-[13px] font-bold transition ${
        tab === id
          ? "border-[#D4AF37] bg-[linear-gradient(90deg,#0B1F3A,#1E3A66,#D4AF37)] text-white shadow-md"
          : "border-[#DDE3EF] bg-white text-[#0B1F3A]"
      }`}
    >
      {label}
    </button>
  );

  const requestRow = (r: FriendRequest, incoming: boolean) => {
    const other = incoming ? r.from : r.to;
    const k = other.toLowerCase();
    return (
      <li key={r.id} className={CARD}>
        <Avatar name={other} />
        <Link href={profileHref(other)} className="min-w-0 flex-1 truncate font-bold hover:text-[#2F80ED]">
          {other}
        </Link>
        {incoming ? (
          <>
            <button
              type="button"
              disabled={busy.has(k)}
              onClick={() => act(k, () => fr.accept(r), `${other} accepted as friend.`)}
              className="rounded-xl bg-emerald-500 px-3 py-1.5 text-sm font-bold text-white disabled:opacity-50"
            >
              Accept
            </button>
            <button
              type="button"
              disabled={busy.has(k)}
              onClick={() => act(k, () => fr.decline(r), `Declined ${other}'s friend request.`)}
              className="rounded-xl border border-[#D5E3F5] px-3 py-1.5 text-sm font-bold text-[#5B6B8C] disabled:opacity-50"
            >
              Decline
            </button>
          </>
        ) : (
          <button
            type="button"
            disabled={busy.has(k)}
            onClick={() => act(k, () => fr.cancel(r), `Cancelled request to ${other}.`)}
            className="rounded-xl border border-[#D5E3F5] px-3 py-1.5 text-sm font-bold text-[#5B6B8C] disabled:opacity-50"
          >
            Cancel
          </button>
        )}
      </li>
    );
  };

  return (
    <PageShell light>
      <div className="bg-[#0B1F3A] text-white">
        <div className="mx-auto flex max-w-2xl items-center gap-3 px-3 py-2.5 sm:px-6 lg:max-w-4xl">
          <BackButton variant="dark" href="/" />
          <h1 className="text-lg font-black">👥 Friends</h1>
        </div>
      </div>
      <section className="mx-auto max-w-2xl px-3 py-4 sm:px-6 lg:max-w-4xl">

        <div className="flex gap-2">
          {tabBtn("REQUESTS", fr.incoming.length > 0 ? `Requests (${fr.incoming.length})` : "Requests")}
          {tabBtn("FIND", "Find Friends")}
        </div>

        {msg && <p className={`mt-3 text-sm ${msg.error ? "text-rose-600" : "text-emerald-600"}`}>{msg.text}</p>}

        {tab === "FRIENDS" && (
          <>
            {/* 👥 2026-12-05 (miglife picked D): every friend in one place, A–Z,
                ★ favourites on top; tap a friend or "💬 Chat" → the inbox opens. */}
            <p className="mt-4 text-xs font-bold text-[#5B6B85]">
              👥 {fr.friends.length} Friends · 🟢 {online.length} Online
            </p>
            <input
              value={friendQuery}
              onChange={(e) => setFriendQuery(e.target.value)}
              placeholder="🔍 Search friends…"
              className="fr-solid mt-2 w-full rounded-xl border border-[#DCE3EE] bg-white px-3 py-2.5 text-sm text-[#0B1F3A] outline-none focus:border-[#2563EB]"
            />
            <div className="mt-2 flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]">
              {["ALL", "★", ...letters].map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => setLetter(l)}
                  className={`shrink-0 rounded-[7px] px-2.5 py-1 text-xs font-extrabold ${
                    letter === l ? "bg-[#2563EB] text-white" : "bg-[#2563EB1F] text-[#2563EB]"
                  }`}
                >
                  {l === "ALL" ? "All" : l}
                </button>
              ))}
            </div>

            {fr.friends.length === 0 && (
              <p className="py-10 text-center text-sm text-[#6B7A99]">No friends yet. Add friends from the Find Friends tab.</p>
            )}

            {(() => {
              const sec = (title: string) => (
                <p key={"t" + title} className="mb-1.5 ml-1 mt-3 text-[11px] font-extrabold tracking-wide text-[#5B6B85]">
                  {title}
                </p>
              );
              const row = (f: Row, k: string) => {
                const fav = favs.includes(f.name.toLowerCase());
                const mk = k + f.name;
                return (
                  <li key={mk} className={`relative ${menuFor === mk ? "z-40" : "z-0"} fr-solid flex items-center gap-2.5 rounded-[14px] bg-white px-2.5 py-2 shadow-sm`}>
                    <Link href={profileHref(f.name)} aria-label="Profile">
                      <Avatar name={f.name} photo={f.photo} online={f.online} />
                    </Link>
                    <Link href={chatHref(f.name)} className="min-w-0 flex-1" data-notranslate>
                      <p className="truncate text-[14.5px] font-extrabold text-[#16264A]">
                        {f.name}
                        {fav && <span className="text-[#F59E0B]"> ★</span>}
                      </p>
                      <p className="truncate text-xs text-[#6B7A90]">
                        {f.online ? "🟢 Online" : lastSeenLabel(f.lastMs).replace(" ago", "")} · Lv {f.level}
                      </p>
                    </Link>
                    <Link
                      href={chatHref(f.name)}
                      className="flex shrink-0 items-center gap-1 rounded-[10px] bg-[#2563EB] px-2.5 py-1.5 text-xs font-extrabold text-white active:scale-[0.97]"
                    >
                      💬 Chat
                      {f.unread > 0 && (
                        <span className="rounded-lg bg-[#E5484D] px-1.5 text-[10px]">{f.unread > 99 ? "99+" : f.unread}</span>
                      )}
                    </Link>
                    <button
                      type="button"
                      aria-label="More"
                      onClick={() => setMenuFor(menuFor === mk ? null : mk)}
                      className="rounded-md px-1.5 text-xl font-bold leading-none text-[#6B7A99] hover:bg-[#EEF3FA]"
                    >
                      ⋮
                    </button>
                    {menuFor === mk && (
                      <>
                        <div className="fixed inset-0 z-20" onClick={() => setMenuFor(null)} />
                        <div className="fr-solid absolute right-2 top-12 z-30 w-52 overflow-hidden rounded-xl bg-white py-1 shadow-xl ring-1 ring-black/5">
                          <button
                            type="button"
                            onClick={() => {
                              setMenuFor(null);
                              toggleFav(f.name);
                            }}
                            className="block w-full px-4 py-2.5 text-left text-sm text-[#0B1F3A] hover:bg-[#F2F6FC]"
                          >
                            {fav ? "☆ Remove from favourites" : "★ Add to favourites"}
                          </button>
                          <Link
                            href={profileHref(f.name)}
                            className="block px-4 py-2.5 text-sm text-[#0B1F3A] hover:bg-[#F2F6FC]"
                            onClick={() => setMenuFor(null)}
                          >
                            👤 View profile
                          </Link>
                          <button
                            type="button"
                            disabled={busy.has(f.name.toLowerCase())}
                            onClick={() => {
                              setMenuFor(null);
                              if (confirm(`Remove ${f.name} from your friends?`))
                                act(f.name.toLowerCase(), () => fr.remove(f.name), `${f.name} removed from friends.`);
                            }}
                            className="block w-full px-4 py-2.5 text-left text-sm text-[#E5484D] hover:bg-[#FFF1F1] disabled:opacity-40"
                          >
                            💔 Remove friend
                          </button>
                        </div>
                      </>
                    )}
                  </li>
                );
              };
              const list = (rows: Row[], k: string) => <ul key={"u" + k} className="grid gap-1.5 md:grid-cols-2">{rows.map((f) => row(f, k))}</ul>;
              if (fr.friends.length === 0) return null;
              if (letter === "★")
                return (
                  <>
                    {sec("★ FAVOURITES")}
                    {favRows.length === 0 ? <p className="text-sm text-[#6B7A99]">Tap ⋮ on a friend → ★ Add to favourites</p> : list(favRows, "f")}
                  </>
                );
              if (letter !== "ALL")
                return (
                  <>
                    {sec(letter)}
                    {list(shownFriends.filter((f) => letterOf(f.name) === letter), "l")}
                  </>
                );
              return (
                <>
                  {!q && newRows.length > 0 && (
                    <>
                      {sec("✉ NEW MESSAGES")}
                      {list(newRows, "n")}
                    </>
                  )}
                  {favRows.length > 0 && (
                    <>
                      {sec("★ FAVOURITES")}
                      {list(favRows, "f")}
                    </>
                  )}
                  {groups.map(([l, rows]) => (
                    <div key={"g" + l}>
                      {sec(l)}
                      {list([...rows], "g")}
                    </div>
                  ))}
                  {shownFriends.length === 0 && <p className="py-6 text-center text-sm text-[#6B7A99]">No friends match your search.</p>}
                </>
              );
            })()}
          </>
        )}

        {tab === "REQUESTS" && (
          <>
            <div className="mt-4 flex gap-2">
              {(
                [
                  ["INCOMING", fr.incoming.length ? `Friend requests (${fr.incoming.length})` : "Friend requests", "#3984D9"],
                  ["SENT", fr.sent.length ? `Sent requests (${fr.sent.length})` : "Sent requests", "#E9A625"],
                ] as const
              ).map(([id, label, color]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setReqTab(id)}
                  className="min-w-0 flex-1 truncate rounded-full py-2.5 text-[13px] font-bold"
                  style={{
                    color,
                    border: `${reqTab === id ? 2 : 1}px solid ${color}`,
                    backgroundColor: `${color}${reqTab === id ? "33" : "1A"}`,
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
            <ul className="mt-3 space-y-2">
              {reqTab === "INCOMING" ? (
                fr.incoming.length === 0 ? (
                  <li className="py-10 text-center text-sm text-[#6B7A99]">No friend requests.</li>
                ) : (
                  fr.incoming.map((r) => requestRow(r, true))
                )
              ) : fr.sent.length === 0 ? (
                <li className="py-10 text-center text-sm text-[#6B7A99]">No sent requests.</li>
              ) : (
                fr.sent.map((r) => requestRow(r, false))
              )}
            </ul>
          </>
        )}

        {tab === "FIND" && (
          <>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search a username or MIG ID…"
              className="mt-4 w-full rounded-2xl border border-[#D5E3F5] bg-white px-4 py-3 text-sm text-[#0B2A5B] outline-none placeholder:text-[#8A9BBC] focus:border-[#2F80ED]"
            />
            <ul className="mt-3 space-y-2">
              {search.trim().length < 2 ? (
                <li className="py-10 text-center text-sm text-[#6B7A99]">Type at least 2 letters to find someone.</li>
              ) : searching ? (
                <li className="py-10 text-center text-sm text-[#6B7A99]">Searching…</li>
              ) : results.length === 0 ? (
                <li className="py-10 text-center text-sm text-[#6B7A99]">No users found.</li>
              ) : (
                results.map((r) => {
                  const rel = fr.relationTo(r.username);
                  const k = r.username.toLowerCase();
                  return (
                    <li
                      key={r.username}
                      className={CARD}
                    >
                      <Avatar name={r.username} />
                      <Link href={profileHref(r.username)} className="min-w-0 flex-1">
                        <p className="truncate font-bold hover:text-[#2F80ED]">{r.username}</p>
                        <p className="text-xs text-[#6B7A99]">Lv.{r.level}</p>
                      </Link>
                      {rel === "friend" ? (
                        <span className="text-xs text-emerald-600">✓ Friends</span>
                      ) : rel === "sent" ? (
                        <span className="text-xs text-[#6B7A99]">Request sent</span>
                      ) : rel === "incoming" ? (
                        <button
                          type="button"
                          onClick={() => {
                            setTab("REQUESTS");
                            setReqTab("INCOMING");
                          }}
                          className="text-xs font-bold text-amber-600"
                        >
                          Wants to be friends →
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={busy.has(k)}
                          onClick={() => act(k, () => fr.send(r.username), `Friend request sent to ${r.username}.`)}
                          className="rounded-xl bg-[#2F80ED] px-4 py-1.5 text-sm font-bold text-white disabled:opacity-50"
                        >
                          {busy.has(k) ? "Sending…" : "ADD"}
                        </button>
                      )}
                    </li>
                  );
                })
              )}
            </ul>
          </>
        )}
      </section>
    </PageShell>
  );
}

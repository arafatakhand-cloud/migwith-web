"use client";

import { G3BadgeFor } from "../../_components/G3Badge";
import { NexBadge } from "../../_components/NexBadge";
import { useEffect, useState, type CSSProperties } from "react";
import { SupporterJersey } from "../../_components/SupporterBadge";
import { ProfileSongChip } from "../../_components/ProfileSongs";
import { activeSupporterTeam, supporterBackground, type SupporterTeam } from "../../../lib/supporterTeams";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type DocumentData,
} from "firebase/firestore";
import { db, functions } from "../../../lib/firebase";
import { useLiveOnline } from "../../../lib/liveOnline";
import { httpsCallable } from "firebase/functions";
import { useCurrentUser } from "../../../lib/useCurrentUser";
import { chatHref } from "../../../lib/privateChat";
import { useFriendRequests } from "../../../lib/friends";
import { PostBellButton } from "../../_components/PostBell";
import { latestGifts } from "../../../lib/giftActivity";
import { openReport } from "../../_components/ReportDialog";
import { PageShell } from "../../_components/PageShell";
import { ProfilePeopleList } from "../../_components/ProfilePeopleList";
import { BackButton } from "../../_components/BackButton";
import { useProfileAchievements } from "../../_components/Achievements";
import { badgeForLevel, roleBadgesFor } from "../../../lib/rooms";
import { useBadgeImages } from "../../../lib/badgeImages";
import { RainbowName } from "../../_components/RainbowName";
import { useSpecialColors } from "../../../lib/specialColor";
import { useIsClassic } from "../../../lib/uiStyle";
import { getBlockedNames, getProfileDetails, setBlocked, UNBLOCKABLE_TEXT, useBlockSets } from "../../../lib/blocks";

// 👀 opening someone's profile tells them (once a day, unless I visit quietly — the server decides)
const profileViewCall = httpsCallable<{ action: "view"; username: string }, { told?: boolean }>(functions, "profileView");
const getFriendCount = httpsCallable<{ username: string }, { count: number; footprints?: number; voters?: number }>(functions, "getFriendCount");

// Same profile as the app's ProfilePage (MainActivity.kt): the users/{uid}
// document found by username, plus friends / followers / footprints counted by
// queries. Follow, block, votes and footprints only ever write the viewer's OWN doc.

type Profile = {
  uid: string;
  /** ⚽ Supporter Colours team, while it lasts */
  supporter: SupporterTeam | null;
  fullName: string;
  photoUrl: string;
  coverPhotoUrl: string;
  level: number;
  role: string;
  secondRole?: string;
  nex?: boolean;
  bio: string;
  country: string;
  relationship: string;
  gender: string;
  age: number;
  memberSince: string;
  joinedAtMs: number;
  /** Online / Away / Busy / Offline, like the app. */
  presence: "Online" | "Away" | "Busy" | "Offline";
  /** 🟢 what presenceLabel was made from (the live heartbeat can update it) */
  presenceRaw: string;
  lastActiveMs: number;
  statusMessage: string;
  // 🔒 Settings › Privacy › Profile lock: only friends see the profile
  locked: boolean;
  gifts: number;
  votes: number;
  following: number;
};

type GiftEntry = { sent: boolean; other: string; giftName: string; at: number };

function profileImageUrl(d: DocumentData): string {
  for (const key of ["photoUrl", "profilePic", "avatarUrl", "imageUrl"]) {
    const v = String(d[key] || "").trim();
    if (v) return v;
  }
  return "";
}

function toMs(v: any): number {
  if (!v) return 0;
  if (typeof v.toMillis === "function") return v.toMillis();
  if (typeof v === "number") return v;
  return 0;
}

function ageFrom(dob: string): number {
  const [y, m, d] = dob.trim().split("-").map(Number);
  if (!y || !m || !d) return -1;
  const now = new Date();
  let years = now.getFullYear() - y;
  const month = now.getMonth() + 1;
  if (month < m || (month === m && now.getDate() < d)) years--;
  return years >= 1 && years <= 120 ? years : -1;
}

function roleInfo(raw: string): { label: string; color: string; icon?: string } | null {
  const key = raw.trim().toLowerCase().replace(/[- ]/g, "_");
  if (["owner", "ceo", "executive", "executive_board"].includes(key)) return { label: "Owner", color: "#D4AF37" };
  if (["admin", "administrator", "superadmin"].includes(key)) return { label: "Admin", color: "#F39C12" };
  if (key === "staff") return { label: "Staff", color: "#1E9E4F" };
  if (key === "mentor") return { label: "Mentor", color: "#E0303F" };
  if (key === "merchant") return { label: "Merchant", color: "#9C27B0" };
  if (key === "elite" || key === "elite_user") return { label: "Honor Member", color: "#1565D8" };
  if (["country_representative", "countryrep", "country_rep"].includes(key)) return { label: "Country Representative", color: "#9E6011", icon: "🌍" };
  return null;
}

const sameName = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

// Online = active in the last 90 seconds and not Offline / Invisible (like the app).
function presenceLabel(raw: string, lastActiveMs: number): Profile["presence"] {
  const st = raw.trim().toUpperCase();
  if (Date.now() - lastActiveMs >= 90_000 || st === "OFFLINE" || st === "INVISIBLE") return "Offline";
  if (st === "BUSY") return "Busy";
  if (st === "AWAY") return "Away";
  return "Online";
}

const PRESENCE_DOT: Record<Profile["presence"], [string, string]> = {
  Online: ["#B6F25A", "#3E9E12"],
  Busy: ["#FF8A80", "#C62828"],
  Away: ["#FFD180", "#E08A00"],
  Offline: ["#D0D4DA", "#8A9099"],
};

// One rounded "bubble" tile in its own colour (the app's migTile): big round
// corners, glossy dome, a shine dot and an icon on top.
// 🎨 P1: a small coloured 6D chip in the profile's details card
function Chip6d({ bg, fg, lip, children }: { bg: string; fg: string; lip: string; children: React.ReactNode }) {
  return (
    <span className="inline-flex max-w-full items-center truncate rounded-full px-2.5 py-[5px] text-[12px] font-extrabold" style={{ background: bg, color: fg, boxShadow: `0 2px 0 ${lip}` }}>
      {children}
    </span>
  );
}

function Tile({ value, label, tint, icon, onClick }: { value: string; label: string; tint: string; icon: string; onClick?: () => void }) {
  // 📟 Classic: same colours, numbers and white text as Modern, but a classic
  // box: square corners, flat, no gloss.
  const classic = useIsClassic();
  if (!classic) {
    // ✨ Modern (design 7+8 B): a white card with a navy top band (icon) and a
    // line in the tile's colour, the number in that colour — solid, never see-through.
    // 🎨 P1 · 6D: a white tile standing on two layers of its own colour, the number in that colour
    const deep = `color-mix(in srgb, ${tint} 85%, black)`;
    const body = (
      <>
        {/* 📏 2026-12-01 (miglife picked A, same as the app): about half as tall — the icon
            and the number side by side, the name under them */}
        <span className="flex items-center justify-center gap-[3px] pt-1">
          <span className="text-[12px] leading-[15px]">{icon}</span>
          <span className="text-[14px] font-black leading-[17px]" style={{ color: deep }}>
            {value}
          </span>
        </span>
        <span className="block truncate px-0.5 pb-1 text-[10px] font-bold leading-[13px] text-[#5B6B8C]">{label}</span>
      </>
    );
    const style6d = {
      background: `linear-gradient(180deg, #fff, color-mix(in srgb, ${tint} 8%, white))`,
      boxShadow: `inset 0 2px 0 #fff, 0 2px 0 color-mix(in srgb, ${tint} 55%, transparent), 0 4px 0 color-mix(in srgb, ${tint} 25%, transparent)`,
    } as CSSProperties;
    const cls7 = "pf-tile7 pf6d-tile relative mb-1 block min-w-0 overflow-hidden rounded-[14px] text-center";
    return onClick ? (
      <button type="button" onClick={onClick} style={style6d} className={`${cls7} transition active:translate-y-0.5`}>
        {body}
      </button>
    ) : (
      <div style={style6d} className={cls7}>
        {body}
      </div>
    );
  }
  const style = {
    "--tint": tint,
    background: `linear-gradient(180deg, color-mix(in srgb, ${tint} 70%, white), ${tint}, color-mix(in srgb, ${tint} 65%, black))`,
    borderColor: `color-mix(in srgb, ${tint} 60%, black)`,
    boxShadow: "0 1px 2px rgba(0,0,0,.3)",
  } as CSSProperties;
  const inner = (
    <>
      <span className="relative block text-[15px] leading-[17px]">{icon}</span>
      <span className="pf-val relative block text-[19px] font-extrabold leading-[21px] [text-shadow:0_2px_3px_rgba(0,0,0,.55)]">{value}</span>
      <span className="pf-lab relative block text-[13px] font-semibold [text-shadow:0_1.5px_2px_rgba(0,0,0,.5)]">{label}</span>
    </>
  );
  const cls = "relative flex h-[76px] min-w-0 flex-col items-center justify-center overflow-hidden rounded border text-white";
  return onClick ? (
    <button type="button" onClick={onClick} className={`${cls} transition active:translate-y-0.5 active:scale-[.97]`} style={style}>
      {inner}
    </button>
  ) : (
    <div className={cls} style={style}>
      {inner}
    </div>
  );
}

export default function ProfilePage() {
  const params = useParams<{ username: string }>();
  const router = useRouter();
  const { user, username: me, loading } = useCurrentUser();
  const raw = decodeURIComponent(params.username);
  // "/profile/me" opens your own profile.
  const username = raw === "me" ? me : raw;
  const isOwn = !!me && sameName(username, me);
  // 🚫 a block works both ways: neither of us sees the other's profile
  const blockSets = useBlockSets(user?.uid);
  const classic = useIsClassic();
  const badgeImages = useBadgeImages(!!user);
  // 📟 Classic: the main button keeps its colour with navy text and a light frame (like the app).
  const mainBtnInk = classic ? "border-[#C9D2DE] text-[#16315F]" : "border-[#B8350A] text-white";

  const [profile, setProfile] = useState<Profile | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [friends, setFriends] = useState(0);
  const [followers, setFollowers] = useState(0);
  const [footprints, setFootprints] = useState(0);
  // Votes work like footprints: a voter adds this username to their OWN
  // "votedProfiles" list (+ votedAt.<name> time); the owner can see who.
  const [voters, setVoters] = useState(0);
  const [hasVoted, setHasVoted] = useState(false);
  const [giftCount, setGiftCount] = useState(0);
  const [blogCount, setBlogCount] = useState(0);
  const [peopleList, setPeopleList] = useState<"footprints" | "votes" | null>(null);
  // Days left on an active mentor tag (0 = no end date), or null when not tagged.
  const [taggedDays, setTaggedDays] = useState<number | null>(null);
  const [gifts, setGifts] = useState<GiftEntry[]>([]);
  const [isFollowing, setIsFollowing] = useState(false);
  const [isBlocked, setIsBlocked] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [moreOpen, setMoreOpen] = useState(false);
  const fr = useFriendRequests(me);
  const relation = fr.relationTo(username);
  const badges = useProfileAchievements(profile?.uid, isOwn);
  // 🟢 their heartbeat from miGlife's server (liveOnline), on top of Firestore's
  const liveAt = useLiveOnline(isOwn ? [] : [username]);
  const special = useSpecialColors();

  const friendAction = async () => {
    setBusy("friend");
    setError("");
    try {
      if (relation === "none") await fr.send(username);
      else if (relation === "incoming") {
        const r = fr.incoming.find((x) => sameName(x.from, username));
        if (r) {
          await fr.accept(r);
          setFriends((c) => c + 1);
        }
      } else if (relation === "sent") {
        const r = fr.sent.find((x) => sameName(x.to, username));
        if (r) await fr.cancel(r);
      } else if (relation === "friend" && confirm(`Remove ${username} from your friends?`)) {
        await fr.remove(username);
        setFriends((c) => Math.max(0, c - 1));
      }
    } catch (err: any) {
      setError(err?.message || "Something went wrong. Please try again.");
    } finally {
      setBusy("");
    }
  };

  useEffect(() => {
    if (!user || !username || !me || isOwn) return;
    profileViewCall({ action: "view", username }).catch(() => {});
  }, [user, username, me, isOwn]);

  // The profile document.
  useEffect(() => {
    if (!user || !username) return;
    setProfile(null);
    setNotFound(false);
    getDocs(query(collection(db, "profiles"), where("username", "==", username), limit(1)))
      .then(async (snap) => {
        const d = snap.docs[0];
        if (!d) {
          setNotFound(true);
          return;
        }
        // 🔒 the details come from profile_details/{uid} (empty if they are
        // hidden from me); an account not moved yet still has them on users/{uid}
        const det = await getProfileDetails(d.id);
        const x = { ...d.data() };
        (Object.keys(det) as (keyof typeof det)[]).forEach((k) => {
          if (det[k]) x[k] = det[k];
        });
        const created = toMs(x.createdAt);
        setProfile({
          uid: d.id,
          supporter: activeSupporterTeam(x.supporterTeam, x.supporterUntil),
          locked: x.profileLocked === true,
          fullName: String(x.fullName || "").trim(),
          photoUrl: profileImageUrl(x),
          coverPhotoUrl: String(x.coverPhotoUrl || "").trim(),
          level: Number(x.level || 1),
          role: String(x.membershipRole || x.memberType || x.role || ""),
          nex: x.nex === true,
          // 🛒 a second role (a Staff member who is also a Merchant …): its own chip
          secondRole: (() => {
            const main = String(x.membershipRole || x.memberType || x.role || "").trim().toLowerCase();
            const all = [x.membershipRole, x.memberType, x.role, ...(Array.isArray(x.roles) ? x.roles : [])].map((r) => String(r || "").trim().toLowerCase());
            return all.find((r) => (r === "merchant" || r === "mentor") && r !== main) || "";
          })(),
          bio: String(x.bio || "").trim(),
          country: String(x.country || "").trim(),
          relationship: String(x.relationship || "").trim(),
          gender: String(x.gender || "").trim(),
          age: ageFrom(String(x.dateOfBirth || "")),
          joinedAtMs: created,
          memberSince: created
            ? new Date(created).toLocaleDateString(undefined, { month: "long", year: "numeric" })
            : "",
          // your OWN profile: you are here right now, so your chosen status shows
          // (the last heartbeat can be a little old the moment the page opens)
          presence: presenceLabel(String(x.presenceStatus || ""), d.id === user?.uid ? Date.now() : toMs(x.lastActiveAt)),
          presenceRaw: String(x.presenceStatus || ""),
          lastActiveMs: d.id === user?.uid ? Date.now() : toMs(x.lastActiveAt),
          statusMessage: String(x.statusMessage || "").trim(),
          gifts: Array.isArray(x.unlockedGifts)
            ? x.unlockedGifts.reduce((s: number, g: any) => s + Number(g?.quantity || 0), 0)
            : 0,
          votes: Number(x.voteCount || 0),
          following: Array.isArray(x.following) ? x.following.length : 0,
        });
      })
      .catch((err) => {
        console.error(err);
        // show the reason too (the Firebase code or message), so it can be found
        const why = String(err?.code || err?.message || "").slice(0, 160);
        setError(`Could not load this profile.${why ? ` (${why})` : ""}`);
      });
  }, [user, username]);

  // Counts and gift history.
  useEffect(() => {
    if (!user || !username) return;
    const users = collection(db, "profiles");
    getDocs(query(users, where("following", "array-contains", username)))
      .then((s) => setFollowers(s.size))
      .catch(() => {});
    // Gifts really received (gift_activity), as the app counts them.
    getCountFromServer(query(collection(db, "gift_activity"), where("toUsername", "==", username)))
      .then((s) => setGiftCount(s.data().count))
      .catch(() => {});
    // 📝 how many blog posts
    getCountFromServer(query(collection(db, "blog_posts"), where("author", "==", username)))
      .then((s) => setBlogCount(s.data().count))
      .catch(() => {});

    // 🔒 friend lists are private: the server sends only the number
    // (👣 footprints and ❤️ votes too: who = the owner only, everyone sees the numbers)
    getFriendCount({ username })
      .then((r) => {
        setFriends(Number(r.data?.count || 0));
        setFootprints(Number(r.data?.footprints || 0));
        setVoters(Number(r.data?.voters || 0));
      })
      .catch(() => {});

    getDocs(
      query(
        collection(db, "mentor_tagged"),
        where("taggedUsername", "==", username),
        where("status", "==", "active"),
        limit(10)
      )
    )
      .then((s) => {
        const now = Date.now();
        const active = s.docs.map((d) => toMs(d.get("expiresAt"))).filter((ms) => ms <= 0 || ms > now);
        if (active.length === 0) return setTaggedDays(null);
        const ends = Math.max(...active);
        setTaggedDays(active.some((ms) => ms <= 0) ? 0 : Math.ceil((ends - now) / 86_400_000));
      })
      .catch(() => {});

    Promise.all([latestGifts("fromUsername", username, 10, isOwn), latestGifts("toUsername", username, 10, isOwn)])
      .then(([sent, got]) => {
        const list: GiftEntry[] = [
          ...sent.map((d) => ({
            sent: true,
            other: String(d.get("toUsername") || ""),
            giftName: String(d.get("giftName") || ""),
            at: toMs(d.get("createdAt")),
          })),
          ...got.map((d) => ({
            sent: false,
            other: String(d.get("fromUsername") || ""),
            giftName: String(d.get("giftName") || ""),
            at: toMs(d.get("createdAt")),
          })),
        ].filter((g) => g.other && g.giftName);
        setGifts(list.sort((a, b) => b.at - a.at).slice(0, 6));
      })
      .catch(() => {});
  }, [user, username, isOwn]);

  // My follow / block state for this person, and leave a footprint.
  useEffect(() => {
    if (!user || !username || !me || isOwn) return;
    getBlockedNames(user.uid)
      .then((names) => setIsBlocked(names.some((n) => sameName(n, username))))
      .catch(() => {});
    const ref = doc(db, "users", user.uid);
    getDoc(ref)
      .then((snap) => {
        const list = (k: string) => ((snap.get(k) as unknown[]) || []).filter((v): v is string => typeof v === "string");
        setIsFollowing(list("following").some((n) => sameName(n, username)));
      })
      .catch(() => {});
    // 🔒 👣 my footprint + ❤️ my vote live under THEIR name (profile_visits /
    // profile_votes/{name}/by/{me}); only they see who
    const key = username.toLowerCase();
    getDoc(doc(db, "profile_votes", key, "by", user.uid))
      .then((v) => setHasVoted(v.exists()))
      .catch(() => {});
    setDoc(doc(db, "profile_visits", key, "by", user.uid), { username: me, at: serverTimestamp() }).catch(() => {});
  }, [user, username, me, isOwn]);

  // Vote / remove my vote. Only MY document is written: votedProfiles and
  // votedAt.<name>, same as the app.
  const toggleVote = async () => {
    if (!user || isOwn) return;
    setBusy("vote");
    setError("");
    try {
      // 🔒 profile_votes/{name}/by/{me} — only they see who voted
      const ref = doc(db, "profile_votes", username.toLowerCase(), "by", user.uid);
      const already = (await getDoc(ref)).exists();
      if (already) await deleteDoc(ref);
      else await setDoc(ref, { username: me, at: serverTimestamp() });
      setHasVoted(!already);
      setVoters((c) => Math.max(0, c + (already ? -1 : 1)));
    } catch (err) {
      console.error(err);
      setError("Something went wrong. Please try again.");
    } finally {
      setBusy("");
    }
  };

  // Edit one of MY lists (following / blockedUsers): add or remove this username.
  const toggleMine = async (field: "following" | "blockedUsers", on: boolean) => {
    if (!user) return;
    setBusy(field);
    setError("");
    try {
      // 🔒 the block list is private now (user_blocks/{uid})
      if (field === "blockedUsers") {
        await setBlocked(user.uid, username, on);
        setIsBlocked(on);
        return;
      }
      const ref = doc(db, "users", user.uid);
      const snap = await getDoc(ref);
      const current = ((snap.get(field) as unknown[]) || []).filter((v): v is string => typeof v === "string");
      // arrayUnion / arrayRemove change only this name, so an edit made at the
      // same time elsewhere (another tab, the app) is not overwritten.
      const matches = current.filter((n) => sameName(n, username));
      if (on) {
        if (matches.length === 0) await updateDoc(ref, { [field]: arrayUnion(username) });
      } else if (matches.length > 0) {
        await updateDoc(ref, { [field]: arrayRemove(...matches) });
      }
      if (field === "following") {
        setIsFollowing(on);
        setFollowers((c) => Math.max(0, c + (on ? 1 : -1)));
      } else {
        setIsBlocked(on);
      }
    } catch (err) {
      console.error(err);
      setError((err as Error)?.message === UNBLOCKABLE_TEXT ? UNBLOCKABLE_TEXT : "Something went wrong. Please try again.");
    } finally {
      setBusy("");
    }
  };

  if (!loading && !user) {
    return (
      <PageShell light>
        <div className="mx-auto max-w-md px-6 py-20 text-center">
          <p className="text-[#35507E]">Please log in to see profiles.</p>
          <Link href="/login" className="mt-4 inline-block rounded-xl bg-[#2F80ED] px-6 py-3 font-bold text-white">
            Login
          </Link>
        </div>
      </PageShell>
    );
  }

  // Signed out (e.g. a profile link opened in another browser): say so under
  // the bar instead of "Loading…" forever.
  if (!loading && !user) {
    return (
      <PageShell light>
        <div className="flex flex-col items-center px-6 py-20 text-center">
          <p className="text-base font-bold text-[#0B2A5B]">Please re login</p>
          <p className="mt-1 text-sm text-[#5B6B8C]">You are logged out on this browser.</p>
          <Link href="/login" className="mt-4 rounded-xl bg-[#2F80ED] px-6 py-2.5 font-bold text-white">
            Login
          </Link>
        </div>
      </PageShell>
    );
  }

  if (notFound) {
    return (
      <PageShell light>
        <p className="py-20 text-center text-[#35507E]">No user named “{username}”.</p>
      </PageShell>
    );
  }

  if (!profile) {
    return (
      <PageShell light>
        <p className="py-20 text-center text-[#5B6B8C]">{error || "Loading…"}</p>
      </PageShell>
    );
  }

  // 🔒 Locked profile and I'm not their friend: name, picture and level only —
  // no details, no Message button. (Add Friend, Block and Report still work.)
  if (profile.locked && !isOwn && relation !== "friend") {
    return (
      <PageShell light>
        <div className="mx-auto flex max-w-md flex-col items-center px-6 py-14 text-center">
          {profile.photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={profile.photoUrl} alt="" className="h-24 w-24 rounded-full object-cover shadow-md" />
          ) : (
            <span className="flex h-24 w-24 items-center justify-center rounded-full bg-[#DCE6F5] text-4xl font-bold text-[#35507E]">
              {username.slice(0, 1).toUpperCase()}
            </span>
          )}
          <p className="mt-3 text-xl font-extrabold text-[#0B2A5B]">{username}</p>
          <p className="text-sm text-[#5B6B8C]">Level {profile.level}</p>
          <p className="mt-5 rounded-2xl bg-white px-4 py-3 text-sm font-semibold text-[#35507E] shadow-sm">
            🔒 This profile is locked. Only {username}&apos;s friends can see it and message them.
          </p>
          {error && <p className="mt-2 text-xs text-[#B3261E]">{error}</p>}
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <button
              type="button"
              disabled={!!busy}
              onClick={friendAction}
              className="rounded-full bg-[#2F80ED] px-5 py-2.5 text-sm font-bold text-white disabled:opacity-60"
            >
              {relation === "sent" ? "⏳ Request sent · Cancel" : relation === "incoming" ? "🤝 Accept friend request" : "🤝 Add Friend"}
            </button>
            <button
              type="button"
              onClick={() => toggleMine("blockedUsers", !isBlocked)}
              className="rounded-full bg-white px-4 py-2.5 text-sm font-bold text-rose-600 shadow-sm"
            >
              {isBlocked ? `✓ Unblock` : `🚫 Block`}
            </button>
            <button
              type="button"
              onClick={() => openReport({ kind: "user", targetUsername: username })}
              className="rounded-full bg-white px-4 py-2.5 text-sm font-bold text-rose-600 shadow-sm"
            >
              🚩 Report
            </button>
          </div>
        </div>
      </PageShell>
    );
  }

  const role = roleInfo(profile.role);
  // "Owner" is shown only on your own profile, same as the app.
  const shownRole = role && !(role.label === "Owner" && !isOwn) ? role : null;
  // 🏅 the role's own badge: miglife's uploaded picture (app_settings/badge_images)
  // when there is one, else its badge emoji (🛒 Merchant, 💼 Mentor …), like the app
  const roleEmoji = roleBadgesFor(profile.role)[0] || shownRole?.icon || "🎖";
  const roleBadgeUrl = badgeImages[roleEmoji] || "";
  const secondRole = profile.secondRole ? roleInfo(profile.secondRole) : null;
  const secondEmoji = roleBadgesFor(profile.secondRole)[0] || "🛒";
  const facts = [profile.gender, profile.age > 0 ? String(profile.age) : ""].filter(Boolean);
  const bubble = profile.statusMessage || profile.bio;
  const presence = isOwn ? profile.presence : presenceLabel(profile.presenceRaw, Math.max(profile.lastActiveMs, liveAt[username.toLowerCase()] || 0));
  const dot = PRESENCE_DOT[presence];
  // ⚽ Supporters Badge team (colours the top of the profile)
  const team = profile.supporter;
  const goBack = () => (window.history.length > 1 ? router.back() : router.push("/"));

  const menu: [string, () => void, string?][] = [["🏅 Achievements", badges.open]];
  if (isOwn) {
    menu.push(["✎ Edit Profile", () => router.push("/profile/edit")]);
    menu.push(["👣 Who viewed me", () => setPeopleList("footprints")]);
    menu.push(["❤️ Who voted for me", () => setPeopleList("votes")]);
  } else {
    menu.push(["✉️ Message", () => router.push(chatHref(username))]);
    menu.push([
      relation === "friend"
        ? "✓ Friends · Remove"
        : relation === "sent"
          ? "⏳ Request sent · Cancel"
          : relation === "incoming"
            ? "🤝 Accept friend request"
            : "🤝 Add Friend",
      friendAction,
    ]);
    menu.push([isBlocked ? `✓ Unblock ${username}` : `🚫 Block ${username}`, () => toggleMine("blockedUsers", !isBlocked), isBlocked ? "" : "text-rose-600"]);
    menu.push([`🚩 Report ${username}`, () => openReport({ kind: "user", targetUsername: username }), "text-rose-600"]);
  }

  const lowName = username.toLowerCase();
  if (!isOwn && (blockSets.mine.has(lowName) || blockSets.by.has(lowName))) {
    const iBlocked = blockSets.mine.has(lowName);
    return (
      <PageShell light>
        <div className="mx-auto max-w-md px-6 pt-20 text-center text-[#475569]">
          <div className="text-5xl">🚫</div>
          <p className="mt-3 text-[17px] font-bold text-[#1E293B]">{iBlocked ? `You blocked ${username}` : "This profile isn't available"}</p>
          <p className="mt-1 text-[13.5px]">
            {iBlocked ? "You won't see each other's messages, Migs, stories or profile." : "The link may be broken, or the profile may have been removed."}
          </p>
          {iBlocked && (
            <button
              type="button"
              disabled={busy === "blockedUsers"}
              onClick={() => toggleMine("blockedUsers", false)}
              className="mt-5 rounded-full bg-[#2563EB] px-6 py-2.5 font-bold text-white disabled:opacity-60"
            >
              ✓ Unblock {username}
            </button>
          )}
        </div>
      </PageShell>
    );
  }

  return (
    <PageShell light noTopBar>
      <div className={`mx-auto max-w-2xl bg-[#EEF3F8] pb-6 ${classic ? "" : "page-bg"}`}>
        {/* Title bar: back · miglife logo · the person's ID (📟 Classic: the orange bar) */}
        {/* stays at the top while scrolling, with a ✕ on the right (like the photo viewer) */}
        <div
          className={`sticky top-0 z-30 flex items-center gap-2 bg-gradient-to-b px-2 py-2 pt-[max(8px,env(safe-area-inset-top))] ${
            classic ? "from-[#FF9D2E] to-[#F07A00]" : "pf-bar from-[#3A3A3A] to-[#1C1C1C]"
          }`}
        >
          <BackButton variant="dark" onClick={goBack} />
          {/* (2026-12-01, miglife: the miGlife logo here was removed — back · ID only, like the app) */}
          <h1 data-notranslate className={`min-w-0 flex-1 truncate pl-1 text-[21px] font-medium ${classic ? "text-[#16315F]" : "text-white"}`}>
            {username}
          </h1>
          <button
            type="button"
            onClick={goBack}
            aria-label="Close"
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-lg font-bold ${
              classic ? "bg-white/70 text-[#16315F]" : "border border-white/70 bg-white/20 text-white"
            }`}
          >
            ✕
          </button>
        </div>

        {classic ? (
        <>
        {/* Cover photo (only when the person has one), in the same frame as the photo */}
        {/* 📟 Classic: no cover photo */}
        {profile.coverPhotoUrl && !classic && (
          <div className="bg-white px-2.5 pt-2.5">
            <div className="mig-frame aspect-[3.2] rounded-2xl">
              <div className="h-full overflow-hidden rounded-[13px] bg-gradient-to-b from-[#174EA6] to-[#0F2C55]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={profile.coverPhotoUrl} alt="" className="h-full w-full object-cover" />
              </div>
            </div>
          </div>
        )}

        {/* Photo (left, 108 × 140) + details (right). With a cover, the photo's
            frame starts right on the cover's bottom border, joined to it. */}
        {/* ⚽ Supporters Badge: this block takes the team's colours, with the
            jersey and the team's letters ("FCB") big and faint behind it. */}
        <div
          className={`relative flex gap-3 p-2.5 ${team ? "" : "bg-white"} ${classic ? "" : "pf-hero"}`}
          style={team ? { background: supporterBackground(team) } : undefined}
        >
          {team && (
            // clipped on its own layer: the photo may still reach up onto a cover
            <div className="pointer-events-none absolute inset-0 overflow-hidden">
              <span className="pointer-events-none absolute -right-6 -top-4 rotate-12 opacity-[0.18]" aria-hidden>
                <SupporterJersey team={team} size={170} />
              </span>
              <span
                className="pointer-events-none absolute -right-3 top-1/2 -translate-y-1/2 select-none text-[110px] font-black italic leading-none tracking-tighter text-white/15"
                aria-hidden
                data-notranslate
              >
                {team.mark}
              </span>
            </div>
          )}
          {/* ROUND photo (like the rest of the app). With a cover photo it sits
              half on the cover's bottom edge, Facebook-style — except on a
              Supporters Badge profile, where it sits fully on the team colours. */}
          {/* 📟 Classic: a square photo with a plain grey frame. */}
          <div
            className={`relative z-10 h-[112px] w-[112px] shrink-0 ${
              classic ? "rounded bg-gradient-to-b from-[#C9CED6] to-[#9AA3AE] p-[3px] shadow" : "mig-frame rounded-full"
            } ${profile.coverPhotoUrl && !team && !classic ? "-mt-[60px]" : ""}`}
          >
            <div className={`h-full overflow-hidden bg-[#E8EEF5] ${classic ? "rounded-sm border-[1.5px] border-white/95" : "rounded-full"}`}>
              {profile.photoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={profile.photoUrl} alt={username} className="h-full w-full object-cover" />
              ) : (
                <span className="flex h-full w-full items-center justify-center text-[42px] font-bold text-[#8FA3BF]">
                  {username.slice(0, 1).toUpperCase()}
                </span>
              )}
            </div>
          </div>
          <div className={`pf-ink relative min-w-0 flex-1 text-[15px] ${team ? "text-white" : "text-[#333]"}`}>
            <div className="flex items-center gap-1.5">
              {special.has(username) ? (
                // 🌈 Special Edition Colour / miglife
                <RainbowName name={username} style={special.styleOf(username)} className="truncate text-xl" />
              ) : (
                <span
                  data-notranslate
                  className={`pf-name truncate text-xl font-bold ${team ? "text-white" : "text-[#3AA0E0]"}`}
                  style={team ? { textShadow: "0 1px 3px rgba(0,0,0,.35)" } : undefined}
                >
                  {username}
                </span>
              )}
              {shownRole && (
                <span
                  className={`shrink-0 text-[13px] font-bold ${team ? "rounded-full bg-white/90 px-2 py-0.5 shadow-sm" : ""}`}
                  style={{ color: shownRole.color }}
                >
                  <G3BadgeFor emoji={roleEmoji} images={roleBadgeUrl ? { [roleEmoji]: roleBadgeUrl } : {}} />{" "}
                  {shownRole.label}
                </span>
              )}
            </div>
            {profile.fullName && !sameName(profile.fullName, username) && (
              <p data-notranslate className={`pf-sub truncate text-base ${team ? "text-white/80" : "text-[#6E6E6E]"}`}>{profile.fullName}</p>
            )}
            <p className="mt-1 flex items-center gap-1.5">
              <span
                className="h-[15px] w-[15px] rounded-full border"
                style={{ background: `radial-gradient(circle at 35% 35%, ${dot[0]}, ${dot[1]})`, borderColor: dot[1] }}
              />
              {presence}
            </p>
            <p className="mt-1">
              miGlife Level {profile.level} <span className="text-base">{badgeForLevel(profile.level)}</span>
            </p>
            {profile.supporter && (
              // ⚽ Supporter Colours: the team as a badge
              <p className="mt-1.5">
                <span
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/90 px-2 py-[3px] text-[12px] font-extrabold shadow-sm"
                  style={{ color: profile.supporter.text }}
                >
                  <SupporterJersey team={profile.supporter} size={18} />
                  {profile.supporter.name} supporter
                </span>
              </p>
            )}
            {/* 🎵 Profile Song — plays once when the profile opens */}
            <ProfileSongChip username={username} classic />
            {facts.length > 0 && <p className="mt-1 truncate">{facts.join(", ")}</p>}
            {profile.relationship && <p className="mt-0.5 truncate text-sm">💍 {profile.relationship}</p>}
            {profile.memberSince && <p className="mt-0.5 truncate text-sm">🗓 Member since {profile.memberSince}</p>}
            {profile.country && <p className="mt-0.5 truncate text-sm">📍 {profile.country}</p>}
            {taggedDays !== null && (
              <p className="mt-0.5 truncate text-sm">🎓 {isOwn && taggedDays > 0 ? `Tagged · ${taggedDays}d left` : "Tagged"}</p>
            )}
            {bubble && (
              <div className="mt-1.5">
                {/* 📟 Classic: light grey speech bubble with navy text */}
                <span
                  className={`ml-[34px] block h-0 w-0 border-x-[7px] border-b-[7px] border-x-transparent ${classic ? "border-b-[#E3E8EE]" : "border-b-[#5E5E5E]"}`}
                />
                <p
                  data-notranslate
                  className={`whitespace-pre-wrap rounded-lg px-2.5 py-1.5 text-sm ${classic ? "bg-[#E3E8EE] text-[#16315F]" : "bg-[#5E5E5E] text-white"}`}
                >
                  {bubble}
                </p>
              </div>
            )}
            <div className="mt-2.5 flex items-center gap-2">
              {isOwn ? (
                <Link
                  href="/profile/edit"
                  className={`rounded-lg border bg-gradient-to-b from-[#FF9A3C] to-[#E8480C] px-[26px] py-2 text-base font-medium ${mainBtnInk}`}
                >
                  Edit Profile
                </Link>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={!!busy}
                    onClick={() => toggleMine("following", !isFollowing)}
                    className={`rounded-lg border px-[26px] py-2 text-base font-medium disabled:opacity-60 ${mainBtnInk} ${
                      isFollowing ? "bg-gradient-to-b from-[#9A9A9A] to-[#6A6A6A]" : "bg-gradient-to-b from-[#FF9A3C] to-[#E8480C]"
                    }`}
                  >
                    {busy === "following" ? "…" : isFollowing ? "Unfollow" : "Follow"}
                  </button>
                  <button
                    type="button"
                    disabled={!!busy}
                    onClick={toggleVote}
                    aria-label={hasVoted ? "Remove vote" : "Vote"}
                    className={`flex h-[38px] w-[38px] items-center justify-center rounded-lg text-[17px] disabled:opacity-60 ${
                      hasVoted ? "bg-[#E0303F]" : classic ? "bg-[#F4F6F9]" : "bg-[#6A6A6A]"
                    }`}
                  >
                    {hasVoted ? "❤️" : "🤍"}
                  </button>
                  {/* 🔔 notify me about this friend's new posts */}
                  {relation === "friend" && <PostBellButton username={username} classic={classic} />}
                  {/* ••• Add Friend / Block / Report (was the "More" tile) */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setMoreOpen((o) => !o)}
                      aria-label="More"
                      className={`flex h-[38px] w-[38px] items-center justify-center rounded-lg text-[17px] font-bold ${
                        classic ? "bg-[#F4F6F9] text-[#16315F]" : "bg-[#6A6A6A] text-white"
                      }`}
                    >
                      •••
                    </button>
                    {moreOpen && (
                      <>
                        <button type="button" aria-label="Close" className="fixed inset-0 z-30 cursor-default" onClick={() => setMoreOpen(false)} />
                        <div className="absolute right-0 top-full z-40 mt-1 w-56 overflow-hidden rounded-xl bg-white py-1 shadow-xl ring-1 ring-black/10">
                          {menu.map(([label, act, cls]) => (
                            <button
                              key={label}
                              type="button"
                              disabled={!!busy}
                              onClick={() => {
                                setMoreOpen(false);
                                act();
                              }}
                              className={`block w-full px-4 py-2.5 text-left text-[15px] hover:bg-[#F1F5FB] disabled:opacity-50 ${cls || "text-[#0B1F3A]"}`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
        </>
 ) : (
        <>
        {/* ✨ Modern profile ("C"): a cover with a curved bottom edge and a passing
            shine, the photo in a story-style ring with a level tag, name + chips
            beside it, the details in a glass box (with the team's crest faint
            behind), round buttons. 📟 Classic keeps its own look below. */}
        <div className="relative h-[190px] overflow-hidden [clip-path:ellipse(85%_100%_at_50%_0%)]">
          {profile.coverPhotoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={profile.coverPhotoUrl} alt="" className="h-full w-full object-cover" />
          ) : (
            <div
              className="h-full w-full"
              style={{
                background: team
                  ? `radial-gradient(40% 60% at 25% 30%, rgba(255,255,255,.35), transparent 70%), linear-gradient(120deg, ${team.c1}, ${team.c2})`
                  : "radial-gradient(35% 55% at 25% 30%, rgba(255,255,255,.45), transparent 70%), radial-gradient(30% 50% at 78% 60%, rgba(255,255,255,.35), transparent 70%), linear-gradient(120deg, #1565D8, #7B5CF0 60%, #FF7EB6)",
              }}
            />
          )}
          <span className="pf-cover-shine pointer-events-none absolute inset-y-0 w-[30%]" aria-hidden />
        </div>

        <div className="relative z-10 -mt-[58px] flex items-end gap-3.5 px-4">
          {/* photo in a story ring + LV tag */}
          <div className="relative h-[118px] w-[118px] shrink-0">
            <span
              className="absolute -inset-[6px] rounded-full"
              style={{ background: "conic-gradient(from 40deg, #F58529, #DD2A7B, #8134AF, #515BD4, #F58529)" }}
            />
            <span className="absolute -inset-[2px] rounded-full bg-white" />
            <div className="relative h-full w-full overflow-hidden rounded-full border-[3px] border-white bg-[#E8EEF5]">
              {profile.photoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={profile.photoUrl} alt={username} className="h-full w-full object-cover" />
              ) : (
                <span className="flex h-full w-full items-center justify-center text-[44px] font-bold text-[#8FA3BF]">
                  {username.slice(0, 1).toUpperCase()}
                </span>
              )}
            </div>
            <span className="absolute -bottom-[10px] left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border-2 border-white bg-gradient-to-r from-[#FFE9A8] to-[#FFD36B] px-2 py-px text-[11px] font-black text-[#7A4B00] shadow">
              LV {profile.level} {badgeForLevel(profile.level)}
            </span>
          </div>
        </div>
        {/* ✨ (miglife "A · 6D"): the name and chips on their own lines UNDER the photo, so the
            cover's curve never cuts the name; a thick 6D name and chips standing on a coloured lip */}
        <div className="px-4 pt-4">
          {special.has(username) ? (
            <RainbowName name={username} style={special.styleOf(username)} className="block truncate text-[27px]" />
          ) : (
            <p
              data-notranslate
              className="pf-name truncate bg-gradient-to-r from-[#1D4ED8] to-[#7C3AED] bg-clip-text pb-1 text-[27px] font-black leading-tight text-transparent"
              // (2026-11) one soft shadow: the 3 stacked ones made short names ("life") blurry
              style={{ filter: "drop-shadow(0 2px 3px rgba(30,27,107,.25))", letterSpacing: ".5px" }}
            >
              {username}
            </p>
          )}
          {profile.fullName && !sameName(profile.fullName, username) && (
            <p data-notranslate className="mt-0.5 truncate text-[13px] font-semibold text-[#35507E]">{profile.fullName}</p>
          )}
          <div className="mt-2.5 flex flex-wrap gap-2">
            {shownRole && (
              <span
                className="pf-chip inline-flex items-center gap-1 rounded-full bg-gradient-to-b from-white to-[#F4F7FC] px-3 py-[5px] text-[13px] font-extrabold"
                style={{ color: shownRole.color, boxShadow: `0 3px 0 color-mix(in srgb, ${shownRole.color} 65%, transparent), 0 5px 0 color-mix(in srgb, ${shownRole.color} 35%, transparent)` }}
              >
                <G3BadgeFor emoji={roleEmoji} images={roleBadgeUrl ? { [roleEmoji]: roleBadgeUrl } : {}} />
                {shownRole.label}
              </span>
            )}
            {secondRole && (
              // 🛒 a second role (a Staff member who is also a Merchant …)
              <span
                className="pf-chip inline-flex items-center gap-1 rounded-full bg-gradient-to-b from-white to-[#F4F7FC] px-3 py-[5px] text-[13px] font-extrabold"
                style={{ color: secondRole.color, boxShadow: `0 3px 0 color-mix(in srgb, ${secondRole.color} 65%, transparent), 0 5px 0 color-mix(in srgb, ${secondRole.color} 35%, transparent)` }}
              >
                <G3BadgeFor emoji={secondEmoji} images={badgeImages[secondEmoji] ? { [secondEmoji]: badgeImages[secondEmoji] } : {}} />
                {secondRole.label}
              </span>
            )}
            {special.winner(username) && (
              <span className="pf-chip inline-flex items-center gap-1 rounded-full bg-gradient-to-b from-white to-[#F4F7FC] px-3 py-[5px] text-[13px] font-extrabold text-[#D3283A]">
                🎄 Contest Winner
              </span>
            )}
            {/* 💠 NEX: an extra title, next to the role chips */}
            {profile.nex && <NexBadge size={30} />}
            {team && (
              <span
                className="pf-chip inline-flex items-center gap-1 rounded-full bg-gradient-to-b from-white to-[#F4F7FC] px-3 py-[5px] text-[13px] font-extrabold"
                style={{ color: team.text, boxShadow: `0 3px 0 color-mix(in srgb, ${team.text} 65%, transparent), 0 5px 0 color-mix(in srgb, ${team.text} 35%, transparent)` }}
                title={`${team.name} supporter`}
              >
                <SupporterJersey team={team} size={16} />
                {team.mark} supporter
              </span>
            )}
          </div>
        </div>

        <div className="px-4 pt-[18px]">
          {/* 💬 (miglife "B"): the status message first, as a navy chat bubble */}
          {bubble && (
            <div className="mb-3 rounded-[18px] rounded-bl-[6px] bg-[#0B2A5B] px-3.5 py-2.5 text-white shadow-[0_4px_0_#051634]">
              <span className="block text-[10.5px] font-bold tracking-wide opacity-70">💬 STATUS</span>
              <p data-notranslate className="whitespace-pre-wrap text-[14px] leading-snug">{bubble}</p>
            </div>
          )}
          {/* the details: a tidy list (icon · label · value) on a white 6D card, the team's crest faint behind */}
          <div className="pf-info-glass pf6d-card relative overflow-hidden rounded-[20px] px-3.5 py-1 text-[#0B2A5B]">
            {team && (
              <span className="pointer-events-none absolute -right-4 -top-6 rotate-12 opacity-[0.17]" aria-hidden>
                <SupporterJersey team={team} size={150} />
              </span>
            )}
            <div className="relative">
              {(() => {
                const rows: [React.ReactNode, string, React.ReactNode, string?][] = [
                  [
                    <span key="d" className="inline-block h-[12px] w-[12px] rounded-full" style={{ background: `radial-gradient(circle at 35% 35%, ${dot[0]}, ${dot[1]})` }} />,
                    "Status",
                    presence,
                    presence === "Online" ? "#15803D" : presence === "Offline" ? "#6B7A99" : "#B45309",
                  ],
                ];
                // (2026-11) no "⚽ Supports" row: the "… supporter" chip under the name already says it
                const rel = [profile.relationship, facts.join(", ")].filter(Boolean).join(" · ");
                if (rel) rows.push(["💙", "Relationship", rel]);
                if (profile.country) rows.push(["📍", "From", profile.country]);
                if (profile.memberSince) rows.push(["🗓", "Joined", profile.memberSince]);
                if (taggedDays !== null) rows.push(["🎓", "Tagged", isOwn && taggedDays > 0 ? `${taggedDays}d left` : "Yes", "#A16207"]);
                return rows.map(([icon, label, value, color], i) => (
                  <div key={label} className={`flex items-center gap-3 py-2.5 ${i < rows.length - 1 ? "border-b border-[#EEF3F8]" : ""}`}>
                    <span className="flex w-5 justify-center text-[15px]">{icon}</span>
                    <span className="w-[92px] shrink-0 text-[12.5px] font-bold text-[#6B7FA0]">{label}</span>
                    <span className="ml-auto min-w-0 truncate text-right text-[13.5px] font-extrabold" style={{ color: color || "var(--ink-strong, #0B2A5B)" }} data-notranslate>
                      {value}
                    </span>
                  </div>
                ));
              })()}
              {/* 🎵 Profile Song — plays once when the profile opens */}
              <div className="pb-2">
                <ProfileSongChip username={username} />
              </div>
            </div>
          </div>

          {/* round buttons */}
          <div className="mt-3 flex items-center gap-2">
            {isOwn ? (
              <Link
                href="/profile/edit"
                className="flex h-[44px] flex-1 items-center justify-center rounded-[16px] bg-gradient-to-b from-[#FF9A4D] to-[#EA580C] text-[16px] font-extrabold text-white shadow-[inset_0_2px_0_rgba(255,255,255,.35),0_4px_0_#B8430A,0_8px_14px_-6px_#B8430A] transition active:translate-y-[2px]"
              >
                ✎ Edit Profile
              </Link>
            ) : (
              <>
                <button
                  type="button"
                  disabled={!!busy}
                  onClick={() => toggleMine("following", !isFollowing)}
                  className={`h-[44px] flex-1 rounded-[16px] text-[16px] font-extrabold text-white transition active:translate-y-[2px] disabled:opacity-60 ${
                    isFollowing
                      ? "bg-gradient-to-b from-[#A8B3C3] to-[#6B7A99] shadow-[0_4px_0_#55657F]"
                      : "bg-gradient-to-b from-[#FF9A4D] to-[#EA580C] shadow-[inset_0_2px_0_rgba(255,255,255,.35),0_4px_0_#B8430A,0_8px_14px_-6px_#B8430A]"
                  }`}
                >
                  {busy === "following" ? "…" : isFollowing ? "Unfollow" : "Follow"}
                </button>
                <button
                  type="button"
                  disabled={!!busy}
                  onClick={toggleVote}
                  aria-label={hasVoted ? "Remove vote" : "Vote"}
                  className={`pf-round flex h-[44px] w-[44px] items-center justify-center rounded-full text-[18px] disabled:opacity-60 ${hasVoted ? "!bg-[#E0303F]" : ""}`}
                >
                  {hasVoted ? "❤️" : "🤍"}
                </button>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setMoreOpen((o) => !o)}
                    aria-label="More"
                    className="pf-round flex h-[44px] w-[44px] items-center justify-center rounded-full text-[17px] font-black text-[#0B2A5B]"
                  >
                    •••
                  </button>
                  {moreOpen && (
                    <>
                      <button type="button" aria-label="Close" className="fixed inset-0 z-30 cursor-default" onClick={() => setMoreOpen(false)} />
                      <div className="absolute right-0 top-full z-40 mt-1 w-56 overflow-hidden rounded-xl bg-white py-1 shadow-xl ring-1 ring-black/10">
                        {menu.map(([label, act, cls]) => (
                          <button
                            key={label}
                            type="button"
                            disabled={!!busy}
                            onClick={() => {
                              setMoreOpen(false);
                              act();
                            }}
                            className={`block w-full px-4 py-2.5 text-left text-[15px] hover:bg-[#F1F5FB] disabled:opacity-50 ${cls || "text-[#0B1F3A]"}`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
        </>
        )}

        {/* 4 × 2 grid of number tiles */}
        <div className={`mt-px space-y-1.5 px-2 py-2 ${classic ? "bg-white" : ""}`}>
          <div className="grid grid-cols-4 gap-2">
            <Tile value={String(friends)} label="Friends" icon="👥" tint="#1E88E5" />
            <Tile value={String(giftCount)} label="Gifts" icon="🎁" tint="#E91E63" />
            <Tile value={String(followers)} label="Followers" icon="💜" tint="#8E24AA" />
            <Tile value={String(profile.following)} label="Following" icon="➕" tint="#00897B" />
          </div>
          <div className="grid grid-cols-4 gap-2">
            <Tile value={String(badges.count)} label="Badges" icon="🏅" tint="#F08C00" onClick={badges.open} />
            {/* Any old number stored on the profile, plus the real votes. Only the owner sees who. */}
            {/* tap: your own → who voted; someone else's → vote / remove your vote (like the app) */}
            <Tile
              value={String(profile.votes + voters)}
              label={!isOwn && hasVoted ? "Voted ✓" : "Votes"}
              icon="❤️"
              tint="#E53935"
              onClick={isOwn ? () => setPeopleList("votes") : busy ? undefined : toggleVote}
            />
            <Tile value={String(footprints)} label="Views" icon="👀" tint="#43A047" onClick={isOwn ? () => setPeopleList("footprints") : undefined} />
            {/* 📅 how long this ID has been here (the app's "Days here" tile) */}
            {(() => {
              const days = profile.joinedAtMs > 0 ? Math.max(1, Math.floor((Date.now() - profile.joinedAtMs) / 86_400_000) + 1) : 0;
              return <Tile value={days > 0 ? String(days) : "—"} label={days === 1 ? "Day here" : "Days here"} icon="📅" tint="#3949AB" />;
            })()}
          </div>
          {error && <p className="text-center text-sm text-rose-600">{error}</p>}
        </div>

        {/* 📰 this person's Feed posts */}
        <Link
          href={`/feed?author=${encodeURIComponent(username)}`}
          className={`mt-2 flex items-center gap-3 px-3.5 py-[11px] text-[15px] font-semibold text-[#0B2A5B] ${classic ? "bg-white" : "pf6d-card mx-3 rounded-[16px]"}`}
        >
          <span className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full bg-[#E6F0FC] text-lg">📝</span>
          <span data-notranslate className="min-w-0 flex-1 truncate">
            {isOwn ? "My Feed" : `${username}'s Feed`} <span className="text-[#6B7FA6]">({blogCount})</span>
          </span>
          <span className="text-xl text-[#A9B4C2]">›</span>
        </Link>

        {/* Gift history, under a dark section bar */}
        {classic ? (
          <h2 data-notranslate className="pf-bar mt-2 bg-gradient-to-b from-[#3C3C3C] to-[#1E1E1E] px-2.5 py-[7px] text-[15px] font-bold text-white">
            {username}&apos;s Gift History
          </h2>
        ) : (
          // 🎨 P1: a plain title instead of the dark bar, the gifts in a white 6D card
          <h2 data-notranslate className="mx-3 mb-2 mt-4 text-[15px] font-black text-[#1E1B4B]">
            🎁 {username}&apos;s Gift History
          </h2>
        )}
        <ul className={classic ? "bg-white py-1" : "pf6d-card mx-3 mb-4 overflow-hidden rounded-[18px] py-1"}>
          {gifts.length === 0 ? (
            <li className="flex items-center gap-3 px-3.5 py-[11px] text-sm text-[#0B2A5B]">
              <span className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-full bg-[#E6F0FB] text-xl">🎁</span>
              No gifts sent or received yet
            </li>
          ) : (
            gifts.map((g, i) => (
              <li key={i} className={`flex items-center gap-3 px-3.5 py-[11px] text-sm text-[#0B2A5B] ${i > 0 ? "border-t border-[#E3E6EA]" : ""}`}>
                <span className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-full bg-[#E6F0FB] text-xl">
                  {g.sent ? "🎁" : "🎉"}
                </span>
                <span className="min-w-0">
                  {g.sent ? "Sent" : "Received"} {g.giftName} {g.sent ? "to" : "from"}{" "}
                  <Link href={`/profile/${encodeURIComponent(g.other)}`} className="font-semibold text-[#2F80ED]">
                    {g.other}
                  </Link>
                  {g.at > 0 &&
                    " · " +
                      new Date(g.at).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
                </span>
              </li>
            ))
          )}
        </ul>
      </div>
      {badges.dialog}
      {peopleList && isOwn && user && profile && (
        <ProfilePeopleList kind={peopleList} ownerName={username} ownerUid={user.uid} onClose={() => setPeopleList(null)} />
      )}
    </PageShell>
  );
}

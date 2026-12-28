"use client";

import { G3BadgeFor } from "../../_components/G3Badge";
import { NexBadge } from "../../_components/NexBadge";
import { useEffect, useState } from "react";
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
} from "../../../lib/cloud";
import { db, functions } from "../../../lib/firebase";
import { useLiveOnline } from "../../../lib/liveOnline";
import { httpsCallable } from "../../../lib/functions";
import { useCurrentUser } from "../../../lib/useCurrentUser";
import { chatHref } from "../../../lib/privateChat";
import { useFriendRequests } from "../../../lib/friends";
import { PostBellButton } from "../../_components/PostBell";
import { latestGifts } from "../../../lib/giftActivity";
import { openReport } from "../../_components/ReportDialog";
import { MiglifeTop, miglifeButton, useMiglifeLook } from "../../_components/night/MiglifeTop";
import { useDarkTheme } from "../../_components/SideMenuQ";
import { isMainFounderName } from "../../../lib/founder";
import { PageShell } from "../../_components/PageShell";
import { ProfilePeopleList } from "../../_components/ProfilePeopleList";
import { useProfileAchievements } from "../../_components/Achievements";
import { badgeForLevel, roleBadgesFor } from "../../../lib/rooms";
import { useBadgeImages } from "../../../lib/badgeImages";
import { RainbowName } from "../../_components/RainbowName";
import { MyNameColours } from "../../_components/MyNameColours";
import { useSpecialColors } from "../../../lib/specialColor";
import { useSenderColors } from "../../../lib/senderColors";
import { countryFlag, countryInfoFor } from "../../../lib/countries";
import { ACH_METALS } from "../../../lib/achievements";
import { StatusEditor } from "../../_components/StatusEditor";
import { NightAvatar, NightIcon, NightRound, presenceColor, NIGHT_PRIMARY, NIGHT_SECONDARY } from "../../_components/night/parts";
import { NightFacts, NightPill, PhotoGlow, ProfileClosed, RingPhoto, ThreeNumbers, nightShort, type NightFactRow } from "../../_components/night/ProfileParts";
import { nightAgo } from "../../_components/night/AskRows";
import type { NightIconName } from "../../../lib/nightIcons";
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
  /** 👑 the VIP badge, while it lasts */
  vip: boolean;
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
  const badgeImages = useBadgeImages(!!user);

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
  const [note, setNote] = useState("");
  const [copied, setCopied] = useState(false);
  const [givers, setGivers] = useState<string[]>([]); // who sent the latest gifts
  const [draft, setDraft] = useState<string | null>(null); // my status editor, while open
  const fr = useFriendRequests(me);
  const relation = fr.relationTo(username);
  const badges = useProfileAchievements(profile?.uid, isOwn);
  // 🟢 their heartbeat from miGlife's server (liveOnline), on top of Firestore's
  const liveAt = useLiveOnline(isOwn ? [] : [username]);
  const special = useSpecialColors();
  // 👑 miGlife's own look on miglife's profile (chosen in the app's Secret → miGlife look)
  const look = useMiglifeLook(isMainFounderName(username));
  const darkTheme = useDarkTheme();
  useSenderColors([...givers, ...gifts.map((g) => g.other)]); // their photos

  const friendAction = async () => {
    setBusy("friend");
    setError("");
    setNote("");
    try {
      if (relation === "none") {
        await fr.send(username);
        setNote(`Friend request sent to ${username}.`);
      } else if (relation === "incoming") {
        const r = fr.incoming.find((x) => sameName(x.from, username));
        if (r) {
          await fr.accept(r);
          setFriends((c) => c + 1);
          setNote(`You and ${username} are friends now.`);
        }
      } else if (relation === "sent") {
        const r = fr.sent.find((x) => sameName(x.to, username));
        if (r) await fr.cancel(r);
      } else if (relation === "friend" && confirm(`Remove ${username} from your friends? Private chat closes for both of you.`)) {
        await fr.remove(username);
        setFriends((c) => Math.max(0, c - 1));
      }
    } catch (err: any) {
      setError(err?.message || "Something went wrong. Please try again.");
    } finally {
      setBusy("");
    }
  };

  const declineRequest = async () => {
    const r = fr.incoming.find((x) => sameName(x.from, username));
    if (!r) return;
    setBusy("friend");
    setError("");
    try {
      await fr.decline(r);
    } catch (err: any) {
      setError(err?.message || "Something went wrong. Please try again.");
    } finally {
      setBusy("");
    }
  };

  const copyId = () => {
    navigator.clipboard?.writeText(username).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  const saveStatus = async () => {
    if (!user || draft === null) return;
    const value = draft.trim().slice(0, 300);
    try {
      await updateDoc(doc(db, "users", user.uid), { statusMessage: value, statusUpdatedAt: serverTimestamp() });
      setProfile((p) => (p ? { ...p, statusMessage: value } : p));
    } catch {
      setError("Could not save your status. Please try again.");
    }
    setDraft(null);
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
          vip: Number(x.vipBadgeUntil || 0) > Date.now(),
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
        list.sort((a, b) => b.at - a.at);
        setGifts(list.slice(0, 6));
        const seen = new Set<string>();
        setGivers(list.filter((g) => !g.sent && !seen.has(g.other.toLowerCase()) && !!seen.add(g.other.toLowerCase())).map((g) => g.other));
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

  const goBack = () => (window.history.length > 1 ? router.back() : router.push("/"));
  const closed = (node: React.ReactNode) => (
    <PageShell light noTopBar>
      {node}
    </PageShell>
  );

  if (!loading && !user) {
    return closed(<ProfileClosed icon="user" title="Please log in" text="Log in to see profiles." onBack={goBack} button="Login" onButton={() => router.push("/login")} />);
  }
  if (notFound) return closed(<ProfileClosed icon="user" title="Not found" text={`No user named “${username}”.`} onBack={goBack} />);
  if (!profile) return closed(<ProfileClosed icon="user" title={error ? "Not loaded" : "Loading…"} text={error} onBack={goBack} />);

  const lowName = username.toLowerCase();
  if (!isOwn && (blockSets.mine.has(lowName) || blockSets.by.has(lowName))) {
    return closed(
      blockSets.mine.has(lowName) ? (
        <ProfileClosed
          icon="ban"
          title={`You blocked ${username}`}
          text="You won't see each other's messages, Migs, stories or profile."
          onBack={goBack}
          button={`Unblock ${username}`}
          busy={busy === "blockedUsers"}
          onButton={() => toggleMine("blockedUsers", false)}
        />
      ) : (
        <ProfileClosed icon="ban" title="This profile isn't available" text="The link may be broken, or the profile may have been removed." onBack={goBack} />
      )
    );
  }

  // 🔒 Locked profile and I'm not their friend: name and level only — no details,
  // no Message button. (Add friend, Block and Report still work.)
  if (profile.locked && !isOwn && relation !== "friend") {
    return closed(
      <ProfileClosed
        icon="lock"
        title={username}
        name={username}
        level={profile.level}
        text={error || note || `This profile is locked. Only ${username}'s friends can see it and message them.`}
        onBack={goBack}
        button={relation === "sent" ? "Cancel friend request" : relation === "incoming" ? "Accept friend request" : "Add friend"}
        busy={busy === "friend"}
        onButton={friendAction}
      >
        <div className="mt-3 flex gap-2.5">
          <button type="button" onClick={() => toggleMine("blockedUsers", !isBlocked)} className={`${NIGHT_SECONDARY} h-11 px-5 text-[14px]`}>
            {isBlocked ? "Unblock" : "Block"}
          </button>
          <button type="button" onClick={() => openReport({ kind: "user", targetUsername: username })} className={`${NIGHT_SECONDARY} h-11 px-5 text-[14px]`}>
            Report
          </button>
        </div>
      </ProfileClosed>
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
  const facts = [profile.gender, profile.age > 0 ? String(profile.age) : ""].filter(Boolean).join(", ");
  const presence = isOwn ? profile.presence : presenceLabel(profile.presenceRaw, Math.max(profile.lastActiveMs, liveAt[lowName] || 0));
  // ⚽ Supporters Badge team (colours the top of the profile)
  const team = profile.supporter;
  const bigName = profile.fullName && !sameName(profile.fullName, username) ? profile.fullName : username;
  const flag = countryInfoFor(profile.country);
  const votes = profile.votes + voters;
  const days = profile.joinedAtMs > 0 ? Math.max(1, Math.floor((Date.now() - profile.joinedAtMs) / 86_400_000) + 1) : 0;
  const meFounder = me.toLowerCase() === "miglife" || lowName === "miglife";

  const rows: NightFactRow[] = [
    { icon: "news", tint: "#3D7BFF", label: isOwn ? "My Migs" : "Migs", value: nightShort(blogCount), href: `/feed?author=${encodeURIComponent(username)}` },
    { icon: "users", tint: "#8B5CFF", label: "Following", value: nightShort(profile.following) },
    { icon: "heart", tint: "#FF4D7D", label: "Votes", value: nightShort(votes), onClick: isOwn ? () => setPeopleList("votes") : undefined },
    { icon: "eye", tint: "#22C98A", label: "Profile views", value: nightShort(footprints), onClick: isOwn ? () => setPeopleList("footprints") : undefined },
  ];
  const about: NightFactRow[] = [];
  if (profile.relationship) about.push({ icon: "heart", tint: "#FF4D7D", label: "Relationship", value: profile.relationship });
  if (facts) about.push({ icon: "user", tint: "#3D7BFF", label: "About", value: facts });
  if (profile.country) about.push({ icon: "place", tint: "#22C98A", label: "From", value: profile.country });
  if (profile.memberSince) about.push({ icon: "calendar", tint: "#8B5CFF", label: "Joined", value: profile.memberSince });
  if (days > 0) about.push({ icon: "clock", tint: "#FF7A1A", label: "On miGlife", value: days === 1 ? "1 day" : `${days} days` });
  if (taggedDays !== null) about.push({ icon: "work", tint: "#D9A10B", label: "Mentor", value: isOwn && taggedDays > 0 ? `Tagged · ${taggedDays}d left` : "Tagged" });

  const menu: { icon: NightIconName; label: string; act: () => void; danger?: boolean }[] = [{ icon: "copy", label: "Copy miG ID", act: copyId }];
  if (isOwn) {
    menu.push({ icon: "edit", label: "Edit profile", act: () => router.push("/profile/edit") });
    menu.push({ icon: "smilePlus", label: "Change status", act: () => setDraft(profile.statusMessage) });
  } else {
    if (relation === "friend") menu.push({ icon: "userminus", label: "Remove friend", act: friendAction, danger: true });
    menu.push({ icon: "ban", label: isBlocked ? "Unblock" : "Block", act: () => toggleMine("blockedUsers", !isBlocked), danger: true });
    menu.push({ icon: "flag", label: "Report", act: () => openReport({ kind: "user", targetUsername: username }), danger: true });
  }

  const wide = `${NIGHT_PRIMARY} h-[54px] min-w-0 flex-1 gap-2.5 px-3.5 text-[17px]`;
  const lookButton = miglifeButton(look, darkTheme);
  const round = `${NIGHT_SECONDARY} h-[54px] w-[54px]`;
  const small = (on: boolean) =>
    `flex h-11 min-w-0 flex-1 items-center justify-center gap-2 rounded-full border text-[14.5px] font-semibold disabled:opacity-60 ${
      on ? "" : "border-[var(--nt-line)] bg-[var(--nt-surface)]"
    }`;
  const smallLook = (on: boolean, tint: string) =>
    on ? { background: `color-mix(in srgb, ${tint} 18%, transparent)`, borderColor: `color-mix(in srgb, ${tint} 50%, transparent)`, color: `color-mix(in srgb, ${tint} 75%, var(--nt-ink))` } : undefined;
  const section = "nt-display mt-6 text-[21px] font-bold";

  return (
    <PageShell light noTopBar>
      <div data-night="" data-nodark="" className="nt relative mx-auto min-h-dvh max-w-[520px] pb-10">
        {look === null && <PhotoGlow photo={profile.photoUrl} cover={profile.coverPhotoUrl} tint={team ? team.c1 : "#8B5CFF"} />}

        {/* back and ⋮ stay in reach while the page scrolls */}
        <div className="sticky top-0 z-30 flex justify-between px-[18px] pb-1 pt-[max(8px,env(safe-area-inset-top))]">
          <NightRound icon="back" label="Back" onClick={goBack} />
          <div className="relative">
            <NightRound icon="moreV" label="More" onClick={() => setMoreOpen((o) => !o)} />
            {moreOpen && (
              <>
                <button type="button" aria-label="Close" className="fixed inset-0 z-30 cursor-default" onClick={() => setMoreOpen(false)} />
                <div className="absolute right-0 top-full z-40 mt-1.5 w-56 overflow-hidden rounded-[20px] border border-[var(--nt-line)] bg-[var(--nt-surface)] py-1.5 shadow-2xl">
                  {menu.map((m) => (
                    <button
                      key={m.label}
                      type="button"
                      disabled={!!busy}
                      onClick={() => {
                        setMoreOpen(false);
                        m.act();
                      }}
                      className={`flex w-full items-center gap-3 px-4 py-2.5 text-left text-[15px] font-medium disabled:opacity-50 ${m.danger ? "text-[var(--nt-error)]" : ""}`}
                    >
                      <NightIcon name={m.icon} size={19} />
                      {m.label}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>

        {look ? (
          <MiglifeTop
            look={look}
            photo={profile.photoUrl}
            presence={presence}
            numbers={[[friends, "Friends"], [giftCount, "Gifts received"], [followers, "Followers"]]}
            words={[profile.statusMessage, profile.bio]}
            own={isOwn}
            onStatus={() => setDraft(profile.statusMessage)}
          />
        ) : look === undefined ? (
          <div className="h-[420px]" />
        ) : (
          <div className="relative flex flex-col items-center px-[18px] text-center">
            <RingPhoto name={username} photo={profile.photoUrl} vip={profile.vip} />
            <div className="mt-1.5 flex max-w-full">
              {special.has(username) ? (
                // 🌈 Special Edition Colour / miglife
                <RainbowName name={bigName} style={special.styleOf(username)} className="truncate text-[30px]" />
              ) : (
                <h1 data-notranslate className="nt-display truncate text-[30px] font-extrabold leading-tight">{bigName}</h1>
              )}
            </div>
            <button type="button" onClick={copyId} className="flex max-w-full items-center gap-[7px] rounded-xl px-2 py-0.5 text-[15px] font-medium text-[var(--nt-soft)]">
              <span data-notranslate className="truncate">@{username}</span>
              <NightIcon name={copied ? "check" : "copy"} size={15} className={copied ? "text-[#22C98A]" : ""} />
              {flag && <span className="ml-0.5">{countryFlag(flag.iso)}</span>}
            </button>

            <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2">
              <NightPill tint="#3D7BFF">
                Level {profile.level} {badgeForLevel(profile.level)}
              </NightPill>
              <NightPill tint={presenceColor(presence !== "Offline", presence.toUpperCase())} dot>
                {presence}
              </NightPill>
              {shownRole && (
                <NightPill tint={shownRole.color}>
                  <G3BadgeFor emoji={roleEmoji} images={roleBadgeUrl ? { [roleEmoji]: roleBadgeUrl } : {}} />
                  {shownRole.label}
                </NightPill>
              )}
              {secondRole && secondRole.label !== shownRole?.label && (
                // 🛒 a second role (a Staff member who is also a Merchant …)
                <NightPill tint={secondRole.color}>
                  <G3BadgeFor emoji={secondEmoji} images={badgeImages[secondEmoji] ? { [secondEmoji]: badgeImages[secondEmoji] } : {}} />
                  {secondRole.label}
                </NightPill>
              )}
              {profile.nex && <NexBadge size={28} />}
              {special.winner(username) && <NightPill tint="#E22636">🎄 Contest Winner</NightPill>}
              {team && (
                <NightPill tint={team.text}>
                  <SupporterJersey team={team} size={15} />
                  {team.mark} supporter
                </NightPill>
              )}
            </div>

            {/* their own words: the status first, then the bio */}
            {(profile.statusMessage || isOwn) && (
              <button
                type="button"
                disabled={!isOwn}
                onClick={() => setDraft(profile.statusMessage)}
                className="mt-3 flex max-w-full items-center gap-2.5 rounded-[18px] border border-[var(--nt-line)] bg-[var(--nt-surface)] px-3.5 py-2 text-[14.5px] font-medium"
              >
                <span data-notranslate className={`min-w-0 whitespace-pre-wrap break-words ${profile.statusMessage ? "" : "text-[var(--nt-muted)]"}`}>
                  {profile.statusMessage || "What are you thinking?"}
                </span>
                {isOwn && <NightIcon name="edit" size={15} className="text-[var(--nt-muted)]" />}
              </button>
            )}
            {profile.bio && profile.bio !== profile.statusMessage && (
              <p data-notranslate className="mt-3 whitespace-pre-wrap break-words px-5 text-[16px] leading-[23px]">{profile.bio}</p>
            )}
          </div>
        )}

        <div className="relative px-[18px]">
          {look === null && <ThreeNumbers items={[[friends, "Friends"], [giftCount, "Gifts received"], [followers, "Followers"]]} />}

          {/* 🎨 when my name colours end (own profile only) */}
          {isOwn && user && <MyNameColours uid={user.uid} username={username} />}

          {/* the one clear next step, then the smaller things to do */}
          <div className="mt-4 flex items-center gap-2.5">
            {isOwn ? (
              <>
                <Link href="/profile/edit" data-nodark="" className={wide} style={lookButton}>
                  <NightIcon name="edit" size={20} />
                  Edit profile
                </Link>
                <button type="button" aria-label="Change status" onClick={() => setDraft(profile.statusMessage)} className={round}>
                  <NightIcon name="smilePlus" size={22} />
                </button>
              </>
            ) : relation === "friend" || meFounder || !fr.friendsLoaded ? (
              // private chat is for friends; miGlife can write to everyone
              <>
                <button type="button" disabled={!fr.friendsLoaded && !meFounder} onClick={() => router.push(chatHref(username))} className={wide} style={lookButton}>
                  <NightIcon name="chat" size={20} />
                  Message
                </button>
                <button
                  type="button"
                  aria-label="Send a gift"
                  disabled={!fr.friendsLoaded && !meFounder}
                  onClick={() => router.push(`${chatHref(username)}?gift=1`)}
                  className="flex h-[54px] w-[54px] shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#FF9A3D] to-[#FF4D7D] text-white shadow-[0_8px_20px_#FF4D7D55] disabled:opacity-50"
                >
                  <NightIcon name="gift" size={23} />
                </button>
                {relation === "friend" ? (
                  <button type="button" aria-label="Friends" onClick={() => setNote(`You and ${username} are friends.`)} className={round}>
                    <NightIcon name="usercheck" size={22} />
                  </button>
                ) : (
                  relation === "none" && (
                    <button type="button" aria-label="Add friend" disabled={!!busy} onClick={friendAction} className={round}>
                      <NightIcon name="userplus" size={22} />
                    </button>
                  )
                )}
              </>
            ) : relation === "incoming" ? (
              <>
                <button type="button" disabled={!!busy} onClick={friendAction} className={wide} style={lookButton}>
                  <NightIcon name="usercheck" size={20} />
                  Accept request
                </button>
                <button type="button" aria-label="Decline" disabled={!!busy} onClick={declineRequest} className={round}>
                  <NightIcon name="close" size={22} />
                </button>
              </>
            ) : relation === "sent" ? (
              <>
                <span className={`${NIGHT_SECONDARY} h-[54px] min-w-0 flex-1 gap-2.5 text-[16px] opacity-70`}>
                  <NightIcon name="clock" size={20} />
                  {busy === "friend" ? "…" : "Request sent"}
                </span>
                <button type="button" aria-label="Cancel request" disabled={!!busy} onClick={friendAction} className={round}>
                  <NightIcon name="close" size={22} />
                </button>
              </>
            ) : (
              <button type="button" disabled={!!busy} onClick={friendAction} className={wide} style={lookButton}>
                <NightIcon name="userplus" size={20} />
                {busy === "friend" ? "…" : "Add friend"}
              </button>
            )}
          </div>
          {(note || error) && (
            <div className={`mt-2.5 flex items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-[14px] font-medium ${error ? "bg-[#FF6B81]/15" : "bg-[#2EE59D]/15"}`}>
              <NightIcon name={error ? "info" : "check"} size={17} className={error ? "text-[var(--nt-error)]" : "text-[#22C98A]"} />
              <span className="min-w-0 flex-1">{error || note}</span>
            </div>
          )}
          {!isOwn && (
            <div className="mt-2.5 flex items-center gap-2.5">
              <button type="button" disabled={!!busy} onClick={() => toggleMine("following", !isFollowing)} className={small(isFollowing)} style={smallLook(isFollowing, "#3D7BFF")}>
                <NightIcon name={isFollowing ? "check" : "plus"} size={17} />
                {busy === "following" ? "…" : isFollowing ? "Following" : "Follow"}
              </button>
              <button type="button" disabled={!!busy} onClick={toggleVote} className={small(hasVoted)} style={smallLook(hasVoted, "#FF4D7D")}>
                <NightIcon name="heart" size={17} fill={hasVoted} />
                {hasVoted ? "Voted" : "Vote"}
              </button>
              {/* 🔔 notify me about this friend's new posts */}
              {relation === "friend" && <PostBellButton username={username} night />}
            </div>
          )}

          {/* 🎵 Profile Song — plays once when the profile opens */}
          <ProfileSongChip username={username} />

          <div className="mt-6 flex items-center">
            <h2 className="nt-display flex-1 text-[21px] font-bold">Badges</h2>
            <button type="button" onClick={badges.open} className="px-1.5 py-1 text-[14px] font-medium text-[var(--nt-soft)]">
              {badges.count ? `See all ${badges.count}` : "See all"}
            </button>
          </div>
          {badges.medals.length === 0 ? (
            <p className="mt-1.5 text-[14.5px] text-[var(--nt-muted)]">{isOwn ? "Your first badge shows up here." : "No badges yet."}</p>
          ) : (
            <button type="button" onClick={badges.open} className="mt-3 grid w-full grid-cols-5 gap-[11px]">
              {badges.medals.slice(0, badges.medals.length > 5 ? 4 : 5).map((m, i) => (
                <span
                  key={i}
                  title={m.title}
                  className="flex h-[58px] min-w-0 flex-col items-center justify-center rounded-[18px] leading-tight"
                  style={{ background: `linear-gradient(135deg, ${ACH_METALS[Math.min(ACH_METALS.length - 1, Math.max(0, m.metal))].face.join(", ")})` }}
                >
                  <span className={m.label ? "text-[20px]" : "text-[25px]"}>{m.emoji}</span>
                  {m.label && <span className="rounded px-1 text-[10px] font-bold text-white [text-shadow:0_1px_3px_rgba(0,0,0,.7)]">{m.label}</span>}
                </span>
              ))}
              {badges.medals.length > 5 && (
                <span className="flex h-[58px] items-center justify-center rounded-[18px] bg-[var(--nt-raise)] text-[15px] font-semibold text-[var(--nt-soft)]">
                  +{badges.medals.length - 4}
                </span>
              )}
            </button>
          )}

          {givers.length > 0 && (
            <>
              <div className="mt-6 flex items-center">
                <h2 className="nt-display flex-1 text-[21px] font-bold">Gifts from</h2>
                <span className="text-[14px] font-medium text-[var(--nt-soft)]">Latest</span>
              </div>
              <div className="mt-3 flex items-center">
                <span className="flex shrink-0">
                  {givers.slice(0, 5).map((who, i) => (
                    <Link key={who} href={`/profile/${encodeURIComponent(who)}`} className={`rounded-full bg-[var(--nt-night)] p-0.5 ${i ? "-ml-[13px]" : ""}`}>
                      <NightAvatar name={who} size={34} />
                    </Link>
                  ))}
                </span>
                <span data-notranslate className="ml-3 min-w-0 text-[14.5px] text-[var(--nt-soft)]">
                  {givers.length === 1
                    ? givers[0]
                    : givers.length === 2
                      ? `${givers[0]} and ${givers[1]}`
                      : givers.length === 3
                        ? `${givers[0]}, ${givers[1]} and 1 other`
                        : `${givers[0]}, ${givers[1]} and ${givers.length - 2} others`}
                </span>
              </div>
            </>
          )}

          <NightFacts rows={rows} className="mt-6" />
          {about.length > 0 && <NightFacts rows={about} className="mt-3" />}

          <h2 className={section}>Gift history</h2>
          {gifts.length === 0 ? (
            <p className="mt-1.5 text-[14.5px] text-[var(--nt-muted)]">No gifts sent or received yet.</p>
          ) : (
            <div className="mt-3 rounded-3xl border border-[var(--nt-line)] bg-[var(--nt-surface)] py-[5px]">
              {gifts.map((g, i) => (
                <Link key={i} href={`/profile/${encodeURIComponent(g.other)}`} className="flex items-center gap-3 px-[15px] py-2">
                  <NightAvatar name={g.other} size={38} />
                  <span className="min-w-0 flex-1">
                    <span data-notranslate className="block truncate text-[15px] font-semibold">{g.giftName}</span>
                    <span data-notranslate className="block truncate text-[13px] text-[var(--nt-muted)]">
                      {g.sent ? "Sent to " : "From "}
                      {g.other}
                    </span>
                  </span>
                  <span className="text-[12.5px] font-medium text-[var(--nt-muted)]">{nightAgo(g.at)}</span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
      {draft !== null && <StatusEditor value={draft} onChange={setDraft} onCancel={() => setDraft(null)} onSave={saveStatus} />}
      {badges.dialog}
      {peopleList && isOwn && user && profile && (
        <ProfilePeopleList kind={peopleList} ownerName={username} ownerUid={user.uid} onClose={() => setPeopleList(null)} />
      )}
    </PageShell>
  );
}

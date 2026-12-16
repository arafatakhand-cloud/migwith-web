"use client";

import { G3BadgeFor } from "./G3Badge";
import Link from "next/link";
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import { plainText, styledNodes } from "../../lib/textStyle";
import { LinkCard, MicButton, SongCorner, SongLine, SongPlayCorner, VoicePlayer, firstLink, uploadVoice, usePostSong, usePostSongTap } from "./VoiceBits";
import { StorySongPicker } from "./ProfileSongs";
import { EveryoneTag, SysTag, SystemCard } from "./SystemPost";
import { CloseFriendsSheet, InsightsSheet, MemoriesCard, SchedulePicker, ScheduledSheet, scheduleLabel, type Memory } from "./FeedExtras";
import { collection, doc, documentId, getDoc, getDocs, limit, onSnapshot, orderBy, query, where, getCountFromServer, startAfter, setDoc, serverTimestamp, type QueryDocumentSnapshot } from "firebase/firestore";
import { db } from "../../lib/firebase";
import { useCurrentUser } from "../../lib/useCurrentUser";
import { useSession } from "./AppSession";
import { setFollowing, useFollowing } from "../../lib/follow";
import { useFriends } from "../../lib/privateChat";
import { cachedPhotoOf, useSenderColors } from "../../lib/senderColors";
import { useBadgeImages } from "../../lib/badgeImages";
import { StoryDialog, StoryRow } from "./StoryRow";
import { PrayerFeedCard } from "./Prayer";
import { FeedSearch } from "./FeedSearch";
import { STORIES_CHANGED } from "../../lib/stories";
import { roleBadgesForDoc } from "../../lib/rooms";
import { uploadChatImage, uploadThumb } from "../../lib/imageUpload";
import Pano360, { PanoCard, isPanoFile } from "./Pano360";
import Photo3D from "./Photo3D";
import { placeHere, searchPlaces, type Place } from "../../lib/places";
import { MigView } from "./MigView";
import { ReactorsSheet } from "./ReactorsSheet";
import { PollBox } from "./PollBox";
import { openReport } from "./ReportDialog";
import { PhotoCropDialog } from "./PhotoCropDialog";
import { uploadBlogVideo } from "../../lib/videoUpload";
import { VideoEditor } from "./VideoEditor";
import { Reels } from "./Reels";
import { PhotoMenu, PhotoViewer, photosOf } from "./PhotoViewer";
import { useBlockSets } from "../../lib/blocks";
import { useFeedVideoAllowed } from "../../lib/feedVideoPerm";
import { PageTitle } from "./LightCards";
import { MigLifeMark } from "./MigLifeMark";
import { GiftBoxIcon, PostGiftBar, PostGiftSheet, PostGiversSheet } from "./FeedGift";
import { TranslateChip, TranslateLink, useFeedTranslateToggle, useFeedTranslation } from "./FeedTranslate";
import {
  blogAgoBn,
  blogPrivacyLabel,
  BLOG_PRIVACY,
  BLOG_MOODS,
  blogMood,
  blogCall,
  blogError,
  BLOG_CATEGORIES,
  blogCategoryLabel,
  blogShort,
  toBlogPost,
  type BlogPost,
} from "../../lib/feed";

// 📰 Feed list (the "Thread" look, like Twitter/X): Popular · New · Friends · Mine (or one writer's
// posts with ?author=name, from their profile). Anyone can read; writing needs
// a login. Read once per tab (no live listener), pull the tab again to refresh.

type Tab = "foryou" | "popular" | "new" | "explore" | "friends" | "following" | "mine" | "saved";

// 🎨 each category's colour: the card's corner glows in it
const CAT_TINT: Record<string, string> = {
  life: "#8B5CFF", games: "#10B981", music: "#EC4899", fun: "#F59E0B",
  news: "#3B82F6", love: "#E11D48", tips: "#14B8A6", other: "#6366F1",
};

// #hashtag (purple) and @mention (a profile link) inside a post's text
const TOKEN_SPLIT = /(#[^\s#@.,!?;:()"'“”।]+|@[^\s#@.,!?;:()"'“”।]+)/;
// 🎨 onArt = the post's text colour when the words sit on a colour: an @name / #tag then takes
// that colour (white on dark colours, dark on light ones), underlined on a soft pill, so it can
// always be read (miglife 2026-12-02: the blue @name vanished on a blue post)
function artTokenStyle(ink: string): React.CSSProperties {
  const white = /^#?f{3}(f{3})?$/i.test(ink.replace("#", "")) || ink.toLowerCase() === "#ffffff";
  return { color: ink, textDecoration: "underline", textDecorationThickness: "2px", textUnderlineOffset: "3px", background: white ? "rgba(255,255,255,.22)" : "rgba(0,0,0,.10)", borderRadius: 7, padding: "0 4px" };
}
function RichText({ text, className, onArt }: { text: string; className?: string; onArt?: string }) {
  const art = onArt ? artTokenStyle(onArt) : undefined;
  return (
    <span className={className}>
      {styledNodes(text, (run, rk) => run.split(TOKEN_SPLIT).map((part, j) => {
        const i = `${rk}-${j}`;
        if (part.length > 1 && part[0] === "#") return <span key={i} className={art ? "font-extrabold" : "font-extrabold text-[#8B5CFF]"} style={art}>{part}</span>;
        if (part.length > 1 && part[0] === "@")
          return (
            <Link key={i} href={`/profile/${encodeURIComponent(part.slice(1))}`} onClick={(e) => e.stopPropagation()} className={art ? "font-extrabold" : "font-extrabold text-[#2563EB] hover:underline"} style={art}>
              {part}
            </Link>
          );
        return <span key={i}>{part}</span>;
      }))}
    </span>
  );
}
// which tab bar look the Feed uses ("pills" = T2, "underline" = T1, "icons" = T3)
const TAB_LOOK: "pills" | "underline" | "icons" | "appbar" = "appbar"; // 🎨 2026-11-24: white bar, icon over name, More menu
// 🎨 miGlife's own cards, the app's colours
const SYS_GRADIENT: Record<string, string> = {
  missions: "linear-gradient(135deg, #FB923C, #F97316 55%, #EC4899)",
  welcome: "linear-gradient(135deg, #2563EB, #38BDF8)",
  birthday: "linear-gradient(135deg, #DB2777, #A855F7)",
  top: "linear-gradient(135deg, #FB923C, #F59E0B)",
  amal: "linear-gradient(135deg, #1E3A8A, #0E7490)",
};
const TAB_ICONS: Record<string, string> = { foryou: "🎯", new: "✨", popular: "🔥", explore: "🧭", friends: "👥", following: "⭐", mine: "👤" };
// The app's Feed tabs, in the same order (the bar scrolls sideways): For You · New · Popular · Explore · Friends · Following · Mine · Saved
const TABS: [Tab, string][] = [
  ["foryou", "✨ For You"],
  ["new", "New"],
  ["popular", "Popular"],
  ["explore", "🧭 Explore"],
  ["friends", "Friends"],
  ["following", "Following"],
  ["mine", "Mine"],
  ["saved", "🔖 Saved"],
];

// 🎨 D3: each Feed tab's colour — [fill, lip, light, light lip, ink]
const TAB_KEYS: Record<string, [string, string, string, string, string]> = {
  new: ["#2563EB", "#173EA8", "#DBEAFE", "#93B4F0", "#1D4ED8"],
  popular: ["#F97316", "#C2410C", "#FFEDD5", "#F5B88A", "#C2410C"],
  friends: ["#16A34A", "#0F7A36", "#DCFCE7", "#97DDB0", "#15803D"],
  following: ["#7C3AED", "#5B21B6", "#EDE9FE", "#C4B2F3", "#6D28D9"],
  mine: ["#DB2777", "#9D174D", "#FCE7F3", "#F2A7C9", "#BE185D"],
  foryou: ["#E11D48", "#9F1239", "#FFE4E6", "#F5A3B5", "#BE123C"],
  explore: ["#0891B2", "#0E7490", "#CFFAFE", "#8BD8E8", "#0E7490"],
  saved: ["#D97706", "#B45309", "#FEF3C7", "#F5D27A", "#B45309"],
};
function tabKeyStyle(k: string, on: boolean): React.CSSProperties {
  const [fill, lip, light, lightLip, ink] = TAB_KEYS[k] || TAB_KEYS.new;
  return on
    ? { background: `linear-gradient(180deg, ${fill}CC, ${fill})`, color: "#fff", boxShadow: `inset 0 2px 0 #ffffff55, 0 4px 0 ${lip}, 0 8px 12px -6px ${lip}` }
    : { background: `linear-gradient(180deg, #fff, ${light})`, color: ink, boxShadow: `inset 0 2px 0 #fff, 0 4px 0 ${lightLip}, 0 7px 10px -6px ${lightLip}` };
}

// 🏷 R2: the role as a small round 6D badge on the picture's corner — [letter, top, bottom, lip]
const ROLE_DOTS: Record<string, [string, string, string, string]> = {
  founder: ["👑", "#FDE68A", "#F59E0B", "#B45309"],
  superadmin: ["👑", "#FDE68A", "#F59E0B", "#B45309"],
  admin: ["A", "#FCD34D", "#F59E0B", "#B45309"],
  staff: ["S", "#4ADE80", "#16A34A", "#15803D"],
  merchant: ["MR", "#C084FC", "#9333EA", "#6B21A8"],
  mentor: ["MT", "#F87171", "#DC2626", "#991B1B"],
  country_representative: ["CR", "#D6A15E", "#9E6011", "#6B3F0A"],
  executive_board: ["E", "#F9A8D4", "#DB2777", "#9D174D"],
  elite: ["E", "#67E8F9", "#0891B2", "#155E75"],
};

// 🏷 the coloured role pill beside a name (like the app's Feed)
const ROLE_PILLS: Record<string, [string, string, string]> = {
  founder: ["Founder", "#FFF4D6", "#B7791F"],
  superadmin: ["Founder", "#FFF4D6", "#B7791F"],
  admin: ["Admin", "#E6F0FF", "#1D4ED8"],
  staff: ["Staff", "#E3F8EA", "#15803D"],
  merchant: ["Merchant", "#FFEBD9", "#C2410C"],
  mentor: ["Mentor", "#F1E8FF", "#7C3AED"],
  country_representative: ["Country Rep", "#FBEEDB", "#9E6011"],
  executive_board: ["Executive", "#FCE7F3", "#BE185D"],
  elite: ["Elite", "#FEF3C7", "#A16207"],
};
function rolePillOf(d: Record<string, unknown>): string {
  for (const f of ["membershipRole", "memberType", "role"]) {
    const v = String(d[f] || "").toLowerCase().replace(/[\s-]+/g, "_");
    if (ROLE_PILLS[v]) return v;
  }
  return "";
}

export function FeedList({ author = "", embedded = false }: { author?: string; embedded?: boolean }) {
  const { user, username } = useCurrentUser();
  const friends = useFriends(username);
  const [tab, setTab] = useState<Tab>("new");
  // #️⃣ 🧭 (2026-11) trending hashtags, the hashtag being looked at, Explore
  const [trending, setTrending] = useState<{ tag: string; count: number }[]>([]);
  const [tagView, setTagView] = useState("");
  const [tagRows, setTagRows] = useState<DiscoverRow[] | null>(null);
  const [exploreRows, setExploreRows] = useState<DiscoverRow[] | null>(null);
  // 📷 show all posts, or only the ones with a photo
  const [media, setMedia] = useState<"all" | "photos">("all");
  // 🏷 one category, or "all"
  const [cat, setCat] = useState("all");
  const router = useRouter();
  // ❤️ which of these posts I liked (read once per list), and a short message
  const [liked, setLiked] = useState<Set<string>>(new Set());
  // 🔖 the posts I saved (from the server, so the Saved tab can list them)
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  useEffect(() => {
    if (!user) return;
    blogCall("saves")
      .then((r) => setSavedIds(new Set((Array.isArray(r.postIds) ? r.postIds : []) as string[])))
      .catch(() => {});
  }, [user]);
  // 🔖 save / unsave a post (optimistic; put back if the server says no)
  const toggleSave = (p: BlogPost) => {
    if (!user) return;
    const on = !savedIds.has(p.id);
    const flip = (cur: Set<string>) => {
      const next = new Set(cur);
      if (on) next.add(p.id);
      else next.delete(p.id);
      return next;
    };
    setSavedIds(flip);
    blogCall("save", { postId: p.id, saved: on }).catch(() => {
      setSavedIds((cur) => {
        const next = new Set(cur);
        if (on) next.delete(p.id);
        else next.add(p.id);
        return next;
      });
      setToast("Couldn't save. Try again.");
    });
  };
  const [toast, setToast] = useState("");
  // 👥 the post whose reactions I am looking at (null = closed)
  const [reactorsOf, setReactorsOf] = useState<BlogPost | null>(null);
  // ↗ the post I am sharing to my wall (null = closed)
  const [sharing, setSharing] = useState<BlogPost | null>(null);
  // 🎁 the Mig I am sending a gift on / whose 🏆 Top Gifters are open
  const [giftFor, setGiftFor] = useState<BlogPost | null>(null);
  const [giversOf, setGiversOf] = useState<BlogPost | null>(null);
  // 🖼 P2: a Mig's photos full screen · P1: the hold-a-photo sheet · 🙈 the Migs I hid
  const [photoView, setPhotoView] = useState<{ p: BlogPost; i: number } | null>(null);
  const [photoMenu, setPhotoMenu] = useState<{ p: BlogPost; photo: string } | null>(null);
  const [hiddenIds, setHiddenIds] = useState<string[]>([]);
  useEffect(() => {
    if (!user) return;
    return onSnapshot(doc(db, "hidden_posts", user.uid), (s) => setHiddenIds(((s.get("ids") as string[]) || []).map(String)), () => {});
  }, [user]);
  const toggleHidden = async (p: BlogPost) => {
    if (!user) return;
    const on = !hiddenIds.includes(p.id);
    const next = on ? [...hiddenIds, p.id].slice(-1000) : hiddenIds.filter((x) => x !== p.id);
    setHiddenIds(next);
    try {
      await setDoc(doc(db, "hidden_posts", user.uid), { ids: next, updatedAt: serverTimestamp() });
      setToast(on ? "🙈 Hidden. You won't see this Mig in your Feed." : "This Mig is back in your Feed.");
    } catch (e) {
      setToast(blogError(e));
    }
  };
  const whyOf = (p: BlogPost) =>
    user && p.authorUid === user.uid
      ? "It's your own Mig."
      : followed.includes(p.author)
        ? `You follow ${p.author}.`
        : friends.some((f) => f.toLowerCase() === p.author.toLowerCase())
          ? `${p.author} is your friend.`
          : p.likes >= 10
            ? "Many people like it on miGlife right now."
            : "It's a new Mig on miGlife.";
  const [posts, setPosts] = useState<BlogPost[] | null>(null);
  // ⚡ 12 posts at first; the next 12 only when you scroll near the bottom
  // (Popular / New fetch the next page from the server; the other tabs show more of their list)
  const FEED_PAGE = 12;
  const [visible, setVisible] = useState(FEED_PAGE);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const lastSnap = useRef<QueryDocumentSnapshot | null>(null);
  // ✔ authors whose users document says verified (read-only; miGlife sets it)
  const [verifiedAuthors, setVerifiedAuthors] = useState<Set<string>>(new Set());
  // 👑 2026-12-09: authors with the Top 3 VIP badge (profiles.vipBadgeUntil still ahead)
  const [vipAuthors, setVipAuthors] = useState<Set<string>>(new Set());
  // 🏅 each author's role badge emoji (users.role etc.), shown as the app's picture
  const [authorBadge, setAuthorBadge] = useState<Record<string, string>>({});
  const [authorRole, setAuthorRole] = useState<Record<string, string>>({});
  const badgeImages = useBadgeImages(!!user);
  useEffect(() => {
    // (my own name too: the ✔ on my wall card shows even before I post)
    const names = [...new Set([...(posts || []).map((p) => p.author), ...(username ? [username] : [])])];
    if (!names.length) return;
    let alive = true;
    (async () => {
      const found = new Set<string>();
      const vips = new Set<string>();
      const badges: Record<string, string> = {};
      const roles: Record<string, string> = {};
      for (let i = 0; i < names.length; i += 10) {
        try {
          const snap = await getDocs(query(collection(db, "profiles"), where("username", "in", names.slice(i, i + 10))));
          snap.docs.forEach((d) => {
            const name = String(d.data().username || "");
            if (d.data().verified === true) found.add(name);
            // ✔ 2026-12-16 (miglife): every Mentor and Merchant gets the blue tick too
            const roleNow = [d.data().role, ...(Array.isArray(d.data().roles) ? d.data().roles : [])].map((r) => String(r || "").trim().toLowerCase());
            if (roleNow.includes("mentor") || roleNow.includes("merchant")) found.add(name);
            if (Number(d.data().vipBadgeUntil || 0) > Date.now()) vips.add(name);
            const b = roleBadgesForDoc(d.data())[0];
            if (b) badges[name] = b;
            const r = rolePillOf(d.data());
            if (r) roles[name] = r;
          });
        } catch {
          // quiet: the badge is a nicety
        }
      }
      if (alive) {
        setVerifiedAuthors(found);
        setVipAuthors(vips);
        setAuthorBadge(badges);
        setAuthorRole(roles);
      }
    })();
    return () => {
      alive = false;
    };
  }, [posts, username]);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  useEffect(() => {
    if (author) return;
    blogCall("trending")
      .then((r: any) => setTrending(Array.isArray(r?.tags) ? r.tags : []))
      .catch(() => {});
  }, [author, reload]);
  useEffect(() => {
    setTagRows(null);
    if (!tagView) return;
    blogCall("tag", { tag: tagView })
      .then((r: any) => setTagRows(Array.isArray(r?.posts) ? r.posts : []))
      .catch(() => setTagRows([]));
  }, [tagView]);
  useEffect(() => {
    if (tab !== "explore") return;
    blogCall("explore")
      .then((r: any) => setExploreRows(Array.isArray(r?.posts) ? r.posts : []))
      .catch(() => setExploreRows([]));
  }, [tab, reload]);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [ind, setInd] = useState<{ left: number; width: number } | null>(null);
  useLayoutEffect(() => {
    // the white pill follows the chosen tab, also when the window is resized
    // (none for 🔖 Saved, which opens from the Mine card)
    const place = () => {
      const el = tabRefs.current[tab];
      setInd(el ? { left: el.offsetLeft, width: el.offsetWidth } : null);
    };
    place();
    // T2 pills: bring the chosen pill into view sideways (never moves the page)
    const el = tabRefs.current[tab];
    const row = el?.parentElement;
    if (el && row && row.scrollWidth > row.clientWidth) row.scrollTo({ left: Math.max(0, el.offsetLeft - (row.clientWidth - el.offsetWidth) / 2), behavior: "smooth" });
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [tab]);
  const friendsKey = friends.join(",");
  const friendSet = useMemo(() => new Set(friends.map((n) => n.toLowerCase())), [friends]);
  // ❤️ whose Migs I react to most (this browser only) — they come a little sooner in Popular
  const [likedAuthors, setLikedAuthors] = useState<Record<string, number>>({});
  useEffect(() => setLikedAuthors(readLikedAuthors()), []);
  const bumpLikedAuthor = (name: string) => setLikedAuthors(bumpLiked(name));
  const whyFor = (p: BlogPost) =>
    p.likes >= 10 ? "🔥 Trending" : friendSet.has(p.author.toLowerCase()) && p.author !== username ? "👥 Friend" : tab === "foryou" && (likedAuthors[p.author.toLowerCase()] || 0) >= 1 ? `🎯 Because you like ${p.author}` : (likedAuthors[p.author.toLowerCase()] || 0) >= 3 ? "❤️ You often like" : tab === "new" ? "🆕 New" : "";
  const followed = useFollowing(user?.uid);
  // 💜 how many members follow me (for my wall on the Mine tab)
  const [myFollowers, setMyFollowers] = useState<number | null>(null);
  useEffect(() => {
    if (tab !== "mine" || !username) return;
    // 👥 the follow list is users/{uid}.following (same as the app), so count the users who list me
    getCountFromServer(query(collection(db, "users"), where("following", "array-contains", username)))
      .then((c) => setMyFollowers(c.data().count))
      .catch(() => {});
  }, [tab, username]);
  const followedKey = followed.join(",");
  const toggleFollow = async (name: string) => {
    try {
      if (!user) return;
      await setFollowing(user.uid, name, !followed.includes(name));
    } catch (e) {
      window.alert(e instanceof Error ? e.message : "Could not change follow. Please try again.");
    }
  };

  // 🔔 "৩টি নতুন post": every 90 s, while the page is open on Popular / New
  // ✍️ the composer opens right here in the feed (Facebook style), no new page
  const [composing, setComposing] = useState(false);
  const [ctext, setCtext] = useState("");
  const [cphotos, setCphotos] = useState<string[]>([]);
  // 🌐 the cover is a 360° photo: the direction it starts at (0–359°); null = a normal photo
  const [cpano, setCpano] = useState<number | null>(null);
  const cpanoRef = useRef<HTMLInputElement>(null);
  // 🔭 3D Look-around for this Mig's photos (the writer's 3D button)
  const [c3d, setC3d] = useState(false);
  // 🖼 the picked files (by their uploaded link), so a photo can be edited later;
  // which photo is being changed / edited
  const cfilesRef = useRef<Record<string, File>>({});
  const [cswapAt, setCswapAt] = useState(-1);
  const [ceditAt, setCeditAt] = useState(-1);
  const cswapRef = useRef<HTMLInputElement>(null);
  const [ccat, setCcat] = useState("life");
  const [cbusy, setCbusy] = useState(false);
  const [cerr, setCerr] = useState("");
  // like the app's create-post box: one optional video, a mood line, a topic menu
  const [cvideo, setCvideo] = useState("");
  // 🎙 a voice Mig (2026-11): the clip recorded in the writer (sent with Post)
  const [cvoice, setCvoice] = useState<{ blob: Blob; sec: number; url: string } | null>(null);
  // 🎵 a song from the Music Library on the new Mig (not with a voice clip or a video)
  const [csong, setCsong] = useState<{ url: string; title: string } | null>(null);
  const [csongOpen, setCsongOpen] = useState(false);
  // the chosen song plays while writing (🔊 / 🔇 next to my name)
  const csongRef = useRef<HTMLElement | null>(null);
  const csongPlay = usePostSong("composer", composing && csong && !cvoice && !cvideo ? csong.url : undefined, csongRef, true);
  const [cvideoBusy, setCvideoBusy] = useState(false);
  // 🎬 miGlife's switch: when video is OFF the Video button is hidden
  const [videoOn, setVideoOn] = useState(true);
  // 📰🎬 only people Share Permissions allows (the Feed column) see the 🎬 button
  const feedVideo = useFeedVideoAllowed(user?.uid, username);
  const [cvideoEdit, setCvideoEdit] = useState<File | null>(null);
  // 🎬 MigClips: the post to start with ("" = the newest video); null = closed
  const [reelsStart, setReelsStart] = useState<string | null>(null);
  // 🚫 a block works both ways: their Migs are hidden from me, mine from them
  const blockSets = useBlockSets(user?.uid);
  useEffect(() => {
    blogCall("videoStatus")
      .then((r) => setVideoOn(r.videoEnabled !== false))
      .catch(() => setVideoOn(true));
  }, []);
  const [cmoodOpen, setCmoodOpen] = useState(false);
  // 😊 my mood for this post ("" = none): "mahin is 😊 happy"
  const [cmood, setCmood] = useState("");
  // 📊 a poll in the writer (null = none): the text is the question
  const [cpoll, setCpoll] = useState<{ options: string[]; days: 1 | 3 | 7; multi: boolean } | null>(null);
  // @ mention: while you type "@ab", suggest your friends whose name starts with it
  const mentionMatch = ctext.match(/@([A-Za-z0-9_.\-]{0,20})$/);
  const mentionSuggest = mentionMatch
    ? friends.filter((f) => f.toLowerCase().startsWith(mentionMatch[1].toLowerCase()) && f.toLowerCase() !== mentionMatch[1].toLowerCase()).slice(0, 6)
    : [];
  const pickMention = (name: string) => setCtext((t) => t.replace(/@[A-Za-z0-9_.\-]{0,20}$/, `@${name} `));
  // 📣 @all: tells every friend (shown first while typing "@", "@a", "@al")
  const mentionAll = !!mentionMatch && friends.length > 0 && "all".startsWith(mentionMatch[1].toLowerCase()) && mentionMatch[1].toLowerCase() !== "all";
  // 🤝 MigMates: friends added to this Mig ("— with anima and vip"); they approve first
  const [cmates, setCmates] = useState<string[]>([]);
  const [cmatesOpen, setCmatesOpen] = useState(false);
  const [cmatesQ, setCmatesQ] = useState("");
  const [ccatOpen, setCcatOpen] = useState(false);
  // 🔒 who can see the new post: '' = 🌍 Everyone, 'friends', 'me'
  const [cpriv, setCpriv] = useState<"" | "friends" | "close" | "me">("");
  // 📖 "Also share to my story": null = follow Settings (always / photos & videos only)
  const [cstory, setCstory] = useState<boolean | null>(null);
  const [storyPrefs, setStoryPrefs] = useState<{ always: boolean; mediaOnly: boolean; used: number; max: number } | null>(null);
  useEffect(() => {
    if (!user) return;
    blogCall("storyAuto")
      .then((r) => setStoryPrefs({ always: r.always === true, mediaOnly: r.mediaOnly === true, used: Number(r.used || 0), max: Number(r.max || 5) }))
      .catch(() => setStoryPrefs(null)); // an older server: no box
  }, [user]);
  const [cprivOpen, setCprivOpen] = useState(false);
  // 📊 ⏰ 💚 phase 4: insights of one of my Migs, post later, the Close Friends list
  const [insightsOf, setInsightsOf] = useState("");
  const [csched, setCsched] = useState<number | null>(null);
  const [cschedOpen, setCschedOpen] = useState(false);
  const [schedListOpen, setSchedListOpen] = useState(false);
  const [closeOpen, setCloseOpen] = useState(false);
  // 📍 where I am (optional) and its picker
  const [cplace, setCplace] = useState<Place | null>(null);
  const [cplaceOpen, setCplaceOpen] = useState(false);
  const [cplaceQ, setCplaceQ] = useState("");
  const [cplaceBusy, setCplaceBusy] = useState("");
  // ✏️ the post being edited here (null = a new post)
  const [cedit, setCedit] = useState<BlogPost | null>(null);
  // 📝 the unsent post is kept on this device and comes back when the writer opens
  const draftKey = user ? `migwith.feedInlineDraft.${user.uid}` : "";
  const [cdraftNote, setCdraftNote] = useState(false);
  const [closeAsk, setCloseAsk] = useState(false);
  const cvideoRef = useRef<HTMLInputElement>(null);
  const cfileRef = useRef<HTMLInputElement>(null);
  const ctextRef = useRef<HTMLTextAreaElement>(null);
  // 🎨 the Text Art colour for a words-only post (a fresh random one each time the writer opens)
  const [cbg, setCbg] = useState(0);
  const cbgKeep = useRef<number | null>(null); // a post brought back keeps its colour
  useEffect(() => {
    if (!composing) return setCdraftNote(false);
    if (cbgKeep.current !== null) {
      // a post brought back / being edited keeps its colour
      setCbg(cbgKeep.current);
      cbgKeep.current = null;
      return;
    }
    setCbg(PLAIN_BG); // plain white first; tap a colour to change
    // 📝 bring back the draft (only into an empty writer)
    if (cedit || !draftKey || ctext.trim() || cphotos.length || cvideo) return;
    try {
      const d = JSON.parse(localStorage.getItem(draftKey) || "null") as {
        text?: string; photos?: string[]; video?: string; cat?: string; bg?: number; priv?: "" | "friends" | "close" | "me"; place?: Place | null; mood?: string;
      } | null;
      if (!d || !(d.text || d.photos?.length || d.video)) return;
      setCtext(d.text || "");
      setCphotos(Array.isArray(d.photos) ? d.photos.slice(0, 10) : []);
      setCvideo(d.video || "");
      if (d.cat) setCcat(d.cat);
      if (typeof d.bg === "number") setCbg(d.bg);
      setCpriv(d.priv || "");
      setCplace(d.place && d.place.name ? d.place : null);
      setCmood(d.mood || "");
      setCdraftNote(true);
    } catch {
      // no draft
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [composing]);
  // 📝 keep the unsent post on this device while I write (not while editing a post)
  useEffect(() => {
    if (!composing || cedit || !draftKey) return;
    const t = window.setTimeout(() => {
      try {
        if (!ctext.trim() && !cphotos.length && !cvideo) localStorage.removeItem(draftKey);
        else localStorage.setItem(draftKey, JSON.stringify({ text: ctext, photos: cphotos, video: cvideo, cat: ccat, bg: cbg, priv: cpriv, place: cplace, mood: cmood }));
      } catch {
        // storage full / blocked
      }
    }, 500);
    return () => window.clearTimeout(t);
  }, [composing, cedit, draftKey, ctext, cphotos, cvideo, ccat, cbg, cpriv, cplace, cmood]);
  const clearWriter = () => {
    setCtext("");
    setCphotos([]);
    setCpano(null);
    setC3d(false);
    setCvideo("");
    setCvoice(null);
    setCsong(null);
    setCplace(null);
    setCmood("");
    setCpoll(null);
    setCpriv("");
    setCstory(null);
    setCmates([]);
    setCsched(null);
    setCerr("");
    setCdraftNote(false);
  };
  const dropDraft = () => {
    try {
      if (draftKey) localStorage.removeItem(draftKey);
    } catch {
      // blocked
    }
  };
  // ✕: an edit just closes; a new post with something in it asks keep / discard
  const closeWriter = () => {
    if (cedit) {
      clearWriter();
      setCedit(null);
      return setComposing(false);
    }
    if (ctext.trim() || cphotos.length || cvideo) return setCloseAsk(true);
    setComposing(false);
  };
  // ✏️ open one of my posts in this writer
  const startEdit = (p: BlogPost) => {
    const lines = p.body.split("\n");
    const img = /^!\[\]\(([^)\s]+)\)$/;
    const inBody = lines.map((l) => l.trim().match(img)?.[1] || "").filter(Boolean);
    setCtext(lines.filter((l) => !img.test(l.trim())).join("\n").trim());
    setCphotos([...(p.cover ? [p.cover] : []), ...inBody].slice(0, 10));
    setCpano(p.pano && p.cover ? p.panoYaw || 0 : null);
    setC3d(!!p.fx3d);
    setCvideo(p.video);
    setCcat(p.category);
    setCpriv(p.privacy);
    setCplace(p.place ? { name: p.place, sub: p.placeSub, icon: "📍" } : null);
    setCmood(p.mood);
    setCmates([...(p.mates || []), ...(p.matesPending || [])]);
    setCerr("");
    setCdraftNote(false);
    cbgKeep.current = p.bg >= 0 ? p.bg : PLAIN_BG;
    setCedit(p);
    setComposing(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  // the post page's ✏️ Edit and 📍 place link come here through this tab's memory
  const [placeView, setPlaceView] = useState("");
  useEffect(() => {
    if (!user || author) return;
    let want = "";
    let place = "";
    try {
      want = sessionStorage.getItem("migwith.feedEdit") || "";
      place = sessionStorage.getItem("migwith.feedPlace") || "";
      sessionStorage.removeItem("migwith.feedEdit");
      sessionStorage.removeItem("migwith.feedPlace");
    } catch {
      // blocked
    }
    if (place) setPlaceView(place);
    if (!want) return;
    (async () => {
      const pub = await getDoc(doc(db, "blog_posts", want)).catch(() => null);
      if (pub && pub.exists()) return toBlogPost(pub.id, pub.data() as Record<string, unknown>);
      const r = await blogCall("getPost", { postId: want }).catch(() => null);
      const x = (r?.post || null) as Record<string, unknown> | null;
      return x ? toBlogPost(want, x) : null;
    })().then((p) => p && p.authorUid === user.uid && startEdit(p));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, author]);
  const cupload = async (files: FileList | null) => {
    if (!files?.length || !user) return;
    const room = 10 - cphotos.length;
    if (room <= 0) return setCerr("A Mig can have up to 10 photos.");
    setCerr("");
    setCbusy(true);
    try {
      for (const f of Array.from(files).slice(0, room)) {
        // 🌐 the very first photo is a 360° one (Photo Sphere / 360° camera): keep it big
        const pano = cphotos.length === 0 && f === files[0] && (await isPanoFile(f));
        const url = await uploadChatImage(`room_images/blog_${user.uid}`, f, pano ? { maxSide: 4096, quality: 0.85 } : undefined);
        if (pano) setCpano(0);
        cfilesRef.current[url] = f;
        setCphotos((p) => [...p, url].slice(0, 10));
      }
    } catch (e) {
      setCerr(blogError(e));
    } finally {
      setCbusy(false);
    }
  };
  // 🌐 the 360° button: one photo, always shown as 360° (it becomes the cover)
  const cuploadPano = async (f: File | undefined) => {
    if (!f || !user) return;
    setCerr("");
    setCbusy(true);
    try {
      const url = await uploadChatImage(`room_images/blog_${user.uid}`, f, { maxSide: 4096, quality: 0.85 });
      cfilesRef.current[url] = f;
      setCphotos((p) => [url, ...p].slice(0, 10));
      setCpano(0);
      if (!(await isPanoFile(f))) setCerr("Tip: a 360° photo is 2 times as wide as it is tall (Photo Sphere / a 360° camera).");
    } catch (e) {
      setCerr(blogError(e));
    } finally {
      setCbusy(false);
    }
  };
  // 🔄 put a new / edited picture in place of photo number i
  const creplace = async (i: number, f: File) => {
    if (!user || i < 0) return;
    setCerr("");
    setCbusy(true);
    try {
      const url = await uploadChatImage(`room_images/blog_${user.uid}`, f);
      cfilesRef.current[url] = f;
      setCphotos((p) => p.map((u, j) => (j === i ? url : u)));
    } catch (e) {
      setCerr(blogError(e));
    } finally {
      setCbusy(false);
    }
  };
  // ↶ Undo: a post waits 5 seconds before it is sent, and can be taken back in that time
  const [undoable, setUndoable] = useState(false);
  const undoRef = useRef<{ id: number; restore: () => void } | null>(null);
  const sendPost = async (p: { text: string; photos: string[]; video: string; category: string; bg: number; privacy: "" | "friends" | "close" | "me"; place: Place | null; mood: string; poll?: { options: string[]; days: number; multi: boolean } | null; mates?: string[]; alsoStory?: boolean; voice?: { blob: Blob; sec: number } | null; atMs?: number | null; song?: { url: string; title: string } | null; pano?: number | null; fx3d?: boolean }) => {
    // no title box: the title is the first line of the text
    const first = plainText(p.text.trim()).split("\n")[0].slice(0, 60);
    const onlyVoice = !!p.voice && p.photos.length === 0;
    const title = first.length >= 3 ? first : first ? `${first}...` : onlyVoice ? "🎙 Voice" : "📷 Photo";
    const [cover = "", ...rest] = p.photos;
    const body = [p.text.trim(), ...rest.map((u) => `![](${u})`)].filter(Boolean).join("\n\n") || (onlyVoice ? "🎙" : "📷");
    setCbusy(true);
    try {
      // 🎙 the voice clip goes up first; the Mig carries its link
      const voice = p.voice ? { audio: await uploadVoice(p.voice.blob), audioSec: p.voice.sec } : {};
      // the colour only matters for a words-only post
      // 🪶 a small copy of the cover for the Feed list (the viewer keeps the full photo)
      const coverFile = cover ? cfilesRef.current[cover] : undefined;
      const thumb = coverFile && user ? await uploadThumb(`room_images/blog_${user.uid}`, coverFile) : "";
      const fields = { title, body, cover, category: p.category, video: p.video, ...(thumb ? { thumb } : {}), ...(p.privacy ? { privacy: p.privacy } : {}), ...(p.place ? { place: p.place.name, placeSub: p.place.sub } : {}), ...(p.mood ? { mood: p.mood } : {}), ...(p.poll ? { poll: p.poll } : {}), ...(p.mates?.length ? { mates: p.mates } : {}), ...(cover || p.video ? {} : { bg: p.bg }), ...(p.alsoStory ? { alsoStory: true } : {}), ...(p.song && !p.voice && !p.video ? { song: p.song } : {}), ...(cover && p.pano != null ? { pano: true, panoYaw: p.pano } : {}), ...(cover && p.fx3d ? { fx3d: true } : {}), ...voice };
      // ⏰ a Mig for later: the server keeps it and posts it at that time
      if (p.atMs) {
        await blogCall("schedule", { ...fields, atMs: p.atMs });
        setToast(`⏰ Scheduled · ${scheduleLabel(p.atMs)}`);
        window.setTimeout(() => setToast(""), 3200);
        return;
      }
      const r = await blogCall("create", fields);
      const st = (r as { story?: boolean }).story;
      if (st === true) setStoryPrefs((x) => (x ? { ...x, used: x.used + 1 } : x));
      const storyNote = st === true ? " · 📖 also in your story" : st === false ? " · 📖 today's 5 stories are used up" : "";
      // 📣 @all works once every 6 hours
      setToast(((r as { allSkipped?: boolean }).allSkipped ? "Migged ✓ · 📣 @all works once every 6 hours" : "Migged ✓") + storyNote);
      setReload((n) => n + 1);
      window.setTimeout(() => setToast(""), 3200);
    } catch (e) {
      // the post did not go: bring the text back so nothing is lost
      setCtext(p.text);
      setCphotos(p.photos);
      setCvideo(p.video);
      if (p.voice) setCvoice({ ...p.voice, url: URL.createObjectURL(p.voice.blob) });
      setCcat(p.category);
      setCpriv(p.privacy);
      setCplace(p.place);
      setCmood(p.mood);
      setCmates(p.mates || []);
      setCstory(p.alsoStory ?? null);
      setCsched(p.atMs ?? null);
      setCpoll(p.poll ? { options: p.poll.options, days: (p.poll.days as 1 | 3 | 7) || 3, multi: p.poll.multi } : null);
      cbgKeep.current = p.bg;
      setComposing(true);
      setCerr(blogError(e));
    } finally {
      setCbusy(false);
    }
  };
  // ✏️ save the post I am editing
  const saveEdit = async () => {
    if (!cedit || cbusy) return;
    setCerr("");
    if (!ctext.trim() && cphotos.length === 0 && !cvideo) return setCerr("Write something or add a photo.");
    const first = plainText(ctext.trim()).split("\n")[0].slice(0, 60);
    const title = first.length >= 3 ? first : first ? `${first}...` : "📷 Photo";
    const [cover = "", ...rest] = cphotos;
    const body = [ctext.trim(), ...rest.map((u) => `![](${u})`)].filter(Boolean).join("\n\n") || "📷";
    setCbusy(true);
    try {
      const coverFile = cover && cover !== cedit.cover ? cfilesRef.current[cover] : undefined;
      const thumb = coverFile && user ? await uploadThumb(`room_images/blog_${user.uid}`, coverFile) : "";
      await blogCall("edit", {
        postId: cedit.id, title, body, cover, category: ccat,
        place: cplace?.name || "", placeSub: cplace?.sub || "", mood: cmood, mates: cmates,
        ...(thumb ? { thumb } : {}), ...(cover || cvideo ? {} : { bg: cbg }),
        pano: !!cover && cpano != null, ...(cover && cpano != null ? { panoYaw: cpano } : {}),
        fx3d: !!cover && c3d,
      });
      clearWriter();
      setCedit(null);
      setComposing(false);
      setToast("Saved ✓");
      setReload((n) => n + 1);
      window.setTimeout(() => setToast(""), 2200);
    } catch (e) {
      setCerr(blogError(e));
    } finally {
      setCbusy(false);
    }
  };
  // 📖 is the "Also share to my story" box ticked? (never for 🔒 Only me / when today's 5 are used)
  const storyFull = !!storyPrefs && storyPrefs.used >= storyPrefs.max;
  const storyAllowed = !!storyPrefs && !cedit && cpriv !== "me" && cpriv !== "close" && !storyFull;
  const storyDefault = !!storyPrefs && storyPrefs.always && (!storyPrefs.mediaOnly || cphotos.length > 0 || !!cvideo);
  const storyOn = storyAllowed && (cstory ?? storyDefault);
  const publishInline = () => {
    setCerr("");
    if (!ctext.trim() && cphotos.length === 0 && !cvideo && !cvoice) return setCerr("Write something or add a photo.");
    // 📊 a poll: the text is the question, and it needs 2 answers or more
    const pollOpts = cpoll ? cpoll.options.map((o) => o.trim()).filter(Boolean) : [];
    if (cpoll && !ctext.trim()) return setCerr("Write the poll question first.");
    if (cpoll && pollOpts.length < 2) return setCerr("A poll needs at least 2 answers.");
    const poll = cpoll ? { options: pollOpts, days: cpoll.days, multi: cpoll.multi } : null;
    const payload = { text: ctext, photos: cphotos, video: cvideo, category: ccat, bg: cbg, privacy: cpriv, place: cplace, mood: cmood, poll, mates: cmates, alsoStory: storyOn, voice: cvoice, atMs: csched, song: csong, pano: cphotos.length ? cpano : null, fx3d: cphotos.length > 0 && c3d };
    clearWriter();
    dropDraft();
    setComposing(false);
    setUndoable(true);
    const id = window.setTimeout(() => {
      undoRef.current = null;
      setUndoable(false);
      void sendPost(payload);
    }, 5000);
    undoRef.current = {
      id,
      restore: () => {
        window.clearTimeout(id);
        undoRef.current = null;
        setUndoable(false);
        setCtext(payload.text);
        setCphotos(payload.photos);
        setCvideo(payload.video);
        setCvoice(payload.voice);
        setCsong(payload.song);
        setCcat(payload.category);
        setCpriv(payload.privacy);
        setCplace(payload.place);
        setCmood(payload.mood);
        setCmates(payload.mates);
        setCstory(payload.alsoStory);
        setCsched(payload.atMs);
        setCpoll(payload.poll ? { options: payload.poll.options, days: payload.poll.days, multi: payload.poll.multi } : null);
        cbgKeep.current = payload.bg;
        setComposing(true);
        setToast("Mig taken back");
        window.setTimeout(() => setToast(""), 2000);
      },
    };
  };

  const [fresh, setFresh] = useState(0);
  const [freshBy, setFreshBy] = useState<string[]>([]);
  // ✓ "you've seen everything new": the newest Mig of my last visit (time-ordered tabs)
  const seenTab = !author && !placeView && (tab === "new" || tab === "foryou" || tab === "friends" || tab === "following");
  const [seenMs, setSeenMs] = useState(0);
  useEffect(() => {
    if (!seenTab || !posts || !posts.length) return;
    const key = `migwith.feedSeen.${tab}`;
    const newest = Math.max(...posts.map((p) => p.createdMs));
    try {
      const before = Number(localStorage.getItem(key) || 0);
      setSeenMs((cur) => cur || before || 0);
      if (newest > before) localStorage.setItem(key, String(newest));
    } catch {
      // storage blocked: no divider
    }
  }, [seenTab, tab, posts]);
  useEffect(() => setSeenMs(0), [tab]);
  const newestKnown = useMemo(() => (posts && posts.length ? Math.max(...posts.map((p) => p.createdMs)) : 0), [posts]);
  useEffect(() => {
    if (author || !newestKnown || (tab !== "popular" && tab !== "new")) return;
    const col = collection(db, "blog_posts");
    const tick = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const snap = await getDocs(query(col, where("createdMs", ">", newestKnown), limit(20)));
        setFresh(snap.size);
        setFreshBy([...new Set(snap.docs.map((d) => String(d.get("author") || "")).filter(Boolean))].slice(0, 3));
      } catch {
        // quiet: the banner is only a nicety
      }
    };
    const id = window.setInterval(tick, 45_000);
    return () => window.clearInterval(id);
  }, [author, newestKnown, tab]);

  useEffect(() => {
    let alive = true;
    // 💾 the last first page of Popular / New shows at once (then the fresh one replaces it)
    const cacheKey = !author && (tab === "popular" || tab === "new" || tab === "foryou") ? `migwith.feedCache.${tab}` : "";
    let cached: BlogPost[] | null = null;
    try {
      const raw = cacheKey ? localStorage.getItem(cacheKey) : null;
      // an older cache has no reactNames / gift fields yet (🐞 "t.giftBy is undefined"
      // crashed the Feed for anyone whose browser kept a feed from before Post Gifts)
      if (raw)
        cached = (JSON.parse(raw) as BlogPost[]).map((p) => ({
          ...p,
          reactNames: Array.isArray(p.reactNames) ? p.reactNames : [],
          mates: Array.isArray(p.mates) ? p.mates : [],
          matesPending: Array.isArray(p.matesPending) ? p.matesPending : [],
          gifts: Number(p.gifts) || 0,
          giftCoins: Number(p.giftCoins) || 0,
          giftBy: Array.isArray(p.giftBy) ? p.giftBy : [],
          giftLast: typeof p.giftLast === "string" ? p.giftLast : "",
          pinnedComment: typeof p.pinnedComment === "string" ? p.pinnedComment : "",
        }));
    } catch {
      cached = null;
    }
    setPosts(cached && cached.length ? cached : null);
    setError("");
    setFresh(0);
    setVisible(FEED_PAGE);
    setHasMore(false);
    lastSnap.current = null;
    const col = collection(db, "blog_posts");
    const load = async (): Promise<BlogPost[]> => {
      const map = (s: Awaited<ReturnType<typeof getDocs>>) => s.docs.map((d) => toBlogPost(d.id, d.data() as Record<string, unknown>));
      if (author) return map(await getDocs(query(col, where("author", "==", author), limit(100)))).sort((a, b) => b.createdMs - a.createdMs);
      // 📍 every Everyone post written at one place
      if (placeView) return map(await getDocs(query(col, where("place", "==", placeView), limit(60)))).sort((a, b) => b.createdMs - a.createdMs);
      if (tab === "explore") {
        // 🧭 Explore: the most-liked Migs that have a picture or a video
        const snap = await getDocs(query(col, orderBy("hot", "desc"), limit(FEED_PAGE)));
        return map(snap).filter((p) => !!(p.cover || p.video || p.firstImage));
      }
      if (tab === "popular" || tab === "new" || tab === "foryou") {
        const snap = await getDocs(query(col, orderBy(tab === "popular" ? "hot" : "createdMs", "desc"), limit(FEED_PAGE)));
        lastSnap.current = (snap.docs[snap.docs.length - 1] as QueryDocumentSnapshot) || null;
        if (alive) setHasMore(snap.size >= FEED_PAGE);
        const first = map(snap);
        try {
          localStorage.setItem(cacheKey, JSON.stringify(first));
        } catch {
          // storage full / blocked
        }
        return first;
      }
      if (tab === "saved") {
        if (!user) return [];
        const ids = [...savedIds].slice(0, 50);
        const docs = await Promise.all(ids.map((id) => getDoc(doc(col, id))));
        return docs.filter((d) => d.exists()).map((d) => toBlogPost(d.id, d.data() as Record<string, unknown>)).sort((a, b) => b.createdMs - a.createdMs);
      }
      if (tab === "mine") {
        if (!user) return [];
        return map(await getDocs(query(col, where("authorUid", "==", user.uid), limit(100)))).sort((a, b) => b.createdMs - a.createdMs);
      }
      if (tab === "following") {
        const names = followedKey ? followedKey.split(",") : [];
        const out: BlogPost[] = [];
        for (let i = 0; i < names.length && i < 100; i += 10) {
          out.push(...map(await getDocs(query(col, where("author", "in", names.slice(i, i + 10)), limit(30)))));
        }
        return out.sort((a, b) => b.createdMs - a.createdMs).slice(0, 60);
      }
      // friends: 10 names per query (Firestore "in" limit)
      const names = friendsKey ? friendsKey.split(",") : [];
      const out: BlogPost[] = [];
      for (let i = 0; i < names.length && i < 100; i += 10) {
        out.push(...map(await getDocs(query(col, where("author", "in", names.slice(i, i + 10)), limit(30)))));
      }
      return out.sort((a, b) => b.createdMs - a.createdMs).slice(0, 60);
    };
    // 🔒 the 👥 Friends / 🔒 Only me posts I may see come from the server and join the list
    const withPrivate = async (p: BlogPost[]): Promise<BlogPost[]> => {
      if (!user || placeView || !(author || tab === "new" || tab === "foryou" || tab === "friends" || tab === "mine")) return p;
      try {
        const r = await blogCall("privateFeed", { scope: tab === "mine" && !author ? "mine" : "all", author: author || "" });
        let extra = (Array.isArray(r.posts) ? (r.posts as Record<string, unknown>[]) : []).map((x) => toBlogPost(String(x.id), x));
        if (tab === "friends" && !author) extra = extra.filter((x) => x.authorUid !== user.uid);
        // New: only the ones that belong among the posts loaded so far
        if ((tab === "new" || tab === "foryou") && !author && p.length >= FEED_PAGE) {
          const oldest = p[p.length - 1]?.createdMs || 0;
          extra = extra.filter((x) => x.createdMs >= oldest);
        }
        const have = new Set(p.map((x) => x.id));
        return [...p, ...extra.filter((x) => !have.has(x.id))].sort((a, b) => b.createdMs - a.createdMs);
      } catch {
        return p; // an older server: Everyone posts only
      }
    };
    load()
      .then(withPrivate)
      .then((p) => {
        if (!alive) return;
        setPosts(p);
        if (author || placeView || (tab !== "popular" && tab !== "new")) setHasMore(p.length > FEED_PAGE);
      })
      .catch(() => alive && (setError("Couldn't load the Feed. Please try again."), setPosts([])));
    return () => {
      alive = false;
    };
  }, [tab, author, user, friendsKey, followedKey, reload, placeView]);

  // 📄 the posts shown now (Popular / New: all loaded pages; other tabs: the first `visible`)
  const paged = !author && !placeView && (tab === "popular" || tab === "new" || tab === "foryou");
  const shown = posts ? (paged ? posts : posts.slice(0, visible)) : null;
  const loadMore = async () => {
    if (loadingMore || !hasMore || !posts) return;
    if (!paged) {
      setVisible((v) => v + FEED_PAGE);
      setHasMore(posts.length > visible + FEED_PAGE);
      return;
    }
    const after = lastSnap.current;
    if (!after) return setHasMore(false);
    const openTab = tab;
    setLoadingMore(true);
    try {
      const snap = await getDocs(query(collection(db, "blog_posts"), orderBy(openTab === "popular" ? "hot" : "createdMs", "desc"), startAfter(after), limit(FEED_PAGE)));
      if (openTab !== tab) return;
      lastSnap.current = (snap.docs[snap.docs.length - 1] as QueryDocumentSnapshot) || after;
      setHasMore(snap.size >= FEED_PAGE);
      const more = snap.docs.map((d) => toBlogPost(d.id, d.data() as Record<string, unknown>));
      setPosts((cur) => {
        const have = new Set((cur || []).map((p) => p.id));
        return [...(cur || []), ...more.filter((p) => !have.has(p.id))];
      });
    } catch {
      setHasMore(false);
    } finally {
      setLoadingMore(false);
    }
  };
  // ⬇ near the bottom, the next 12 come by themselves
  const moreRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = moreRef.current;
    if (!el || !hasMore) return;
    const io = new IntersectionObserver((e) => e.some((x) => x.isIntersecting) && void loadMore(), { rootMargin: "600px 0px" });
    io.observe(el);
    return () => io.disconnect();
  });

  // 🔴 live counts: the posts on screen are watched (10 per listener, the
  // first 40), so likes / reactions / comments / views never go stale — the
  // list is loaded once, and it showed "😢 4" while the Mig itself had 6.
  const liveIds = (shown || []).filter((p) => !p.privacy).slice(0, 40).map((p) => p.id).join(",");
  useEffect(() => {
    if (!liveIds) return;
    const list = liveIds.split(",");
    const offs: (() => void)[] = [];
    for (let i = 0; i < list.length; i += 10) {
      offs.push(
        onSnapshot(
          query(collection(db, "blog_posts"), where(documentId(), "in", list.slice(i, i + 10))),
          (snap) => {
            const fresh = new Map(snap.docs.map((d) => [d.id, toBlogPost(d.id, d.data() as Record<string, unknown>)]));
            setPosts((cur) =>
              cur
                ? cur.map((p) => {
                    const f = fresh.get(p.id);
                    return f && (f.likes !== p.likes || f.comments !== p.comments || f.views !== p.views || JSON.stringify(f.reactions) !== JSON.stringify(p.reactions) || f.reactNames.join() !== (p.reactNames || []).join() || f.mates.join() !== (p.mates || []).join() || f.matesPending.join() !== (p.matesPending || []).join() || JSON.stringify(f.poll) !== JSON.stringify(p.poll) || f.gifts !== p.gifts || f.pinnedComment !== p.pinnedComment)
                      ? { ...p, gifts: f.gifts, giftCoins: f.giftCoins, giftBy: f.giftBy, giftLast: f.giftLast, pinnedComment: f.pinnedComment, likes: f.likes, reactions: f.reactions, reactNames: f.reactNames, mates: f.mates, matesPending: f.matesPending, comments: f.comments, views: Math.max(f.views, p.views), poll: f.poll ?? p.poll }
                      : p;
                  })
                : cur
            );
          },
          () => {}
        )
      );
    }
    return () => offs.forEach((f) => f());
  }, [liveIds]);

  // my reactions for the posts on screen — one call (an older server: one read per post)
  const ids = (shown || []).map((p) => p.id).join(",");
  const privIds = (shown || []).filter((p) => p.privacy).map((p) => p.id).join(",");
  useEffect(() => {
    if (!user || !ids) return setLiked(new Set());
    let alive = true;
    const list = ids.split(",");
    blogCall("myReactions", { postIds: list, privateIds: privIds ? privIds.split(",") : [] })
      .then((r) => {
        if (!alive) return;
        const got = (r as { reactions?: Record<string, string> }).reactions || {};
        setLiked(new Set(Object.keys(got)));
        setReactOf((m) => ({ ...m, ...got }));
      })
      .catch(() =>
        Promise.all(
          list.map((id) =>
            getDoc(doc(db, "blog_posts", id, "likes", user.uid))
              .then((s) => (s.exists() ? id : ""))
              .catch(() => "")
          )
        ).then((r) => alive && setLiked(new Set(r.filter(Boolean))))
      );
    return () => {
      alive = false;
    };
  }, [ids, privIds, user]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 2400);
    return () => clearTimeout(t);
  }, [toast]);

  const colorOf = useSenderColors(useMemo(() => Array.from(new Set([username, ...(posts || []).map((p) => p.author)].filter(Boolean))), [posts, username]));

  // 😀 my reaction per post (👍 when I liked it and the type is not known yet)
  const [reactOf, setReactOf] = useState<Record<string, string>>({});
  const REACTION_LIST = ["👍", "❤️", "😂", "😮", "😢", "😡"];
  // pick one of the six (tap the same one again to take it back)
  // 👥 me first in "anima, vip and 46 others" when I react, out when I take it back
  const namesWith = (q: BlogPost, on: boolean) => (username ? (on ? [username, ...(q.reactNames || []).filter((n) => n !== username)] : (q.reactNames || []).filter((n) => n !== username)).slice(0, 2) : q.reactNames || []);
  const react = async (p: BlogPost, emoji: string) => {
    if (!user) return router.push("/login");
    bumpLikedAuthor(p.author);
    const before = reactOf[p.id] ?? (liked.has(p.id) ? "👍" : null);
    const next = before === emoji ? null : emoji;
    setReactOf((m) => ({ ...m, [p.id]: next ?? "" }));
    setPosts((list) => (list || []).map((q) => (q.id === p.id ? { ...q, reactNames: namesWith(q, !!next) } : q)));
    setLiked((s) => {
      const x = new Set(s);
      if (next) x.add(p.id);
      else x.delete(p.id);
      return x;
    });
    try {
      const r = await blogCall("react", { postId: p.id, reaction: next ?? "" });
      setReactOf((m) => ({ ...m, [p.id]: String(r.reaction || "") }));
      setPosts((list) => (list || []).map((q) => (q.id === p.id ? { ...q, likes: Number(r.likes ?? q.likes) } : q)));
    } catch (e) {
      setReactOf((m) => ({ ...m, [p.id]: before ?? "" }));
      setToast(blogError(e));
    }
  };
  const like = async (p: BlogPost) => {
    if (!user) return router.push("/login");
    if (!liked.has(p.id)) bumpLikedAuthor(p.author);
    const was = liked.has(p.id);
    const flip = (on: boolean, n: number) => {
      setLiked((s) => {
        const x = new Set(s);
        if (on) x.add(p.id);
        else x.delete(p.id);
        return x;
      });
      setPosts((list) => (list || []).map((q) => (q.id === p.id ? { ...q, likes: n, reactNames: namesWith(q, on) } : q)));
    };
    flip(!was, Math.max(0, p.likes + (was ? -1 : 1))); // at once; the server settles it
    try {
      const r = await blogCall("like", { postId: p.id });
      flip(r.liked === true, Number(r.likes ?? p.likes));
    } catch (e) {
      flip(was, p.likes);
      setToast(blogError(e));
    }
  };
  const share = async (p: BlogPost) => {
    const url = `${window.location.origin}/feed/${p.id}`;
    try {
      if (navigator.share) await navigator.share({ title: p.title, text: `📰 ${p.title} — a Mig by ${p.author} on miGlife`, url });
      else {
        await navigator.clipboard.writeText(url);
        setToast("Link copied ✓");
      }
    } catch {
      // closed the share sheet
    }
  };

  // 🔒 change who can see one of my Migs, from its card
  // 🤝 take my name off someone's Mig
  const removeMeAsMate = async (p: BlogPost) => {
    try {
      await blogCall("mateRemove", { postId: p.id });
      setPosts((list) => (list || []).map((q) => (q.id === p.id ? { ...q, mates: (q.mates || []).filter((n) => n.toLowerCase() !== username.toLowerCase()) } : q)));
      setToast("Removed from MigMates ✓");
    } catch (e) {
      setToast(blogError(e));
    }
  };
  const setMigPrivacy = async (p: BlogPost, k: "" | "friends" | "close" | "me") => {
    setPosts((cur) => (cur ? cur.map((x) => (x.id === p.id ? { ...x, privacy: k } : x)) : cur));
    try {
      await blogCall("setPrivacy", { postId: p.id, privacy: k || "everyone" });
      setToast(`Now: ${blogPrivacyLabel(k)}`);
    } catch (e) {
      setPosts((cur) => (cur ? cur.map((x) => (x.id === p.id ? { ...x, privacy: p.privacy } : x)) : cur));
      setToast(blogError(e));
    }
    window.setTimeout(() => setToast(""), 2200);
  };
  // 🗑 delete one of my Migs from its card
  const deleteMig = async (p: BlogPost) => {
    if (!confirm("Delete this Mig?")) return;
    setPosts((cur) => (cur ? cur.filter((x) => x.id !== p.id) : cur));
    try {
      await blogCall("delete", { postId: p.id });
      setToast("Mig deleted");
    } catch (e) {
      setToast(blogError(e));
      setReload((n) => n + 1);
    }
    window.setTimeout(() => setToast(""), 2200);
  };
  // 🫧 X2: a Mig opens in a sheet from the bottom (pull it down, ✕ or Back closes it)
  const [sheetId, setSheetId] = useState("");
  const [searching, setSearching] = useState(false); // 🔍 the search page
  const [moreOpen, setMoreOpen] = useState(false); // ••• the More tab's list
  const { badges } = useSession();
  // 📅 Share again: the old Mig, shared as a new one (the share sheet)
  const shareMemory = async (m: Memory) => {
    const pub = await getDoc(doc(db, "blog_posts", m.id)).catch(() => null);
    if (pub && pub.exists()) setSharing(toBlogPost(pub.id, pub.data() as Record<string, unknown>));
  };
  // ⚙️ "Don't mention me in System posts" (birthdays, welcome, Top Migs)
  const sysOptOut = async () => {
    try {
      await blogCall("sysOptOut", { off: true });
      setToast("OK — System posts won't mention you");
    } catch (e) {
      setToast(blogError(e));
    }
    window.setTimeout(() => setToast(""), 2600);
  };
  const openSheet = (id: string) => {
    setSheetId(id);
    try {
      window.history.pushState({ migSheet: id }, "");
    } catch {
      // no history
    }
  };
  const closeSheet = () => {
    if (!sheetId) return;
    // the Back step we added goes too (popstate below clears the sheet)
    if ((window.history.state as { migSheet?: string } | null)?.migSheet) window.history.back();
    else setSheetId("");
  };
  useEffect(() => {
    const onPop = () => setSheetId("");
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  useEffect(() => {
    if (!sheetId) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [sheetId]);
  const meColor = colorOf(username) || "#2563EB";
  // 👤 Mine = only my own wall and my posts (no stories, tabs or writer box)
  const mineOnly = (!author && !!user && (tab === "mine" || tab === "saved")) || (!author && !!placeView);
  return (
    <div data-feed="" className="relative -mb-8 min-h-[calc(100dvh-60px)] overflow-hidden bg-[#EEF2F9]">
      <section className="relative mx-auto max-w-2xl pb-24">
        {/* 🎨 Feed 2026-11-24: the bottom bar — Home · Friends · ＋ · Notifications · Profile */}
        {!author && !embedded && user && (
          <nav className="fixed inset-x-0 bottom-0 z-40 mx-auto flex max-w-2xl items-end bg-white pb-[max(10px,env(safe-area-inset-bottom))] pt-2 shadow-[0_-2px_8px_rgba(15,40,100,.06)]">
            {(
              [
                ["Home", null, <path key="h" d="M3 11 12 3l9 8v10h-6v-6H9v6H3z" fill="currentColor" />],
                ["Friends", "/friends", <g key="f" fill="currentColor"><circle cx="8" cy="8" r="3.5" /><circle cx="16.5" cy="8.5" r="3" /><path d="M1.5 20c0-4 3-6.5 6.5-6.5s6.5 2.5 6.5 6.5zM14 20c0-2.5-.8-4.5-2-5.8 1.2-.6 2.6-.9 4-.9 3.5 0 6.5 2.3 6.5 6.7z" /></g>],
                ["+", null, null],
                ["Notifications", "/alerts", <g key="n" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z" /><path d="M10 20a2 2 0 0 0 4 0" /></g>],
                ["Profile", "/profile/me", <g key="p" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4.5 3.6-7 8-7s8 2.5 8 7z" /></g>],
              ] as [string, string | null, React.ReactNode][]
            ).map(([label, href, icon]) =>
              label === "+" ? (
                <button key="+" type="button" onClick={() => (window.scrollTo({ top: 0, behavior: "smooth" }), setComposing(true))} aria-label="Write a Mig" className="flex flex-1 justify-center">
                  <span className="mb-1.5 flex h-[52px] w-[52px] items-center justify-center rounded-full bg-[#1D4ED8] text-[32px] font-light leading-none text-white shadow-[0_6px_14px_-6px_rgba(29,78,216,.7)] transition active:scale-95">+</span>
                </button>
              ) : href ? (
                <Link key={label} href={href} className="relative flex flex-1 flex-col items-center gap-0.5 text-[11.5px] text-[#3B4763]">
                  <svg viewBox="0 0 24 24" className="h-6 w-6">{icon}</svg>
                  {label}
                  {label === "Notifications" && badges.alerts > 0 && (
                    <span className="absolute left-1/2 top-[-4px] ml-1 min-w-[18px] rounded-full border-2 border-white bg-[#E53935] px-1 text-center text-[10px] font-bold leading-[14px] text-white">{badges.alerts > 99 ? "99+" : badges.alerts}</span>
                  )}
                </Link>
              ) : (
                <button key={label} type="button" onClick={() => (setTagView(""), setTab("new"), window.scrollTo({ top: 0, behavior: "smooth" }))} className="flex flex-1 flex-col items-center gap-0.5 text-[11.5px] text-[#1D4ED8]">
                  <svg viewBox="0 0 24 24" className="h-6 w-6">{icon}</svg>
                  {label}
                </button>
              )
            )}
          </nav>
        )}
        {author ? (
          <div className="px-3 sm:px-6">
            <PageTitle title={`${author}'s Feed`} subtitle="Every Mig by this writer" icon="📰" backHref={`/profile/${encodeURIComponent(author)}`} />
          </div>
        ) : (
          // 🎨 design A: gradient header band
          <div className="mb-1 flex items-center justify-between px-5 pb-2 pt-4">
            {mineOnly ? (
              <button
                type="button"
                onClick={() => (placeView ? setPlaceView("") : setTab(tab === "saved" ? "mine" : "new"))}
                aria-label="Back to the Feed"
                className="flex min-w-0 items-center gap-2.5 text-[#1E1B4B] transition active:scale-95"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FFFFFF] text-[18px] font-black shadow-[0_6px_14px_-8px_rgba(60,64,140,.55)]">←</span>
                <span className="truncate text-[22px] font-black tracking-tight">{placeView ? `📍 ${placeView}` : tab === "saved" ? "🔖 Saved Migs" : "My Migs"}</span>
              </button>
            ) : (
              <h1 className="feed-logo pl-0.5 pr-1 text-[34px] leading-[1.3]">
                {/* 🎨 Feed 2026-11-24 (miglife "A"): handwritten Pacifico, blue → violet, soft shadow */}
                miGlife
              </h1>
            )}
            {user && !mineOnly && (
              <div className="flex items-center gap-2.5">
                {/* ＋ and 🔔 live in the bottom bar; only here when that bar isn't shown (no duplicate) */}
                {(author || embedded) && (<>
                {/* ＋ write a Mig */}
                <button type="button" onClick={() => setComposing(true)} aria-label="Write a Mig" title="Write a Mig" className="flex h-[38px] w-[38px] items-center justify-center rounded-full transition hover:bg-[#E3E9F4] active:scale-95">
                  <svg viewBox="0 0 24 24" className="h-[26px] w-[26px]" fill="none" stroke="#0B1B3F" strokeWidth="2.4" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
                </button>
                {/* 🔔 alerts, with how many are new */}
                <Link href="/alerts" aria-label="Alerts" title="Alerts" className="relative flex h-[38px] w-[38px] items-center justify-center rounded-full transition hover:bg-[#E3E9F4] active:scale-95">
                  <svg viewBox="0 0 24 24" className="h-[26px] w-[26px]" fill="none" stroke="#0B1B3F" strokeWidth="2"><path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z" /><path d="M10 20a2 2 0 0 0 4 0" /></svg>
                  {badges.alerts > 0 && (
                    <span className="absolute -right-0.5 -top-0.5 min-w-[18px] rounded-full border-2 border-white bg-[#E53935] px-1 text-center text-[10px] font-bold leading-[14px] text-white">{badges.alerts > 99 ? "99+" : badges.alerts}</span>
                  )}
                </Link>
                </>)}
                {/* 👤 my picture → my own posts (the Mine tab) */}
                <button type="button" onClick={() => setTab("mine")} aria-label="My Migs" title="My Migs" className="relative rounded-full transition active:scale-95" style={{ boxShadow: "0 0 0 2.5px #2563EB" }}>
                  <Avatar name={username} color={meColor} size={40} />
                  <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white bg-[#22C55E]" />
                </button>
              </div>
            )}
          </div>
        )}

        {!author && !mineOnly && TAB_LOOK === "appbar" && (() => {
          // 🎨 Feed 2026-11-24: a white bar — Home · For You · Popular · 🕌 Prayer · Explore · More;
          // the chosen one is a blue tile. More opens Friends, Following, Mine, Saved, Search, MigClips.
          const MAIN: [Tab, string, React.ReactNode][] = [
            ["new", "Home", <path key="h" d="M3 11 12 3l9 8v10h-6v-6H9v6H3z" fill="currentColor" />],
            ["foryou", "For You", <path key="f" d="M12 2l2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2z" fill="currentColor" />],
            ["popular", "Popular", <path key="p" d="M12 2s6 5 6 11a6 6 0 0 1-12 0c0-3 2-5 2-5s0 3 2 4c0-5 2-10 2-10z" fill="currentColor" />],
            ["explore", "Explore", <g key="e"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M15.5 8.5 13 13l-4.5 2.5L11 11z" fill="currentColor" /></g>],
          ];
          const inMore = !MAIN.some(([k]) => k === tab);
          const MORE: [string, string, () => void][] = [
            ["👥", "Friends", () => setTab("friends")],
            ["⭐", "Following", () => setTab("following")],
            ["👤", "My Migs", () => setTab("mine")],
            ["🔖", "Saved", () => setTab("saved")],
            ["🔍", "Search", () => setSearching(true)],
            ["🎬", "MigClips", () => setReelsStart("")],
          ];
          const tile = (on: boolean) => `relative flex flex-1 flex-col items-center gap-[3px] rounded-2xl py-[7px] text-[12px] transition active:scale-95 ${on ? "bg-[#1D4ED8] text-white" : "text-[#1F2A44]"}`;
          return (
            <div className="sticky top-0 z-30 bg-[#EEF2F9] px-2.5 pb-2 pt-1">
              <div className="flex rounded-[22px] bg-white p-[5px] shadow-[0_2px_8px_rgba(15,40,100,.06)]">
                {MAIN.flatMap(([k, label, icon]) => [
                  <button
                    key={k}
                    ref={(el) => {
                      tabRefs.current[k] = el;
                    }}
                    type="button"
                    onClick={() => (setTagView(""), setMoreOpen(false), k === tab ? setReload((n) => n + 1) : setTab(k))}
                    className={tile(tab === k)}
                  >
                    <svg viewBox="0 0 24 24" className="h-5 w-5">{icon}</svg>
                    {label}
                  </button>,
                  // 🕌 Prayer Times, between Popular and Explore (miglife 2026-12-04)
                  ...(k === "popular"
                    ? [
                        <button key="prayer" type="button" onClick={() => (setMoreOpen(false), router.push("/prayer"))} className={tile(false)}>
                          <span className="flex h-5 w-5 items-center justify-center text-[17px] leading-none">🕌</span>
                          Prayer
                        </button>,
                      ]
                    : []),
                ])}
                <button type="button" onClick={() => setMoreOpen((v) => !v)} className={tile(inMore)} aria-expanded={moreOpen}>
                  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor"><circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" /></svg>
                  {inMore ? (TABS.find(([k]) => k === tab)?.[1] || "More").replace(/^\S+ /, "") : "More"}
                </button>
              </div>
              {moreOpen && (
                <>
                  <span className="fixed inset-0 z-40" onClick={() => setMoreOpen(false)} />
                  <div className="absolute right-3 top-full z-50 w-48 overflow-hidden rounded-2xl bg-white py-1 shadow-[0_12px_28px_-10px_rgba(15,40,100,.35)]">
                    {MORE.map(([ic, label, go]) => (
                      <button key={label} type="button" onClick={() => (setMoreOpen(false), setTagView(""), go())} className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-[14.5px] text-[#1F2A44] hover:bg-[#EEF2FA]">
                        <span className="w-5 text-center">{ic}</span>
                        {label}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          );
        })()}
        {!author && !mineOnly && TAB_LOOK === "pills" && (
          // T2 · Gradient pill: a white pill for each tab; the chosen one turns miGlife-colour
          <div className="no-scrollbar sticky top-0 z-30 mb-2 flex gap-2 overflow-x-auto bg-[#F4F4F8] px-3.5 pb-2 pt-1">
            {TABS.map(([k, label]) => (
              <button
                key={k}
                ref={(el) => {
                  tabRefs.current[k] = el;
                }}
                type="button"
                onClick={() => (setTagView(""), k === tab ? setReload((n) => n + 1) : setTab(k))}
                // 🎨 D3: every tab is a 6D key in its own colour; the chosen one is filled
                className="mb-1 shrink-0 whitespace-nowrap rounded-[16px] px-4 py-2.5 text-[13.5px] font-black transition active:translate-y-[2px]"
                style={tabKeyStyle(k, tab === k)}
              >
                {k === "popular" ? "🔥 " : ""}
                {label}
              </button>
            ))}
          </div>
        )}
        {!author && !mineOnly && TAB_LOOK === "underline" && (
          // T1 · Underline: just the words; a miGlife-colour line slides under the chosen one
          <div className="sticky top-0 z-30 mb-2 bg-[#F4F4F8]/90 px-2 pt-1 backdrop-blur-md">
            <div className="relative flex border-b border-[#E3E5F0]">
              <span
                aria-hidden
                className="pointer-events-none absolute -bottom-px h-[3px] rounded-full bg-gradient-to-r from-[#F59E0B] via-[#EC4899] to-[#8B5CF6] transition-[left,width] duration-300 ease-out"
                style={ind ? { left: ind.left + 8, width: Math.max(0, ind.width - 16) } : { opacity: 0 }}
              />
              {TABS.map(([k, label]) => (
                <button
                  key={k}
                  ref={(el) => {
                    tabRefs.current[k] = el;
                  }}
                  type="button"
                  onClick={() => (setTagView(""), k === tab ? setReload((n) => n + 1) : setTab(k))}
                  className={`relative flex-1 whitespace-nowrap px-1 pb-3 pt-2 text-[14px] font-extrabold transition-colors ${tab === k ? "text-[#1E1B4B]" : "text-[#8A8FB0]"}`}
                >
                  {k === "popular" && tab === k ? "🔥 " : ""}
                  {label}
                </button>
              ))}
            </div>
          </div>
        )}
        {!author && !mineOnly && TAB_LOOK === "icons" && (
          // T3 · Icon tabs: a white card, an icon over each name; the chosen one glows
          <div className="sticky top-0 z-30 mx-3.5 mb-3 mt-1 grid grid-cols-5 rounded-[22px] bg-[#FFFFFF]/95 p-1.5 shadow-[0_12px_26px_-18px_rgba(60,64,140,.6)] backdrop-blur-md">
            <span
              aria-hidden
              className="pointer-events-none absolute bottom-1.5 top-1.5 rounded-[16px] bg-gradient-to-br from-[#FFF1E6] to-[#FCE7F3] transition-[left,width] duration-300 ease-out"
              style={ind ? { left: ind.left, width: ind.width } : { opacity: 0 }}
            />
            {TABS.map(([k, label]) => (
              <button
                key={k}
                ref={(el) => {
                  tabRefs.current[k] = el;
                }}
                type="button"
                onClick={() => (setTagView(""), k === tab ? setReload((n) => n + 1) : setTab(k))}
                className="relative z-10 flex flex-col items-center gap-0.5 rounded-2xl py-1.5"
              >
                <span className={`text-[19px] leading-none transition ${tab === k ? "scale-110" : "opacity-80 grayscale-[.3]"}`}>{TAB_ICONS[k]}</span>
                <span className={`whitespace-nowrap text-[11px] font-extrabold ${tab === k ? "text-[#DB2777]" : "text-[#8A8FB0]"}`}>{label}</span>
              </button>
            ))}
          </div>
        )}

        {/* 📸 stories, right under the tabs (miglife 2026-11-24) */}
        {!author && !mineOnly && <StoryRow myUid={user?.uid} myName={username} friends={friends} colorOf={colorOf} />}
        {/* 🕌 Prayer times for my city (hidden with ✕, back in the Prayer page's ⚙) */}
        {!author && !mineOnly && !embedded && user && <div className="px-2.5 pt-2"><PrayerFeedCard /></div>}
        {/* #️⃣ trending hashtags (New / Popular / For You) */}
        {!author && !mineOnly && (tab === "new" || tab === "popular" || tab === "foryou") && trending.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto px-3.5 pb-1.5 pt-0.5 [scrollbar-width:none]">
            <span className="shrink-0 pl-1 pr-0.5 text-[12.5px] font-black text-[#6D28D9]">🔥 Trending</span>
            {trending.map((t) => (
              <button key={t.tag} type="button" onClick={() => setTagView(t.tag)} className="shrink-0 px-1 py-1 text-[12.5px] font-extrabold text-[#6D28D9]">
                #{t.tag}
                <span className="ml-1 text-[10.5px] font-bold text-[#A78BFA]">{t.count}</span>
              </button>
            ))}
          </div>
        )}

        {false && !author && (
          <div className="no-scrollbar mx-3.5 mb-1 flex gap-2 overflow-x-auto">
            {([["all", "All"], ["photos", "📷 Photos"]] as const).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setMedia(k)}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-[12.5px] font-extrabold transition ${
                  media === k ? "bg-[#1D4ED8] text-white" : "bg-white text-[#4F46E5] shadow-[0_1px_0_#C9D8EA]"
                }`}
              >
                {label}
              </button>
            ))}
            {/* 🎬 video posts need the backend (storage + rules) — coming soon */}
            <span className="shrink-0 rounded-full bg-white/60 px-3.5 py-1.5 text-[12.5px] font-bold text-[#9AA0C4]">🎬 Videos · soon</span>
            {BLOG_CATEGORIES.map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setCat(cat === k ? "all" : k)}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-[12.5px] font-extrabold transition ${
                  cat === k ? "bg-[#1D4ED8] text-white" : "bg-white text-[#4F46E5] shadow-[0_1px_0_#C9D8EA]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        {/* ✍️ "What's on your mind?" — opens the writer */}
        {!author && user && composing && (() => {
          // ✍️ C1 · Text Art writer: with no photo or video, you write right on the
          // colour your post will have in the Feed, and pick that colour below
          const art = cphotos.length === 0 && !cvideo && !cvideoBusy;
          const [bgFill, ink] = cbg === PLAIN_BG ? ["#F6F7FC", "#1E1B4B"] : TEXT_ART[cbg] || TEXT_ART[0];
          const empty = !ctext.trim() && cphotos.length === 0 && !cvideo && !cvoice;
          const len = ctext.trim().length;
          const artSize = len <= 60 ? "text-[23px]" : len <= 140 ? "text-[19px]" : "text-[16px]";
          // 📝 N1 (2026-11-25): the writer is a full-screen "New post" page — ✕ · title · Post on top,
          // me + who sees it, quick chips, the words, then the media tiles and the bottom bar
          const postLabel = cedit ? (cbusy ? "Saving…" : "Save") : cbusy ? "Migging…" : csched ? "Schedule" : "Mig it ➤";
          const postOff = cbusy || cvideoBusy || empty;
          const chipCls = "flex shrink-0 items-center gap-1.5 rounded-full border-[1.5px] px-3 py-1.5 text-[13px] font-bold transition active:scale-95";
          return typeof document === "undefined" ? null : createPortal(
            <div data-nodark className="fixed inset-0 z-[80] flex justify-center bg-[#0B1F3A]/30">
            <div className="flex h-[100dvh] w-full max-w-[560px] flex-col bg-white text-[#0B1B3F]">
              <div className="flex items-center gap-2 px-3 pb-1.5 pt-[max(10px,env(safe-area-inset-top))]">
                <button type="button" onClick={closeWriter} aria-label="Close" className="flex h-10 w-10 items-center justify-center rounded-full text-[19px] font-bold text-[#0B1B3F] active:bg-[#F1F4FA]">
                  ✕
                </button>
                <div className="flex-1 text-center text-[17px] font-extrabold">{cedit ? "Edit post" : "New post"}</div>
                <button
                  type="button"
                  onClick={cedit ? saveEdit : publishInline}
                  disabled={postOff}
                  className={`h-10 rounded-xl px-5 text-[14.5px] font-extrabold transition active:scale-95 ${postOff ? "bg-[#E6EBF4] text-[#9AA6BF]" : "bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] text-white shadow-[0_6px_14px_-8px_rgba(29,78,216,.9)]"}`}
                >
                  {postLabel}
                </button>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
              <div className="flex items-center gap-3 pt-2">
                <Avatar name={username} color={meColor} size={52} ring />
                <div className="min-w-0 flex-1">
                  <div className="text-[15px] font-black leading-snug text-[#1E1B4B]">
                    {username}
                    {cmates.length > 0 && cpriv !== "me" && cpriv !== "close" && (
                      <button type="button" onClick={() => setCmatesOpen(true)} className="ml-1 text-left font-semibold text-[#4B4F7A]">
                        — with <b className="font-black text-[#1E1B4B]">{withLine(cmates)}</b>
                      </button>
                    )}
                    {/* 😊 M1: "mahin is 😊 happy" — tap to change, ✕ to take it off */}
                    {blogMood(cmood) && (
                      <span className="font-semibold text-[#4B4F7A]">
                        {" "}
                        <button type="button" onClick={() => setCmoodOpen(true)}>
                          is {blogMood(cmood)![0]} <b className="font-black text-[#1E1B4B]">{blogMood(cmood)![1]}</b>
                        </button>
                        <button type="button" onClick={() => setCmood("")} aria-label="Remove mood" className="ml-1 text-[12px] font-black text-[#A0A6C2]">
                          ✕
                        </button>
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1 text-[12px] font-semibold text-[#8A8FB0]">
                    <button
                      type="button"
                      disabled={!!cedit}
                      title={cedit ? "Change it from the Mig's ⋯ menu" : undefined}
                      onClick={() => {
                        setCprivOpen((v) => !v);
                        setCcatOpen(false);
                        setCmoodOpen(false);
                      }}
                      className="rounded-full bg-[#F1F2F8] px-2 py-0.5 font-extrabold text-[#4B4F7A]"
                    >
                      {blogPrivacyLabel(cpriv)} ▾
                    </button>
                    ·
                    <button
                      type="button"
                      onClick={() => {
                        setCcatOpen((v) => !v);
                        setCmoodOpen(false);
                      }}
                      className="font-extrabold text-[#6366F1]"
                    >
                      {BLOG_CATEGORIES.find(([k]) => k === ccat)?.[1] ?? "Topic"} ▾
                    </button>
                  </div>
                  {cplace && (
                    <span className="mt-1 inline-flex max-w-full items-center gap-1 rounded-full bg-gradient-to-r from-[#FFE4E6] to-[#FCE7F3] px-2.5 py-0.5 text-[12px] font-extrabold text-[#BE185D]">
                      <button type="button" onClick={() => setCplaceOpen(true)} className="truncate">
                        📍 {cplace.name}
                        {cplace.sub ? <span className="font-semibold text-[#BE185D]/70">, {cplace.sub.split(",")[0]}</span> : null}
                      </button>
                      <button type="button" onClick={() => setCplace(null)} aria-label="Remove place" className="pl-0.5 font-black">
                        ✕
                      </button>
                    </span>
                  )}
                  {/* 🎵 the chosen song, under my name */}
                  {csong && !cvoice && !cvideo && (
                    <div className="mt-1 flex items-center gap-1.5">
                      <button type="button" onClick={() => setCsongOpen(true)} className="min-w-0">
                        <SongLine title={csong.title} className="max-w-[200px]" />
                      </button>
                      <button type="button" onClick={() => setCsong(null)} aria-label="Remove the song" className="text-[12px] font-black text-[#A0A6C2]">
                        ✕
                      </button>
                    </div>
                  )}
                </div>
                {csong && !cvoice && !cvideo && <SongCorner playing={csongPlay.playing} muted={csongPlay.muted} inline />}
              </div>
              {/* quick chips (scroll sideways) */}
              <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-0.5">
                {!cedit && (
                  <button
                    type="button"
                    disabled={!!cvoice || !!cvideo}
                    onClick={() => setCsongOpen(true)}
                    className={`${chipCls} disabled:opacity-40 ${csong ? "border-[#F0ABFC] bg-[#FDF2F8] text-[#A21CAF]" : "border-[#DCE4F2] bg-white"}`}
                  >
                    🎵 {csong ? csong.title : "Music"}
                  </button>
                )}
                {cpriv !== "me" && cpriv !== "close" && (
                  <button type="button" onClick={() => setCmatesOpen(true)} className={`${chipCls} ${cmates.length ? "border-[#93B4F5] bg-[#EEF4FF] text-[#1D4ED8]" : "border-[#DCE4F2] bg-white"}`}>
                    🤝 Tag friends{cmates.length ? ` · ${cmates.length}` : ""}
                  </button>
                )}
                <button type="button" onClick={() => setCplaceOpen(true)} className={`${chipCls} ${cplace ? "border-[#93B4F5] bg-[#EEF4FF] text-[#1D4ED8]" : "border-[#DCE4F2] bg-white"}`}>
                  📍 {cplace ? cplace.name : "Location"}
                </button>
                <button type="button" onClick={() => (setCmoodOpen((v) => !v), setCcatOpen(false))} className={`${chipCls} ${cmood || cmoodOpen ? "border-[#93B4F5] bg-[#EEF4FF] text-[#1D4ED8]" : "border-[#DCE4F2] bg-white"}`}>
                  😊 Feeling
                </button>
                {!cedit && (
                  <button
                    type="button"
                    disabled={cbusy || cphotos.length > 0 || !!cvideo}
                    onClick={() => setCpoll((v) => (v ? null : { options: ["", ""], days: 3, multi: false }))}
                    className={`${chipCls} disabled:opacity-40 ${cpoll ? "border-[#93B4F5] bg-[#EEF4FF] text-[#1D4ED8]" : "border-[#DCE4F2] bg-white"}`}
                  >
                    📊 Poll
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setCtext((t) => (t && !/\s$/.test(t) ? `${t} @` : `${t}@`));
                    window.setTimeout(() => ctextRef.current?.focus(), 0);
                  }}
                  className={`${chipCls} border-[#DCE4F2] bg-white`}
                >
                  @ Mention
                </button>
              </div>
              {cedit && (
                <div className="mt-2.5 rounded-xl bg-[#EEF0FF] px-3 py-1.5 text-[12.5px] font-bold text-[#4F46E5]">✏️ Editing your Mig — change it and tap Save ✓</div>
              )}
              {cdraftNote && !cedit && (
                <div className="mt-2.5 flex items-center justify-between rounded-xl bg-[#FFF7E6] px-3 py-1.5 text-[12.5px] font-bold text-[#B45309]">
                  <span>📝 Your draft is back</span>
                  <button type="button" onClick={() => (clearWriter(), dropDraft())} className="font-extrabold text-[#DC2626]">
                    Discard
                  </button>
                </div>
              )}
              {closeAsk && (
                <div className="fixed inset-0 z-[90] flex items-end justify-center bg-[#0B1F3A]/40" onClick={() => setCloseAsk(false)}>
                  <div onClick={(e) => e.stopPropagation()} className="w-full max-w-[560px] rounded-t-[24px] bg-white px-5 pb-[max(18px,env(safe-area-inset-bottom))] pt-2.5 shadow-2xl">
                    <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#D5DCE8]" />
                    <div className="mb-1 text-[14px] font-bold text-[#5B6B8C]">Finish your post later?</div>
                    {[
                      ["💾", "Save as draft", "text-[#0B1B3F]", () => (setCloseAsk(false), setComposing(false))],
                      ["🗑", "Discard post", "text-[#E11D48]", () => (setCloseAsk(false), clearWriter(), dropDraft(), setComposing(false))],
                      ["✔️", "Keep writing", "text-[#0B1B3F]", () => setCloseAsk(false)],
                    ].map(([icon, label, cls, run]) => (
                      <button key={label as string} type="button" onClick={run as () => void} className={`flex w-full items-center gap-3.5 py-2.5 text-left text-[15.5px] font-bold ${cls as string}`}>
                        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F1F4FA] text-[17px]">{icon as string}</span>
                        {label as string}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {cmatesOpen && (
                // 🤝 MigMates: tick friends; each one approves before their name shows
                <div className="fixed inset-0 z-[60] flex items-end justify-center bg-[#0B1F3A]/40 sm:items-center sm:p-4" onClick={() => setCmatesOpen(false)}>
                  <div onClick={(e) => e.stopPropagation()} className="flex max-h-[80dvh] w-full max-w-md flex-col rounded-t-[26px] bg-[#FFFFFF] p-4 shadow-2xl sm:rounded-[26px]">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-[17px] font-black text-[#1E1B4B]">🤝 Add MigMates</span>
                      <button type="button" onClick={() => setCmatesOpen(false)} className="rounded-full bg-[#2563EB] px-4 py-1.5 text-[13px] font-black text-white shadow-[0_3px_0_#173EA8]">
                        Done{cmates.length ? ` · ${cmates.length}` : ""}
                      </button>
                    </div>
                    <p className="mb-2 text-[12px] font-semibold text-[#8A8FB0]">Each friend says ✓ Join first — then their name shows on your Mig.</p>
                    <input
                      value={cmatesQ}
                      onChange={(e) => setCmatesQ(e.target.value)}
                      placeholder="🔎 Search friends"
                      className="h-11 rounded-2xl bg-[#F4F6FD] px-3.5 text-[14px] text-[#1E1B4B] outline-none placeholder:text-[#9AA3BD]"
                    />
                    {cmates.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {cmates.map((n) => (
                          <button key={n} type="button" onClick={() => setCmates((m) => m.filter((x) => x !== n))} className="rounded-full bg-[#EEF4FF] px-2.5 py-1 text-[12px] font-extrabold text-[#2563EB]">
                            {n} ✕
                          </button>
                        ))}
                      </div>
                    )}
                    <div className="mt-2 min-h-0 flex-1 overflow-y-auto">
                      {friends.length === 0 && <p className="py-6 text-center text-[13px] text-[#8A8FB0]">Add friends first to make them MigMates.</p>}
                      {friends
                        .filter((f) => !cmatesQ.trim() || f.toLowerCase().includes(cmatesQ.trim().toLowerCase()))
                        .slice(0, 200)
                        .map((f) => {
                          const on = cmates.some((x) => x.toLowerCase() === f.toLowerCase());
                          return (
                            <button
                              key={f}
                              type="button"
                              disabled={!on && cmates.length >= 20}
                              onClick={() => setCmates((m) => (on ? m.filter((x) => x.toLowerCase() !== f.toLowerCase()) : [...m, f]))}
                              className="flex w-full items-center gap-3 border-b border-[#F0F1F7] px-1 py-2 text-left disabled:opacity-40"
                            >
                              <Avatar name={f} color={colorOf(f)} size={34} />
                              <span className="min-w-0 flex-1 truncate text-[14px] font-extrabold text-[#1E1B4B]">{f}</span>
                              <span className={`flex h-[22px] w-[22px] items-center justify-center rounded-[7px] text-[13px] font-black ${on ? "bg-[#2563EB] text-white" : "border-2 border-[#C9D3E3]"}`}>{on ? "✓" : ""}</span>
                            </button>
                          );
                        })}
                    </div>
                  </div>
                </div>
              )}
              {cplaceOpen && (
                <div className="fixed inset-0 z-[60] flex items-end justify-center bg-[#0B1F3A]/40 sm:items-center sm:p-4" onClick={() => setCplaceOpen(false)}>
                  <div onClick={(e) => e.stopPropagation()} className="flex max-h-[80dvh] w-full max-w-md flex-col rounded-t-[26px] bg-[#FFFFFF] p-4 shadow-2xl sm:rounded-[26px]">
                    <div className="mb-2.5 flex items-center justify-between">
                      <span className="text-[17px] font-black text-[#1E1B4B]">📍 Where are you?</span>
                      <button type="button" onClick={() => setCplaceOpen(false)} aria-label="Close" className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F1F2F8] text-[13px] font-black text-[#6B6F9A]">✕</button>
                    </div>
                    <input
                      value={cplaceQ}
                      onChange={(e) => setCplaceQ(e.target.value.slice(0, 60))}
                      placeholder="🔍 Search a place, city or area…"
                      className="h-11 rounded-2xl bg-[#F4F6FD] px-3.5 text-[14px] text-[#1E1B4B] outline-none placeholder:text-[#9AA3BD]"
                    />
                    <button
                      type="button"
                      disabled={!!cplaceBusy}
                      onClick={async () => {
                        setCplaceBusy("Finding you…");
                        try {
                          setCplace(await placeHere());
                          setCplaceOpen(false);
                          setCplaceQ("");
                        } catch (err) {
                          setCplaceBusy(
                            (err as { code?: number })?.code === 1
                              ? "Location is blocked for this site — tap 🔒 next to the address and allow Location, or pick a place below."
                              : "Couldn't find your location — turn on your phone's Location and try again, or pick a place below."
                          );
                          return;
                        }
                        setCplaceBusy("");
                      }}
                      className="mt-2.5 flex items-center gap-2.5 rounded-2xl bg-gradient-to-r from-[#EEF4FF] to-[#F3E8FF] px-3.5 py-3 text-left text-[14px] font-extrabold text-[#4F46E5]"
                    >
                      <span className="text-[20px]">🎯</span>
                      <span className="min-w-0 flex-1">{cplaceBusy || "Use my current location"}</span>
                      <span className="text-[11px] font-bold text-[#8A8FB0]">GPS</span>
                    </button>
                    <div className="mt-2 min-h-0 flex-1 overflow-y-auto">
                      {cplaceQ.trim() && !searchPlaces(cplaceQ).some((x) => x.name.toLowerCase() === cplaceQ.trim().toLowerCase()) && (
                        <button
                          type="button"
                          onClick={() => (setCplace({ name: cplaceQ.trim(), sub: "", icon: "📍" }), setCplaceOpen(false), setCplaceQ(""))}
                          className="flex w-full items-center gap-3 border-b border-[#F0F1F7] px-1 py-2.5 text-left"
                        >
                          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFF1F2] text-[17px]">➕</span>
                          <span className="text-[14px] font-extrabold text-[#1E1B4B]">Use “{cplaceQ.trim()}”</span>
                        </button>
                      )}
                      {searchPlaces(cplaceQ).map((x) => (
                        <button
                          key={x.name + x.sub}
                          type="button"
                          onClick={() => (setCplace(x), setCplaceOpen(false), setCplaceQ(""))}
                          className="flex w-full items-center gap-3 border-b border-[#F0F1F7] px-1 py-2.5 text-left hover:bg-[#FAFAFE]"
                        >
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FFF1F2] text-[17px]">{x.icon}</span>
                          <span className="min-w-0">
                            <span className="block truncate text-[14px] font-extrabold text-[#1E1B4B]">{x.name}</span>
                            <span className="block truncate text-[12px] font-semibold text-[#8A8FB0]">{x.sub}</span>
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
              {cprivOpen && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[#0B1F3A]/40 p-4" onClick={() => setCprivOpen(false)}>
                  <div onClick={(e) => e.stopPropagation()} className="w-full max-w-[290px] rounded-3xl border border-[#E5EAF5] bg-[#FFFFFF] p-3 shadow-2xl">
                    <div className="mb-1.5 px-1 text-[11px] font-extrabold uppercase tracking-wider text-[#8B5CFF]">Who can see this?</div>
                    {BLOG_PRIVACY.map(([k, icon, label]) => (
                      <button
                        key={k || "all"}
                        type="button"
                        onClick={() => {
                          setCpriv(k);
                          setCprivOpen(false);
                        }}
                        className={`mb-1 flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition ${cpriv === k ? "bg-gradient-to-r from-[#EEF0FF] to-[#F5EDFF] ring-2 ring-[#6366F1]" : "hover:bg-[#F4F6FD]"}`}
                      >
                        <span className="text-[22px]">{icon}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[14px] font-black text-[#1E1B4B]">{label}</span>
                          <span className="block text-[11.5px] font-semibold text-[#8A8FB0]">{k === "" ? "Anyone on miGlife" : k === "friends" ? "Only your friends" : k === "close" ? "Only the friends on your list" : "Only you"}</span>
                        </span>
                        {cpriv === k && <span className="font-black text-[#6366F1]">✓</span>}
                      </button>
                    ))}
                    <button type="button" onClick={() => (setCprivOpen(false), setCloseOpen(true))} className="mt-1 w-full rounded-2xl bg-[#ECFDF5] px-3 py-2 text-left text-[12.5px] font-extrabold text-[#059669]">
                      💚 Edit Close Friends list ›
                    </button>
                  </div>
                </div>
              )}
              {ccatOpen && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[#0B1F3A]/40 p-4" onClick={() => setCcatOpen(false)}>
                  <div onClick={(e) => e.stopPropagation()} className="w-full max-w-[290px] rounded-3xl border border-[#E5EAF5] bg-[#FFFFFF] p-3 shadow-2xl">
                    <div className="mb-1.5 px-1 text-[11px] font-extrabold uppercase tracking-wider text-[#8B5CFF]">Pick a topic</div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {BLOG_CATEGORIES.map(([k, label]) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() => {
                            setCcat(k);
                            setCcatOpen(false);
                          }}
                          className={`rounded-full px-3 py-1.5 text-left text-[12.5px] font-bold transition hover:scale-[1.03] ${ccat === k ? "bg-gradient-to-r from-[#F59E0B] via-[#EC4899] to-[#8B5CF6] text-white shadow" : "bg-[#F4F6FD] text-[#1E1B4B] hover:bg-[#EEF4FF]"}`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
              <input ref={cfileRef} type="file" accept="image/*" multiple hidden onChange={(e) => (cupload(e.target.files), (e.target.value = ""))} />
              <input ref={cpanoRef} type="file" accept="image/*" hidden onChange={(e) => (cuploadPano(e.target.files?.[0]), (e.target.value = ""))} />
              <input
                ref={cvideoRef}
                type="file"
                accept="video/mp4,video/webm,video/quicktime"
                hidden
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  // ✂️ the video editor first
                  if (f && user) setCvideoEdit(f);
                }}
              />
              {cvideoEdit && (
                <VideoEditor
                  file={cvideoEdit}
                  maxSec={feedVideo.maxSeconds}
                  sendLabel="Done"
                  onCancel={() => setCvideoEdit(null)}
                  onDone={async (f, secs) => {
                    setCvideoEdit(null);
                    if (!user) return;
                    setCerr("");
                    setCvideoBusy(true);
                    try {
                      setCvideo(await uploadBlogVideo(user.uid, f, feedVideo.maxSeconds, secs));
                    } catch (err) {
                      setCerr(err instanceof Error ? err.message : blogError(err));
                    } finally {
                      setCvideoBusy(false);
                    }
                  }}
                />
              )}
              {(mentionSuggest.length > 0 || mentionAll) && (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {mentionAll && (
                    <button
                      type="button"
                      onClick={() => pickMention("all")}
                      title="Tell all your friends (once every 6 hours)"
                      className="flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#FFEDD5] to-[#FED7AA] px-3 py-1.5 text-[13px] font-extrabold text-[#C2410C] shadow-sm ring-1 ring-[#FDBA74] transition hover:scale-[1.03]"
                    >
                      📣 @all <span className="font-semibold text-[#C2410C]/75">· all {friends.length} friends</span>
                    </button>
                  )}
                  {mentionSuggest.map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => pickMention(f)}
                      className="flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#EEF4FF] to-[#F3E8FF] px-3 py-1.5 text-[13px] font-extrabold text-[#2563EB] shadow-sm ring-1 ring-[#DCE6FF] transition hover:scale-[1.03]"
                    >
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-gradient-to-br from-[#38BDF8] to-[#A855F7] text-[10px] text-white">@</span>
                      {f}
                    </button>
                  ))}
                </div>
              )}
              {art ? (
                // 🎨 write right on the colour
                <div className="mt-3 flex min-h-[170px] items-center justify-center rounded-[22px] px-5 py-6 transition-[background] duration-300" style={{ background: bgFill }}>
                  <textarea
                    ref={ctextRef}
                    autoFocus
                    value={ctext}
                    onChange={(e) => setCtext(e.target.value)}
                    spellCheck={false}
                    autoCorrect="off"
                    onFocus={(e) => {
                      const el = e.currentTarget;
                      window.setTimeout(() => el.scrollIntoView({ block: "center", behavior: "smooth" }), 300);
                    }}
                    placeholder={`What's on your mind, ${username}?`}
                    rows={Math.min(8, Math.max(2, ctext.split("\n").length + Math.floor(len / 26)))}
                    className={`w-full resize-none bg-transparent text-center font-extrabold leading-snug outline-none ${artSize} ${ink === "#FFFFFF" ? "placeholder:text-white/70" : "placeholder:text-black/40"}`}
                    style={{ color: ink, textShadow: ink === "#FFFFFF" ? "0 2px 10px rgba(0,0,0,.25)" : "none" }}
                  />
                </div>
              ) : (
                <textarea
                  ref={ctextRef}
                  autoFocus
                  value={ctext}
                  onChange={(e) => setCtext(e.target.value)}
                  spellCheck={false}
                  autoCorrect="off"
                  placeholder="Say something about this…"
                  rows={3}
                  className="mt-3 w-full resize-none bg-transparent py-1 text-[19px] leading-snug text-[#0B1B3F] outline-none placeholder:text-[#9AA6BF]"
                />
              )}
              {art && (
                <div className="no-scrollbar mt-3 flex items-center gap-2.5 overflow-x-auto px-0.5 py-1">
                  <button
                    type="button"
                    onClick={() => setCbg(PLAIN_BG)}
                    aria-label="Plain white"
                    title="Plain white"
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#D5D8E8] bg-[#FFFFFF] text-[11px] font-black text-[#6B6F9A] transition active:scale-90 ${cbg === PLAIN_BG ? "scale-110 ring-2 ring-[#6366F1] ring-offset-2" : ""}`}
                  >
                    Aa
                  </button>
                  {TEXT_ART.map(([g], i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setCbg(i)}
                      aria-label={`Colour ${i + 1}`}
                      className={`h-7 w-7 shrink-0 rounded-full transition active:scale-90 ${cbg === i ? "scale-110 ring-2 ring-[#6366F1] ring-offset-2" : ""}`}
                      style={{ background: g }}
                    />
                  ))}
                </div>
              )}
              {cpano != null && cphotos[0] && (
                // 🌐 the 360° cover: drag it to choose where it starts
                <div className="mt-2.5 overflow-hidden rounded-2xl">
                  <Pano360 src={cphotos[0]} yaw={cpano} className="h-44 w-full" onYaw={(d) => setCpano(d)} />
                  <div className="flex items-center gap-2 bg-[#ECFDF5] px-3 py-1.5 text-[12px] font-bold text-[#047857]">
                    <span className="flex-1">✓ 360° photo · drag it to choose where it starts</span>
                    <button type="button" onClick={() => setCpano(null)} className="text-[#8A8FB0]">Not 360°</button>
                  </div>
                </div>
              )}
              {c3d && cphotos.length > 0 && cpano == null && (
                <div className="mt-2.5 rounded-xl bg-[#EEF4FF] px-3 py-1.5 text-[12px] font-bold text-[#1D4ED8]">🔭 3D on · in the Feed, drag the photo or tilt the phone to look around</div>
              )}
              {cphotos.length > 0 && (
                // 🖼 each photo: ✕ remove, ✏️ edit (crop · zoom · turn), 🔄 change; the first is the cover
                <div className="no-scrollbar mt-2.5 flex gap-2 overflow-x-auto pb-1">
                  {cphotos.map((u, i) => (
                    <div key={u + i} className="relative h-24 w-24 shrink-0 overflow-hidden rounded-2xl shadow-[0_6px_14px_-8px_rgba(30,40,90,.6)]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={u} alt="" className="h-full w-full object-cover" />
                      {i === 0 && cphotos.length > 1 && (
                        <span className="absolute left-1.5 top-1.5 rounded-full bg-black/55 px-1.5 py-px text-[9.5px] font-black text-white">★ COVER</span>
                      )}
                      <button
                        type="button"
                        onClick={() => (i === 0 && setCpano(null), setCphotos((p) => p.filter((_, j) => j !== i)))}
                        aria-label="Remove photo"
                        className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-[11px] font-black text-white"
                      >
                        ✕
                      </button>
                      <div className="absolute inset-x-0 bottom-0 flex justify-center gap-1.5 bg-gradient-to-t from-black/60 to-transparent pb-1.5 pt-4">
                        {cfilesRef.current[u] && (
                          <button type="button" disabled={cbusy} onClick={() => setCeditAt(i)} aria-label="Edit photo" title="Edit" className="flex h-6 w-6 items-center justify-center rounded-full bg-white/90 text-[11px] disabled:opacity-50">
                            ✏️
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={cbusy}
                          onClick={() => {
                            setCswapAt(i);
                            cswapRef.current?.click();
                          }}
                          aria-label="Change photo"
                          title="Change"
                          className="flex h-6 w-6 items-center justify-center rounded-full bg-white/90 text-[11px] disabled:opacity-50"
                        >
                          🔄
                        </button>
                      </div>
                    </div>
                  ))}
                  {cbusy && <div className="feed-shimmer h-24 w-24 shrink-0 rounded-2xl" />}
                </div>
              )}
              <input
                ref={cswapRef}
                type="file"
                accept="image/*"
                hidden
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (f) void creplace(cswapAt, f);
                }}
              />
              {ceditAt >= 0 && cfilesRef.current[cphotos[ceditAt]] && (
                <PhotoCropDialog
                  file={cfilesRef.current[cphotos[ceditAt]]}
                  frameAspect={4 / 5}
                  round={false}
                  outWidth={1080}
                  hint="Drag to move · pinch or scroll to zoom · the frame is how the photo shows"
                  onCancel={() => setCeditAt(-1)}
                  onCropped={(jpeg) => {
                    const at = ceditAt;
                    setCeditAt(-1);
                    void creplace(at, new File([jpeg], "photo.jpg", { type: "image/jpeg" }));
                  }}
                />
              )}
              {(cvideo || cvideoBusy) && (
                <div className="mt-2.5 flex items-center justify-between rounded-xl bg-[#F4F6FD] px-3 py-2 text-[13px] font-bold text-[#1D4ED8]">
                  <span>{cvideoBusy ? "🎬 Uploading video…" : "🎬 Video attached"}</span>
                  {!cvideoBusy && !cedit && (
                    <button type="button" onClick={() => setCvideo("")} aria-label="Remove video" className="text-[#8494B2]">
                      ✕
                    </button>
                  )}
                </div>
              )}
              {/* 📊 the poll: answers (2–4), how long, one or several answers */}
              {cpoll && (
                <div className="mt-2.5 rounded-2xl bg-[#F7F8FF] p-2.5">
                  <div className="mb-1 flex items-center justify-between px-0.5">
                    <span className="text-[11.5px] font-extrabold uppercase tracking-wider text-[#4F46E5]">📊 Poll · your text is the question</span>
                    <button type="button" onClick={() => setCpoll(null)} className="text-[12px] font-bold text-[#8494B2]">
                      ✕ Remove
                    </button>
                  </div>
                  {cpoll.options.map((o, i) => (
                    <div key={i} className="mt-1.5 flex items-center gap-1.5">
                      <input
                        value={o}
                        maxLength={60}
                        onChange={(e) => setCpoll({ ...cpoll, options: cpoll.options.map((x, j) => (j === i ? e.target.value : x)) })}
                        placeholder={`Answer ${i + 1}`}
                        className="min-w-0 flex-1 rounded-xl border-[1.5px] border-[#D9DFF0] bg-white px-3 py-2 text-[14px] text-[#1E1B4B] outline-none focus:border-[#6366F1]"
                      />
                      {cpoll.options.length > 2 && (
                        <button type="button" onClick={() => setCpoll({ ...cpoll, options: cpoll.options.filter((_, j) => j !== i) })} aria-label="Remove answer" className="px-1 text-[#8494B2]">
                          ✕
                        </button>
                      )}
                    </div>
                  ))}
                  {cpoll.options.length < 4 && (
                    <button type="button" onClick={() => setCpoll({ ...cpoll, options: [...cpoll.options, ""] })} className="mt-1.5 w-full rounded-xl border-[1.5px] border-dashed border-[#C7D2FE] py-2 text-[13px] font-bold text-[#6366F1]">
                      ＋ Add answer (max 4)
                    </button>
                  )}
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    {([1, 3, 7] as const).map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setCpoll({ ...cpoll, days: d })}
                        className={`rounded-full px-3 py-1 text-[12px] font-extrabold ${cpoll.days === d ? "bg-[#1D4ED8] text-white" : "bg-white text-[#4F46E5] shadow-sm"}`}
                      >
                        {d} {d === 1 ? "day" : "days"}
                      </button>
                    ))}
                    <label className="ml-auto flex items-center gap-1.5 text-[12px] font-bold text-[#5B6585]">
                      <input type="checkbox" checked={cpoll.multi} onChange={(e) => setCpoll({ ...cpoll, multi: e.target.checked })} className="h-4 w-4" />
                      Several answers
                    </label>
                  </div>
                </div>
              )}
              {cerr && <p className="mt-2 rounded-lg bg-red-50 px-2.5 py-1.5 text-[12.5px] text-red-700">{cerr}</p>}
              {cmoodOpen && (
                <div className="mt-2.5 rounded-2xl bg-[#F7F8FF] p-2.5">
                  <div className="mb-2 flex items-center justify-between px-0.5">
                    <span className="text-[11.5px] font-extrabold uppercase tracking-wider text-[#8B5CFF]">😊 How are you?</span>
                    <button type="button" onClick={() => setCmoodOpen(false)} className="text-[12px] font-bold text-[#8494B2]">
                      Close
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {BLOG_MOODS.map(([k, e, word]) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => {
                          setCmood(cmood === k ? "" : k);
                          setCmoodOpen(false);
                        }}
                        className={`flex items-center gap-1.5 rounded-xl px-2 py-2 text-left text-[12.5px] font-extrabold text-[#1E1B4B] transition active:scale-95 ${cmood === k ? "bg-gradient-to-r from-[#FEF3C7] to-[#FCE7F3] ring-2 ring-[#F59E0B]" : "bg-[#FFFFFF] shadow-sm hover:bg-[#FFFBEB]"}`}
                      >
                        <span className="text-[20px] leading-none">{e}</span>
                        <span className="truncate">{word}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {/* tools on the left, Post on the right */}
              {/* 🎙 the recorded voice clip: listen, or ✕ to throw it away */}
              {cvoice && (
                <div className="mt-2.5 flex items-center gap-2">
                  <div className="min-w-0 flex-1">
                    <VoicePlayer src={cvoice.url} seconds={cvoice.sec} />
                  </div>
                  <button type="button" disabled={cbusy} onClick={() => setCvoice(null)} aria-label="Remove the voice clip" className="p-2 text-[16px] font-black text-[#8494B2]">
                    ✕
                  </button>
                </div>
              )}
              {csongOpen && user && (
                <StorySongPicker
                  uid={user.uid}
                  subtitle="PICK A SONG FOR YOUR MIG"
                  current={csong?.title}
                  onPick={(x) => (setCsong({ url: x.url, title: x.title }), setCsongOpen(false))}
                  onRemove={() => (setCsong(null), setCsongOpen(false))}
                  onClose={() => setCsongOpen(false)}
                />
              )}
              {csched && !cedit && (
                <div className="mt-3 flex items-center gap-2 rounded-2xl bg-gradient-to-r from-[#F5F3FF] to-[#FDF2F8] px-3 py-2 text-[12.5px] font-extrabold text-[#6D28D9]">
                  <span>⏰ Posts {scheduleLabel(csched)}</span>
                  <button type="button" onClick={() => setCschedOpen(true)} className="ml-auto text-[#6366F1]">Change</button>
                  <button type="button" onClick={() => setCsched(null)} aria-label="Post now instead" className="text-[#8A8FB0]">✕</button>
                </div>
              )}
              </div>
              {/* the media tiles */}
              <div className="no-scrollbar flex gap-2 overflow-x-auto border-t border-[#EEF2F8] px-3 pt-2.5">
                <button type="button" disabled={cbusy || cphotos.length >= 10 || !!cpoll} onClick={() => cfileRef.current?.click()} className="flex h-[62px] min-w-[72px] flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl border-[1.5px] border-[#E1E8F4] bg-white text-[12px] font-bold text-[#0B1B3F] shadow-[0_2px_6px_rgba(16,40,90,.06)] transition active:scale-95 disabled:opacity-40">
                  <span className="text-[21px] leading-none">🖼️</span>Photos
                </button>
                <button type="button" disabled={cbusy || cphotos.length >= 10 || !!cpoll || cpano != null} onClick={() => cpanoRef.current?.click()} className="flex h-[62px] min-w-[72px] flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl border-[1.5px] border-[#E1E8F4] bg-white text-[12px] font-bold text-[#0B1B3F] shadow-[0_2px_6px_rgba(16,40,90,.06)] transition active:scale-95 disabled:opacity-40">
                  <span className="text-[21px] leading-none">🌐</span>360°
                </button>
                {/* 🔭 3D Look-around on / off (a 360° photo turns by itself already) */}
                <button type="button" aria-pressed={c3d} disabled={cbusy || cphotos.length === 0 || cpano != null} onClick={() => setC3d((v) => !v)} className={`flex h-[62px] min-w-[72px] flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl text-[12px] font-bold shadow-[0_2px_6px_rgba(16,40,90,.06)] transition active:scale-95 disabled:opacity-40 ${c3d ? "border-2 border-[#2563EB] bg-[#EEF4FF] text-[#1D4ED8]" : "border-[1.5px] border-[#E1E8F4] bg-white text-[#0B1B3F]"}`}>
                  <span className="text-[21px] leading-none">🔭</span>3D
                </button>
                {videoOn && feedVideo.allowed && !cedit && (
                  <button type="button" disabled={cbusy || cvideoBusy || !!cvideo || !!cpoll} onClick={() => cvideoRef.current?.click()} className="flex h-[62px] min-w-[72px] flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl border-[1.5px] border-[#E1E8F4] bg-white text-[12px] font-bold text-[#0B1B3F] shadow-[0_2px_6px_rgba(16,40,90,.06)] transition active:scale-95 disabled:opacity-40">
                    <span className="text-[21px] leading-none">🎬</span>Video
                  </button>
                )}
                {/* 🎙 a voice Mig: tap to record, tap again to stop (a new Mig only) */}
                {!cedit && !cvoice && !cvideo && !cpoll && (
                  <div className="flex h-[62px] min-w-[72px] flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl border-[1.5px] border-[#E1E8F4] bg-white text-[12px] font-bold text-[#0B1B3F] shadow-[0_2px_6px_rgba(16,40,90,.06)] transition active:scale-95 disabled:opacity-40">
                    <MicButton disabled={cbusy} onClip={(blob, sec) => setCvoice({ blob, sec, url: URL.createObjectURL(blob) })} />
                    <span className="-mt-1.5">Voice</span>
                  </div>
                )}
                {!cedit && (
                  <button type="button" onClick={() => setCschedOpen(true)} className="flex h-[62px] min-w-[72px] flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl border-[1.5px] border-[#E1E8F4] bg-white text-[12px] font-bold text-[#0B1B3F] shadow-[0_2px_6px_rgba(16,40,90,.06)] transition active:scale-95 disabled:opacity-40 {csched ? '!border-[#C4B5FD] !bg-[#F5F3FF]' : ''}">
                    <span className="text-[21px] leading-none">⏰</span>Schedule
                  </button>
                )}
              </div>
              {/* the bottom bar: who sees it · topic */}
              <div className="flex items-center gap-2 px-3 pb-[max(10px,env(safe-area-inset-bottom))] pt-2.5">
                <button
                  type="button"
                  disabled={!!cedit}
                  onClick={() => (setCprivOpen(true), setCcatOpen(false), setCmoodOpen(false))}
                  className="whitespace-nowrap rounded-full bg-[#F1F4FA] px-3 py-1.5 text-[12.5px] font-bold text-[#0B1B3F] disabled:opacity-60"
                >
                  {blogPrivacyLabel(cpriv)} ▾
                </button>
                <button type="button" onClick={() => (setCcatOpen(true), setCmoodOpen(false))} className="whitespace-nowrap rounded-full bg-[#F1F4FA] px-3 py-1.5 text-[12.5px] font-bold text-[#0B1B3F]">
                  {BLOG_CATEGORIES.find(([k]) => k === ccat)?.[1] ?? "Topic"} ▾
                </button>
                {storyPrefs && !cedit && (
                  <button type="button" disabled={!storyAllowed} onClick={() => setCstory(!storyOn)} className={`whitespace-nowrap rounded-full px-3 py-1.5 text-[12.5px] font-bold disabled:opacity-50 ${storyOn ? "bg-[#ECFBF6] text-[#0E7A62]" : "bg-[#F1F4FA] text-[#0B1B3F]"}`}>
                    📖 Story: {storyOn ? "On" : "Off"}
                  </button>
                )}
              </div>
            </div>
            </div>,
            document.body
          );
        })()}
        {!author && !placeView && (!user || !composing) && !(user && (tab === "mine" || tab === "saved")) && (
          user ? (
            <button
              type="button"
              onClick={() => setComposing(true)}
              className="group mx-2.5 mb-3 mt-1 flex w-[calc(100%-1.25rem)] items-center gap-3 rounded-[18px] bg-[#FFFFFF] px-4 py-3.5 text-left shadow-[0_2px_8px_rgba(15,40,100,.05)] transition duration-200 active:scale-[.99]"
            >
              {/* 🎨 Feed 2026-11-24: a feather, the placeholder, and › */}
              <span className="text-[24px] leading-none">🪶</span>
              <span className="min-w-0 flex-1 truncate text-[15px] text-[#4B5875]">{`What's on your mind, ${username}?`}</span>
              <span className="text-[20px] leading-none text-[#1F2A44]">›</span>
            </button>
          ) : (
            <Link href="/login" className="mx-2.5 mb-3 mt-1 flex items-center gap-3 rounded-[18px] bg-white px-4 py-3.5 shadow-[0_2px_8px_rgba(15,40,100,.05)]">
              <span className="text-[24px] leading-none">🪶</span>
              <span className="min-w-0 flex-1 truncate text-[15px] text-[#4B5875]">Log in to write a Mig</span>
              <span className="text-[20px] leading-none text-[#1F2A44]">›</span>
            </Link>
          )
        )}

        {/* 🧱 My wall (Mine tab): one tidy card — picture, name, my numbers, New post */}
        {!author && !placeView && tab === "mine" && user && posts && !composing && (() => {
          const since = Date.now() - 7 * 86400000;
          const wk = posts.filter((p) => p.createdMs >= since);
          const likes = posts.reduce((n, p) => n + p.likes, 0);
          const views = posts.reduce((n, p) => n + p.views, 0);
          return (
            <section className="mx-3.5 mb-5 mt-1 overflow-hidden rounded-[28px] bg-[#FFFFFF] shadow-[0_8px_16px_-12px_rgba(60,64,140,.4)]">
              <div className="relative flex items-center gap-3 bg-gradient-to-br from-[#38BDF8] via-[#6366F1] to-[#A855F7] px-4 py-4 text-white">
                <span aria-hidden className="pointer-events-none absolute -right-10 -top-12 h-36 w-36 rounded-full bg-white/15" />
                <span className="shrink-0 rounded-full bg-white/90 p-[3px]">
                  <Avatar name={username} color={meColor} size={58} />
                </span>
                <div className="relative min-w-0 flex-1">
                  <div className="truncate text-[19px] font-black leading-tight drop-shadow">
                    {username}
                    {/* ✔ the gold seal on my wall card too */}
                    {verifiedAuthors.has(username) && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src="/icons/miglife-verified.svg?v=4" alt="Verified" title="Verified" className="ml-1.5 inline-block h-[20px] w-[20px] align-[-3px]" style={{ filter: "drop-shadow(0 1px 2px rgba(37,99,235,.45))" }} />
                    )}
                    {vipAuthors.has(username) && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src="/icons/miglife-vip.svg?v=1" alt="VIP" title="VIP · this month's Top 3" className="ml-1 inline-block h-[20px] w-[20px] align-[-3px]" style={{ filter: "drop-shadow(0 1px 2px rgba(110,50,200,.45))" }} />
                    )}
                  </div>
                  <div className="mt-1 inline-flex max-w-full truncate whitespace-nowrap rounded-full bg-white/20 px-2.5 py-0.5 text-[11.5px] font-bold backdrop-blur-sm">
                    📅 This week: {wk.length} {wk.length === 1 ? "Mig" : "Migs"}
                  </div>
                </div>
                <Link href={`/profile/${encodeURIComponent(username)}`} className="relative shrink-0 rounded-full bg-white/20 px-3 py-1.5 text-[12px] font-extrabold backdrop-blur-sm transition active:scale-95">
                  ✏️ Profile
                </Link>
              </div>
              <div className="grid grid-cols-5 divide-x divide-[#ECEDF5] py-3 text-center">
                {([
                  [blogShort(posts.length), "Migs"],
                  [myFollowers === null ? "…" : blogShort(myFollowers), "Followers"],
                  [blogShort(followed.length), "Following"],
                  [blogShort(likes), "Likes"],
                  [blogShort(views), "Views"],
                ] as const).map(([n, label]) => (
                  <div key={label} className="min-w-0 px-0.5">
                    <div className="text-[17px] font-black text-[#1E1B4B]">{n}</div>
                    <div className="truncate text-[10.5px] font-semibold text-[#8A8FB0]">{label}</div>
                  </div>
                ))}
              </div>
              <div className="px-4 pb-4">
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setComposing(true)}
                    className="flex h-11 flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#38BDF8] via-[#6366F1] to-[#A855F7] text-[14px] font-extrabold text-white shadow-[0_10px_20px_-10px_rgba(99,102,241,.8)] transition active:scale-[.98]"
                  >
                    ✍️ New Mig
                  </button>
                  {/* 🔖 the Migs I saved */}
                  <button
                    type="button"
                    onClick={() => (setTab("saved"), window.scrollTo({ top: 0 }))}
                    className="flex h-11 items-center justify-center gap-1.5 rounded-2xl bg-[#FFF4D6] px-4 text-[14px] font-extrabold text-[#92400E] transition active:scale-[.98]"
                  >
                    🔖 Saved <span className="rounded-full bg-white/80 px-1.5 text-[12px]">{savedIds.size}</span>
                  </button>
                </div>
              </div>
            </section>
          );
        })()}
        {error && <p className="mx-3.5 mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

        {fresh > 0 && (
          <button
            type="button"
            onClick={() => {
              setFresh(0);
              setFreshBy([]);
              setReload((n) => n + 1);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            // ↑ new Migs: floats at the top while you read (the page never jumps by itself)
            className="feed-pop sticky top-[76px] z-20 mx-auto mt-2 flex w-max items-center justify-center gap-2 rounded-full bg-gradient-to-b from-[#2C9BEA] to-[#1A78C8] px-4 py-2 text-[13px] font-extrabold text-white shadow-[0_3px_0_#13589A,0_6px_14px_rgba(0,0,0,.2)] transition active:translate-y-[2px] active:shadow-[0_1px_0_#13589A]"
          >
            {freshBy.length > 0 && (
              <span className="flex pl-1.5">
                {freshBy.map((n) => (
                  <span key={n} className="-ml-1.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-white text-[9px] font-black" style={{ background: colorOf(n) }}>
                    {n.slice(0, 1).toUpperCase()}
                  </span>
                ))}
              </span>
            )}
            ↑ {fresh >= 20 ? "20+" : fresh} new Mig{fresh === 1 ? "" : "s"}
          </button>
        )}

        {!author && tagView ? (
          // #️⃣ one hashtag's Migs
          <div className="px-3.5">
            <div className="mb-3 flex items-center gap-2.5">
              <button type="button" onClick={() => setTagView("")} aria-label="Back" className="grid h-[38px] w-[38px] place-items-center rounded-full bg-white text-[17px] font-black text-[#1E1B4B] shadow">
                ←
              </button>
              <div>
                <p className="text-[21px] font-black text-[#6D28D9]">#{tagView}</p>
                {tagRows && <p className="text-[12px] font-bold text-[#6B6F9A]">{tagRows.length} {tagRows.length === 1 ? "Mig" : "Migs"}</p>}
              </div>
            </div>
            {tagRows === null ? (
              <p className="p-4 text-[13px] text-[#6B6F9A]">Loading…</p>
            ) : tagRows.length === 0 ? (
              <p className="p-4 text-[14px] text-[#6B6F9A]">No Migs with #{tagView} yet.</p>
            ) : (
              tagRows.map((h) => <DiscoverHit key={h.id} h={h} onOpen={() => openSheet(h.id)} />)
            )}
          </div>
        ) : !author && tab === "explore" ? (
          // 🧭 Explore: popular photo / video Migs from people I don't follow yet
          <div className="px-3.5">
            <p className="pl-1 text-[18px] font-black text-[#1E1B4B]">🧭 Explore</p>
            <p className="mb-2.5 pl-1 text-[12.5px] text-[#6B6F9A]">Popular photos and videos from people you don&apos;t follow yet</p>
            {exploreRows === null ? (
              <p className="p-4 text-[13px] text-[#6B6F9A]">Loading…</p>
            ) : exploreRows.length === 0 ? (
              <p className="p-4 text-[13px] text-[#6B6F9A]">Nothing to explore yet — come back soon.</p>
            ) : (
              <div className="grid grid-cols-3 gap-1">
                {exploreRows.map((h) => (
                  <button key={h.id} type="button" onClick={() => openSheet(h.id)} className="relative aspect-square overflow-hidden rounded-[10px] bg-[#E6EAF4]">
                    {h.image && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={h.image} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
                    )}
                    {h.video && <span className="absolute right-1.5 top-1 text-[15px] font-black text-white drop-shadow">▶</span>}
                    {h.likes > 0 && <span className="absolute bottom-1.5 left-1.5 rounded-lg bg-black/45 px-1.5 text-[10.5px] font-bold text-white">❤️ {blogShort(h.likes)}</span>}
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : posts === null ? (
          <div className="space-y-3 px-3.5">
            {[0, 1].map((i) => (
              <div key={i} className="feed-shimmer h-[300px] rounded-[22px]" />
            ))}
          </div>
        ) : posts.length === 0 ? (
          <div className="mt-10 text-center text-[#6B6F9A]">
            <div className="text-4xl">📰</div>
            <p className="mt-2 font-semibold">
              {tab === "mine" && !author
                ? user
                  ? "You haven't written a Mig yet."
                  : "Log in to see your Migs."
                : tab === "friends" && !author
                  ? user
                    ? "Your friends haven't written anything yet."
                    : "Log in to see your friends' Migs."
                  : tab === "following" && !author
                    ? user
                      ? "Follow members to see their Migs here."
                      : "Log in to see the people you follow."
                    : tab === "saved" && !author
                      ? "No saved Migs yet."
                      : "No Migs here yet."}
            </p>
            {tab === "saved" && !author && <p className="mt-1 text-sm">Tap 🔖 on any Mig to keep it here.</p>}
            {user && !author && tab !== "mine" && tab !== "saved" && <p className="mt-1 text-sm">Be the first — tap “What's on your mind?”.</p>}
          </div>
        ) : (
          <div className="space-y-6 px-3.5">
            {user && !author && !placeView && (tab === "new" || tab === "foryou") && <MemoriesCard onOpen={openSheet} onShare={shareMemory} />}
            {rankFeed((shown || []).filter((p) => !hiddenIds.includes(p.id) && !blockSets.hidden.has(p.author.toLowerCase()) && !blockSets.hidden.has(String(p.sharedAuthor || "").toLowerCase())).filter((p) => (media !== "photos" || !!(p.cover || p.firstImage)) && (cat === "all" || p.category === cat)), !author && !placeView && (tab === "popular" || tab === "foryou"), friendSet, likedAuthors, tab === "foryou").map((p, i, arr) => (
              <Fragment key={p.id}>
              {seenTab && seenMs > 0 && p.createdMs <= seenMs && i > 0 && arr[i - 1].createdMs > seenMs && (
                <div className="flex items-center gap-2 text-[12.5px] font-extrabold text-[#14B88F]">
                  <span className="h-[2px] flex-1 rounded bg-[#BFEBDD]" />✓ You&apos;re all caught up<span className="h-[2px] flex-1 rounded bg-[#BFEBDD]" />
                </div>
              )}
              <FeedCard key={p.id} onOpenPost={openSheet} onSysOptOut={user && p.system ? sysOptOut : undefined} onGift={user && p.authorUid !== user.uid && p.privacy !== "me" && !p.system ? () => setGiftFor(p) : undefined} onGifts={() => setGiversOf(p)} p={p} onPhoto={(i) => setPhotoView({ p, i })} onPhotoMenu={(photo) => setPhotoMenu({ p, photo })} onReels={() => setReelsStart(p.id)} following={followed.includes(p.author)} canFollow={!!user && p.author !== username} onFollow={() => toggleFollow(p.author)} why={whyFor(p)} verified={verifiedAuthors.has(p.author)} vip={vipAuthors.has(p.author)} roleBadge={authorBadge[p.author] || ""} rolePill={authorRole[p.author] || ""} roleImg={badgeImages[authorBadge[p.author] || ""] || ""} color={colorOf(p.author)} liked={liked.has(p.id)} reaction={reactOf[p.id] || (liked.has(p.id) ? "👍" : "")} onReact={(e) => react(p, e)} onLike={() => like(p)} onShare={() => setSharing(p)} onReactors={() => setReactorsOf(p)} saved={savedIds.has(p.id)} onSave={() => toggleSave(p)} onPlace={() => (setPlaceView(p.place), window.scrollTo({ top: 0 }))} onOpen={() => openSheet(p.id)} onEdit={user && p.authorUid === user.uid ? () => startEdit(p) : undefined} onDelete={user && p.authorUid === user.uid ? () => deleteMig(p) : undefined} onPrivacy={user && p.authorUid === user.uid ? (k) => setMigPrivacy(p, k) : undefined} onInsights={user && p.authorUid === user.uid ? () => setInsightsOf(p.id) : undefined} canReport={!!user && p.authorUid !== user.uid} signedIn={!!user} me={username} onRemoveMate={user && (p.mates || []).some((n) => n.toLowerCase() === username.toLowerCase()) ? () => removeMeAsMate(p) : undefined} />
              </Fragment>
            ))}
            {media === "photos" && !posts.some((p) => p.cover || p.firstImage) && (
              <p className="py-6 text-center text-sm text-[#6B6F9A]">No photo Migs in this tab yet.</p>
            )}
            {hasMore && (
              <div ref={moreRef} className="flex justify-center py-3">
                <button type="button" onClick={() => void loadMore()} className="rounded-full bg-[#FFFFFF] px-4 py-2 text-[13px] font-bold text-[#6B6F9A] shadow-[0_4px_12px_-8px_rgba(60,64,140,.5)]">
                  {loadingMore ? "Loading more…" : "⬇ More Migs"}
                </button>
              </div>
            )}
          </div>
        )}

      </section>

      {reactorsOf && <ReactorsSheet postId={reactorsOf.id} onClose={() => setReactorsOf(null)} />}
      {photoView && (
        <PhotoViewer
          post={photoView.p}
          photos={photosOf(photoView.p)}
          start={photoView.i}
          reaction={reactOf[photoView.p.id] || (liked.has(photoView.p.id) ? "👍" : "")}
          saved={savedIds.has(photoView.p.id)}
          onLike={() => like(photoView.p)}
          onComments={() => (openSheet(photoView.p.id), setPhotoView(null))}
          onShare={() => setSharing(photoView.p)}
          onSave={() => toggleSave(photoView.p)}
          onMenu={(photo) => setPhotoMenu({ p: photoView.p, photo })}
          onClose={() => setPhotoView(null)}
        />
      )}
      {photoMenu && (
        <PhotoMenu
          post={photoMenu.p}
          photo={photoMenu.photo}
          saved={savedIds.has(photoMenu.p.id)}
          why={whyOf(photoMenu.p)}
          hidden={hiddenIds.includes(photoMenu.p.id)}
          onSave={() => toggleSave(photoMenu.p)}
          onShare={() => setSharing(photoMenu.p)}
          onHide={() => (toggleHidden(photoMenu.p), setPhotoView(null))}
          onClose={() => setPhotoMenu(null)}
          toast={setToast}
        />
      )}
      {reelsStart !== null && (
        <Reels
          startId={reelsStart}
          hidden={blockSets.hidden}
          myUid={user?.uid}
          myName={username}
          followed={followed}
          onFollow={(name) => (user ? toggleFollow(name) : router.push("/login"))}
          colorOf={colorOf}
          onClose={() => setReelsStart(null)}
          onComments={(id) => (setReelsStart(null), openSheet(id))}
          onProfile={(name) => (setReelsStart(null), router.push(`/profile/${encodeURIComponent(name)}`))}
        />
      )}
      {sheetId && (
        <MigSheet onClose={closeSheet}>
          <MigView
            key={sheetId}
            id={sheetId}
            sheet
            onClose={closeSheet}
            onGone={() => setReload((n) => n + 1)}
            onEdit={(p) => {
              closeSheet();
              window.setTimeout(() => startEdit(p), 50);
            }}
            onPlace={(pl) => {
              closeSheet();
              setPlaceView(pl);
              window.scrollTo({ top: 0 });
            }}
          />
        </MigSheet>
      )}

      {searching && (
        <FeedSearch
          onClose={() => setSearching(false)}
          onOpen={(id) => {
            setSearching(false);
            openSheet(id);
          }}
        />
      )}

      {insightsOf && <InsightsSheet postId={insightsOf} onClose={() => setInsightsOf("")} />}
      {cschedOpen && <SchedulePicker value={csched} onPick={setCsched} onClose={() => setCschedOpen(false)} onList={() => (setCschedOpen(false), setSchedListOpen(true))} />}
      {schedListOpen && <ScheduledSheet onClose={() => setSchedListOpen(false)} />}
      {closeOpen && <CloseFriendsSheet friends={friends} onClose={() => setCloseOpen(false)} avatar={(f) => <Avatar name={f} color={colorOf(f)} size={34} />} />}
      {giftFor && user && (
        <PostGiftSheet
          post={giftFor}
          uid={user.uid}
          onClose={() => setGiftFor(null)}
          onSent={(icon, coins) => {
            // at once (the live listener settles it)
            const id = giftFor.id;
            setPosts((cur) => cur && cur.map((x) => (x.id === id ? { ...x, gifts: x.gifts + 1, giftCoins: x.giftCoins + coins, giftLast: icon, giftBy: [username, ...(x.giftBy || []).filter((n) => n !== username)].slice(0, 3) } : x)));
            setToast(`${icon} Gift sent to ${giftFor.author}`);
          }}
        />
      )}
      {giversOf && <PostGiversSheet post={giversOf} onClose={() => setGiversOf(null)} onProfile={(n) => router.push(`/profile/${encodeURIComponent(n)}`)} />}
      {sharing && (
        <ShareSheet
          post={sharing}
          uid={user?.uid}
          onClose={() => setSharing(null)}
          onLink={() => share(sharing)}
          onDone={(msg) => {
            setSharing(null);
            setToast(msg);
            setReload((n) => n + 1);
          }}
        />
      )}

      {undoable && (
        <div className="fixed bottom-24 left-1/2 z-40 flex -translate-x-1/2 items-center gap-3 rounded-full bg-[#1E1B4B]/95 py-2 pl-4 pr-2 text-[13px] font-semibold text-white shadow-lg">
          <span>Migging in 5 sec…</span>
          <button type="button" onClick={() => undoRef.current?.restore()} className="rounded-full bg-white px-3 py-1 font-extrabold text-[#1D4ED8]">
            Undo
          </button>
        </div>
      )}
      {toast && (
        <div className="fixed bottom-24 left-1/2 z-[99] -translate-x-1/2 rounded-full bg-[#1E1B4B]/90 px-4 py-2 text-[13px] font-semibold text-white">{toast}</div>
      )}
    </div>
  );
}

// ↗ Share to my wall: a short note (optional) and the post it shares. The post
// appears on my wall and in the feed, with the original inside it.
function ShareSheet({ post, uid, onClose, onDone, onLink }: { post: BlogPost; uid?: string; onClose: () => void; onDone: (msg: string) => void; onLink: () => void }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const origin = post.sharedId ? { id: post.sharedId, author: post.sharedAuthor, title: post.sharedTitle } : { id: post.id, author: post.author, title: post.title };
  // 📸 only 🌍 Everyone Migs can go to a story (everyone who sees the story can open it)
  const canStory = !post.privacy;
  const [toStory, setToStory] = useState(false);
  const sendToStory = async (caption: string, audience: string, song?: { url: string; title: string; startSec: number } | null, overlays?: unknown[]) => {
    setToStory(false);
    setBusy(true);
    setErr("");
    try {
      await blogCall("story", { sharePostId: origin.id, caption, song: song || null, privacy: audience, overlays: overlays || [] });
      window.dispatchEvent(new Event(STORIES_CHANGED));
      onDone("Added to your story ✓");
    } catch (e) {
      setErr(blogError(e));
    } finally {
      setBusy(false);
    }
  };
  if (toStory)
    return (
      <StoryDialog
        uid={uid}
        title="📸 Add to your story"
        caption=""
        audience="everyone"
        confirmText="Share story"
        maxLen={140}
        placeholder="Say something about this Mig… (optional)"
        hasMedia
        onClose={() => setToStory(false)}
        onConfirm={(caption, audience, song, _p, overlays) => sendToStory(caption, audience, song, overlays)}
      />
    );
  const send = async () => {
    setBusy(true);
    setErr("");
    try {
      await blogCall("create", {
        title: `↗ ${origin.title}`.slice(0, 60),
        body: text.trim() || "↗ Shared a Mig",
        category: post.category,
        cover: "",
        sharedId: origin.id,
      });
      onDone("Shared to your wall ✓");
    } catch (e) {
      setErr(blogError(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="fixed inset-0 z-[97] flex items-end justify-center bg-black/40 p-3" onClick={onClose}>
      <div className="w-full max-w-md rounded-[24px] bg-white p-4 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h3 className="text-[16px] font-black text-[#1E1B4B]">Share to your wall</h3>
          <button type="button" onClick={onClose} className="text-[#8494B2]" aria-label="Close">✕</button>
        </div>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={500}
          placeholder="Say something about this… (optional)"
          className="mt-3 h-20 w-full resize-none rounded-2xl border border-[#DDE8F7] bg-[#F7F9FF] p-3 text-[14px] outline-none focus:border-[#6366F1]"
        />
        <div className="mt-3 rounded-2xl border border-[#DDE8F7] bg-[#F7F9FF] p-3">
          <div className="text-[12px] font-bold text-[#6366F1]">↗ {origin.author}</div>
          <div className="mt-0.5 line-clamp-2 text-[13.5px] font-bold text-[#1E1B4B]">{origin.title}</div>
        </div>
        {err && <p className="mt-2 text-[12.5px] text-[#B91C1C]">{err}</p>}
        {canStory && (
          <button
            type="button"
            onClick={() => setToStory(true)}
            disabled={busy}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-full border-[1.5px] border-[#14B88F]/60 bg-[#F3FFFA] py-2.5 text-[14px] font-extrabold text-[#0E7A62] disabled:opacity-60"
          >
            📸 Add to my story
          </button>
        )}
        <div className="mt-3 flex gap-2">
          <button type="button" onClick={onLink} className="rounded-full border border-[#DDE8F7] px-4 py-2.5 text-[13px] font-bold text-[#4F46E5]">
            🔗 Copy link
          </button>
          <button
            type="button"
            onClick={send}
            disabled={busy}
            className="flex-1 rounded-full bg-gradient-to-r from-[#38BDF8] to-[#A855F7] py-2.5 text-[14px] font-extrabold text-white disabled:opacity-60"
          >
            {busy ? "Sharing…" : "Share to my wall"}
          </button>
        </div>
      </div>
    </div>
  );
}

function Avatar({ name, color, size, ring = false }: { name: string; color: string; size: number; ring?: boolean }) {
  // 📷 the person's profile photo when they have one, else their first letter
  const photo = cachedPhotoOf(name);
  const face = photo ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={photo}
      alt=""
      className="shrink-0 rounded-full bg-white object-cover"
      style={{ width: size, height: size, border: ring ? "2.5px solid #EEF0FF" : undefined }}
    />
  ) : (
    <span
      className="flex shrink-0 items-center justify-center rounded-full font-black text-white"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.42,
        background: `linear-gradient(135deg, ${color}B3, ${color})`,
        border: ring ? "2.5px solid #EEF0FF" : undefined,
      }}
    >
      {name.slice(0, 1).toUpperCase() || "?"}
    </span>
  );
  if (!ring) return face;
  return <span className="flex shrink-0 rounded-full bg-[conic-gradient(#38BDF8,#6366F1,#A855F7,#EC4899,#38BDF8)] p-[2.5px]">{face}</span>;
}

/** One post as a soft white card: photo-ring, name · time · 👁, category chip,
 *  title, text, the photo, then ❤️ · 💬 · ↗ Share buttons (❤️ likes right here). */
// 🎨 D4-B + D4-D: every post is one big rounded card.
//  · a photo / video post fills the card; a text-only post becomes "Text Art"
//    (big words on a colour background picked from the post id)
//  · a glass bar on top: picture, name ✔, role · time, Follow
//  · the words and glass buttons (❤️ · 💬 · ↗ · 🔖) float on the bottom
const TEXT_ART: [string, string][] = [
  ["linear-gradient(135deg,#312E81,#7C3AED 55%,#DB2777)", "#FFFFFF"],
  ["linear-gradient(135deg,#0F172A,#1D4ED8 45%,#22D3EE)", "#FFFFFF"],
  ["linear-gradient(135deg,#FDE68A,#FDBA74)", "#7C2D12"],
  ["linear-gradient(135deg,#064E3B,#059669 50%,#A7F3D0)", "#FFFFFF"],
  ["linear-gradient(135deg,#BE185D,#F472B6 55%,#FBCFE8)", "#FFFFFF"],
  ["linear-gradient(135deg,#1E1B4B,#4338CA 50%,#A5B4FC)", "#FFFFFF"],
  ["linear-gradient(135deg,#FECACA,#FCA5A5 40%,#F472B6)", "#4C0519"],
  ["linear-gradient(135deg,#0C4A6E,#0EA5E9 55%,#BAE6FD)", "#FFFFFF"],
];
// ⬜ 8 = plain white (no colour): dark words on a clean white card
const PLAIN_BG = 8;
function textArtOf(id: string, bg = -1): [string, string] {
  if (bg === PLAIN_BG) return ["#FFFFFF", "#1E1B4B"];
  if (bg >= 0 && bg < TEXT_ART.length) return TEXT_ART[bg];
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return TEXT_ART[h % TEXT_ART.length];
}

// 🤝 "anima" / "anima and vip" / "anima, vip and 3 others"
function withLine(names: string[]): string {
  if (names.length <= 2) return names.join(" and ");
  return `${names.slice(0, 2).join(", ")} and ${names.length - 2} other${names.length - 2 > 1 ? "s" : ""}`;
}
// 👥 "anima, vip and 46 others" / "You and 3 others" / "48 people"
function reactLine(p: BlogPost, me: string): string {
  const names = (p.reactNames || []).slice(0, Math.min(2, p.likes)).map((n) => (me && n === me ? "You" : n));
  const rest = Math.max(0, p.likes - names.length);
  if (!names.length) return `${blogShort(p.likes)} ${p.likes === 1 ? "person" : "people"}`;
  const who = names.join(", ");
  return rest ? `${who} and ${blogShort(rest)} other${rest > 1 ? "s" : ""}` : names.length === 2 ? names.join(" and ") : who;
}

// ⏱ "🎬 0:45" on a Feed video: its length, read from the file's first bytes (kept for the visit)
const videoLens = new Map<string, number>();
function VideoLenBadge({ src }: { src: string }) {
  const [len, setLen] = useState(() => videoLens.get(src) || 0);
  useEffect(() => {
    if (len) return;
    const v = document.createElement("video");
    v.preload = "metadata";
    v.muted = true;
    v.onloadedmetadata = () => {
      const d = Number.isFinite(v.duration) ? v.duration : 0;
      if (d > 0) (videoLens.set(src, d), setLen(d));
      v.removeAttribute("src");
      v.load();
    };
    v.src = src;
    return () => {
      v.onloadedmetadata = null;
    };
  }, [src, len]);
  if (!len) return null;
  const s = Math.round(len);
  return (
    <span className="pointer-events-none absolute bottom-2.5 right-2.5 rounded-lg bg-black/65 px-2 py-0.5 text-[11.5px] font-extrabold tabular-nums text-white">
      🎬 {Math.floor(s / 60)}:{String(s % 60).padStart(2, "0")}
    </span>
  );
}

function FeedCard({ onGift, onGifts, p, onPhoto, onPhotoMenu, onReels, color, liked, verified, vip = false, why = "", roleBadge, rolePill = "", roleImg, reaction, onReact, onLike, onShare, onReactors, saved, onSave, following = false, canFollow = false, onFollow = () => {}, onPlace = () => {}, onOpen, onEdit, onDelete, onPrivacy, canReport = false, signedIn = false, me = "", onRemoveMate, onInsights, onOpenPost, onSysOptOut }: { onOpenPost?: (id: string) => void; onSysOptOut?: () => void; onInsights?: () => void; onGift?: () => void; onGifts?: () => void; onPhoto?: (i: number) => void; onPhotoMenu?: (photo: string) => void; onReels?: () => void; onRemoveMate?: () => void; me?: string; p: BlogPost; color: string; liked: boolean; verified: boolean; vip?: boolean; why?: string; roleBadge: string; rolePill?: string; roleImg: string; reaction: string; onReactors: () => void; onReact: (emoji: string) => void; onLike: () => void; onShare: () => void; saved: boolean; onSave: () => void; following?: boolean; canFollow?: boolean; onFollow?: () => void; onPlace?: () => void; onOpen?: () => void; onEdit?: () => void; onDelete?: () => void; onPrivacy?: (k: "" | "friends" | "close" | "me") => void; canReport?: boolean; signedIn?: boolean }) {
  // ⋯ my own Mig: Edit / Delete right on the card
  const [menu, setMenu] = useState(false);
  // ⋯ menu position on the screen: drawn over the page (a portal), so the card's
  // rounded clip can't cut off its lower items (Save · Translate · Delete)
  const [menuAt, setMenuAt] = useState<{ right: number; top?: number; bottom?: number }>({ right: 12, top: 0 });
  const menuBoxRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!menu) return;
    const close = (e: Event) => {
      // scrolling inside the menu itself keeps it open
      if (e.target instanceof Node && menuBoxRef.current?.contains(e.target)) return;
      setMenu(false);
    };
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [menu]);
  const [pick, setPick] = useState(false);
  // ✨ the picked reaction flies up once
  const [fly, setFly] = useState<{ e: string; k: number } | null>(null);
  const holdRef = useRef<number | null>(null);
  const router = useRouter();
  // ❤️ each new like: the heart pops; a double tap on the card shows a big heart
  const [burst, setBurst] = useState(0);
  const [bigHeart, setBigHeart] = useState(0);
  const lastTap = useRef(0);
  const likeTap = () => {
    if (!liked) setBurst((n) => n + 1);
    onLike();
  };
  const pic = p.cover || p.firstImage;
  const media = !!(p.video || pic);
  // 🎵 the post's song: ▶ on the picture plays it (not by itself); opening the post plays it too
  const cardRef = useRef<HTMLElement | null>(null);
  const songUrl = p.song && !p.audio && !p.video ? p.song.url : undefined;
  const song = usePostSongTap(`feed_${p.id}`, songUrl, cardRef);
  // 📸 all the photos of this Mig (a carousel when there are 2 or more) and the one showing
  const photos = useMemo(() => (p.video ? [] : photosOf(p)), [p]);
  const [photoAt, setPhotoAt] = useState(0);
  const c = color || "#2563EB";
  const tr = useFeedTranslation(p.id);
  const trToggle = useFeedTranslateToggle(p.id);
  const hasWords = !!(p.title.trim() || p.excerpt.trim() || p.body.trim());
  // X2: in the Feed a Mig opens in the bottom sheet; elsewhere on its own page
  const open = () => (onOpen ? onOpen() : router.push(`/feed/${p.id}`));
  const [viewing, setViewing] = useState(false);
  const text = tr?.text || p.excerpt;
  // 🎨 miGlife's own cards (Daily Missions, Welcome) keep the app's colourful look
  const sysKind = (p.system || p.author.toLowerCase() === "miglife") && !p.cover
    ? /daily missions/i.test(p.title) ? "missions" : /welcome to miglife|new member joined/i.test(p.title) ? "welcome" : /birthday/i.test(p.title) ? "birthday" : /top mig|most loved/i.test(p.title) ? "top" : "amal"
    : "";
  // X1: a long words-only Mig shows like normal writing on white, its end fading
  // out under a "Read more ⌄" pill that opens it right here
  const fullText =
    tr?.text ||
    p.body
      .split("\n")
      .filter((l) => !/^!\[\]\(/.test(l.trim()))
      .join("\n")
      .trim() ||
    p.excerpt;
  const long = !p.video && !(p.cover || p.firstImage) && (fullText.length > 170 || fullText.split("\n").length > 5);
  const [more, setMore] = useState(false);
  const [artBg, artInk] = textArtOf(p.id, p.bg);
  // short words get big letters; a long text gets normal ones
  const artSize = text.length <= 60 ? "text-[26px]" : text.length <= 140 ? "text-[21px]" : "text-[16px]";
  const role = rolePill && ROLE_PILLS[rolePill] ? ROLE_PILLS[rolePill][0] : "";
  // 🖼 hold a photo (½ s) → the photo sheet (P1)
  const held = useRef(false);
  const holdTimer = useRef(0);
  const holdStart = () => {
    held.current = false;
    if (!pic || p.video || !onPhotoMenu) return;
    holdTimer.current = window.setTimeout(() => {
      held.current = true;
      onPhotoMenu(pic);
    }, 500);
  };
  const holdEnd = () => window.clearTimeout(holdTimer.current);
  // one tap opens the post (a photo: full screen, P2); a quick second tap likes it with a big heart
  const tapCard = () => {
    if (held.current) {
      held.current = false;
      return;
    }
    const now = Date.now();
    if (now - lastTap.current < 320) {
      lastTap.current = 0;
      if (!liked) {
        setBurst((n) => n + 1);
        onLike();
      }
      setBigHeart((n) => n + 1);
      return;
    }
    lastTap.current = now;
    window.setTimeout(() => {
      if (lastTap.current === now) (pic && !p.video && onPhoto ? onPhoto(photos.length > 1 ? photoAt : 0) : open());
    }, 330);
  };
  // ⬜ a plain white post: dark words and soft grey buttons instead of white glass
  const plain = !media && (p.bg === PLAIN_BG || long);
  // 🤍 Clean Cards (look A): a white card — who wrote it on top, the picture /
  // Text Art in a rounded frame in the middle, the buttons in their own row below,
  // so names and buttons are always easy to read.
  const pollOnly = !!p.poll && !media;
  const topReacts = Object.entries(p.reactions || {})
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([e]) => e)
    .join("");
  return (
    // 🎨 K1·M1: the card stands on three layers of the writer's own colour (6D)
    // 🎨 each card carries a light colour: blue or pink, picked from the post id
    <article
      ref={cardRef}
      className="relative overflow-hidden rounded-[20px]"
      // 🎨 Feed 2026-11-24: a plain white card with a soft shadow
      style={{
        boxShadow: "0 2px 8px rgba(15,40,100,.06)",
        background: "#FFFFFF",
      }}
    >
      {/* who wrote it */}
      <div className="flex items-center gap-2.5 px-3.5 pb-2.5 pt-3 text-[#16264A]">
        <Link href={`/profile/${encodeURIComponent(p.author)}`} onClick={(e) => e.stopPropagation()} className="relative flex shrink-0 rounded-full" style={{ boxShadow: "0 0 0 2.5px #fff, 0 0 0 5px #2563EB" }}>
          <Avatar name={p.author} color={c} size={46} />
          {rolePill && ROLE_DOTS[rolePill] && (
            // 🏷 R2: A (Admin) · S (Staff) · M (Merchant) … on the picture's corner
            <span
              title={role}
              className="absolute -bottom-1.5 -right-1.5 flex h-[21px] min-w-[21px] items-center justify-center rounded-full border-2 border-white px-[3px] text-[10px] font-black leading-none text-white"
              style={{ background: `linear-gradient(180deg, ${ROLE_DOTS[rolePill][1]}, ${ROLE_DOTS[rolePill][2]})`, boxShadow: `0 2px 0 ${ROLE_DOTS[rolePill][3]}` }}
            >
              {ROLE_DOTS[rolePill][0]}
            </span>
          )}
        </Link>
        <div className="min-w-0 flex-1 leading-tight">
          <div className="flex min-w-0 items-center gap-1">
            <span data-notranslate className="line-clamp-2 min-w-0 break-words text-[14.5px] font-extrabold leading-tight">
              {p.author}
              {verified && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src="/icons/miglife-verified.svg?v=4" alt="Verified" title="Verified" className="ml-1 inline-block h-[16px] w-[16px] align-[-3px]" />
              )}
              {vip && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src="/icons/miglife-vip.svg?v=1" alt="VIP" title="VIP · this month's Top 3" className="ml-1 inline-block h-[16px] w-[16px] align-[-3px]" />
              )}
              {p.system && <SysTag />}
              {blogMood(p.mood) && (
                <span className="font-semibold text-[#55658F]">
                  {" "}is {blogMood(p.mood)![0]} <b className="font-extrabold text-[#16264A]">{blogMood(p.mood)![1]}</b>
                </span>
              )}
              {p.mates?.length > 0 && (
                // 🤝 MigMates who said yes
                <span className="font-semibold text-[#55658F]">
                  {" "}— with{" "}
                  {p.mates.slice(0, 2).map((n, i) => (
                    <span key={n}>
                      {i > 0 ? (p.mates.length === 2 ? " and " : ", ") : ""}
                      <Link href={`/profile/${encodeURIComponent(n)}`} onClick={(e) => e.stopPropagation()} className="font-extrabold text-[#16264A] hover:underline">
                        {n}
                      </Link>
                    </span>
                  ))}
                  {p.mates.length > 2 && <b className="font-extrabold text-[#16264A]"> and {p.mates.length - 2} other{p.mates.length - 2 > 1 ? "s" : ""}</b>}
                </span>
              )}
            </span>
            {/* 🪙 G3 role coin (A / S / MT / CR / M) or the badge picture / emoji in the ring */}
            {!role && roleBadge ? <G3BadgeFor emoji={roleBadge} images={roleImg ? { [roleBadge]: roleImg } : {}} /> : null}
          </div>
          {songUrl && p.song && (
            <div className="flex items-center gap-1.5">
              <SongLine title={p.song.title} className="max-w-[230px]" />
              {pollOnly && (
                <button type="button" onClick={(e) => (e.stopPropagation(), song.toggle())} className="flex h-7 w-7 items-center justify-center rounded-full bg-[#F1F4FA] text-[12px]">
                  {song.playing ? "⏸" : "▶"}
                </button>
              )}
            </div>
          )}
          <div className="truncate text-[11.5px] font-semibold text-[#7C88A6]">
            {p.place && (
              <button type="button" onClick={(e) => (e.stopPropagation(), onPlace())} className="mr-1 font-extrabold text-[#55658F] underline-offset-2 hover:underline">
                📍 {p.place} ·
              </button>
            )}
            {blogAgoBn(p.createdMs)}
            {p.privacy ? ` · ${blogPrivacyLabel(p.privacy)}` : <> · <EveryoneTag /></>}
            {why && <span className="sr-only"> {why}</span>}
          </div>
        </div>
        {canFollow && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onFollow();
            }}
            // 🎨 a 6D key: purple "+ Follow", soft grey "Following"
            className={`mb-1 shrink-0 whitespace-nowrap rounded-[13px] px-3 py-2 text-[12.5px] font-black transition active:translate-y-[2px] ${following ? "bg-gradient-to-b from-white to-[#EEF3FB] text-[#55658F] shadow-[0_3px_0_#C9D8EA]" : "bg-gradient-to-b from-[#818CF8] to-[#6366F1] text-white shadow-[inset_0_2px_0_#ffffff55,0_4px_0_#4338CA]"}`}
          >
            {following ? "Following" : "+ Follow"}
          </button>
        )}
        {/* ⋯ my Mig: Edit · Privacy · Save · Delete — someone else's: Save · Report */}
        {(onEdit || canReport || onRemoveMate) && (
          <div className="relative shrink-0">
            <button
              type="button"
              aria-label="Mig options"
              onClick={(e) => {
                e.stopPropagation();
                const r = e.currentTarget.getBoundingClientRect();
                const right = Math.max(8, window.innerWidth - r.right);
                // open under the ⋯ key, or above it when it is near the bottom of the screen
                setMenuAt(window.innerHeight - r.bottom > 380 ? { right, top: r.bottom + 6 } : { right, bottom: window.innerHeight - r.top + 6 });
                setMenu((v) => !v);
              }}
              className="mb-1 ml-1 flex h-9 w-7 items-center justify-center rounded-full text-[20px] font-black leading-none text-[#1F2A44] transition active:scale-90"
            >
              ⋮
            </button>
            {menu && typeof document !== "undefined" && createPortal(
              <>
                <span className="fixed inset-0 z-[60]" onClick={(e) => (e.stopPropagation(), setMenu(false))} />
                <div
                  ref={menuBoxRef}
                  className="fixed z-[61] max-h-[80vh] w-48 overflow-y-auto rounded-2xl bg-[#FFFFFF] py-1 text-[14px] font-bold text-[#1E1B4B] shadow-[0_12px_28px_-10px_rgba(30,27,75,.45)]"
                  style={menuAt}
                >
                  {onEdit && (
                    <button type="button" onClick={(e) => (e.stopPropagation(), setMenu(false), onEdit())} className="block w-full px-4 py-2.5 text-left hover:bg-[#F4F6FD]">
                      ✏️ Edit
                    </button>
                  )}
                  {onSysOptOut && p.system && (
                    <button type="button" onClick={(e) => (e.stopPropagation(), setMenu(false), onSysOptOut())} className="block w-full px-4 py-2.5 text-left hover:bg-[#F4F6FD]">
                      🙈 Don&apos;t mention me in System posts
                    </button>
                  )}
                  {onInsights && (
                    <button type="button" onClick={(e) => (e.stopPropagation(), setMenu(false), onInsights())} className="block w-full px-4 py-2.5 text-left hover:bg-[#F4F6FD]">
                      📊 Insights
                    </button>
                  )}
                  {onPrivacy && !p.sharedId && (
                    <div className="border-y border-[#F0F1F7] py-1">
                      <div className="px-4 pb-0.5 pt-1 text-[10.5px] font-black uppercase tracking-wider text-[#8B5CFF]">Who can see it</div>
                      {BLOG_PRIVACY.map(([k, icon, label]) => (
                        <button
                          key={k || "all"}
                          type="button"
                          onClick={(e) => (e.stopPropagation(), setMenu(false), p.privacy !== k && onPrivacy(k))}
                          className={`flex w-full items-center justify-between px-4 py-2 text-left text-[13.5px] hover:bg-[#F4F6FD] ${p.privacy === k ? "text-[#6366F1]" : ""}`}
                        >
                          <span>
                            {icon} {label}
                          </span>
                          {p.privacy === k && <span>✓</span>}
                        </button>
                      ))}
                    </div>
                  )}
                  {onRemoveMate && (
                    <button type="button" onClick={(e) => (e.stopPropagation(), setMenu(false), onRemoveMate())} className="block w-full px-4 py-2.5 text-left hover:bg-[#F4F6FD]">
                      🤝 Remove me from MigMates
                    </button>
                  )}
                  <button type="button" onClick={(e) => (e.stopPropagation(), setMenu(false), onSave())} className="block w-full px-4 py-2.5 text-left hover:bg-[#F4F6FD]">
                    {saved ? "🔖 Unsave" : "🔖 Save"}
                  </button>
                  {hasWords && (
                    <button type="button" onClick={(e) => (e.stopPropagation(), setMenu(false), trToggle.toggle())} className="block w-full px-4 py-2.5 text-left hover:bg-[#F4F6FD]">
                      {trToggle.on ? "🌐 See original" : trToggle.busy ? "🌐 Translating…" : "🌐 Translate"}
                    </button>
                  )}
                  {canReport && (
                    <button
                      type="button"
                      onClick={(e) => (e.stopPropagation(), setMenu(false), openReport({ kind: "blog_post", targetUsername: p.author, messageId: p.id, preview: p.title }))}
                      className="block w-full px-4 py-2.5 text-left hover:bg-[#F4F6FD]"
                    >
                      🚩 Report
                    </button>
                  )}
                  {onDelete && (
                    <button type="button" onClick={(e) => (e.stopPropagation(), setMenu(false), onDelete())} className="block w-full px-4 py-2.5 text-left text-[#DC2626] hover:bg-[#FEF2F2]">
                      🗑 Delete
                    </button>
                  )}
                </div>
              </>,
              document.body
            )}
          </div>
        )}
      </div>

      {onEdit && p.matesPending?.length > 0 && (
        // 🤝 only the writer sees who has not said yes yet
        <div className="mx-3.5 mb-2 rounded-xl bg-[#FFF7E6] px-3 py-1.5 text-[12px] font-bold text-[#B45309]">⏳ Waiting: {p.matesPending.join(", ")}</div>
      )}
      {/* the words of a photo / video Mig, above it */}
      {media && text && (
        <p onClick={open} className="cursor-pointer px-4 pb-2.5 text-[14.5px] leading-snug text-[#1E2A44]">
          <RichText text={text} />
        </p>
      )}

      {/* ⚙️ a System post draws its own card */}
      {p.sys && (
        <div onClick={tapCard} className="mx-2.5 cursor-pointer select-none">
          <SystemCard sys={p.sys} onOpenPost={onOpenPost} />
        </div>
      )}
      {/* the picture / video, the Text Art, or the words */}
      {!p.sys && (<div onClick={tapCard} className={`relative cursor-pointer select-none ${media || (!plain && !pollOnly) ? "mx-2.5 overflow-hidden rounded-[18px]" : ""}`}>
        {p.video && onReels ? (
          // 🎬 tap ▶ → Reels, starting with this video
          <button
            type="button"
            onClick={(e) => (e.stopPropagation(), onReels())}
            aria-label="Play video"
            className="relative block h-[320px] w-full bg-gradient-to-br from-[#0F172A] via-[#312E81] to-[#0F172A]"
          >
            {p.thumb && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={p.thumb} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
            )}
            {!p.thumb && <video src={`${p.video}#t=0.5`} muted playsInline preload="metadata" className="pointer-events-none absolute inset-0 h-full w-full object-cover" />}
            <span className="absolute left-1/2 top-1/2 grid h-16 w-16 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white/25 text-[26px] text-white backdrop-blur">▶</span>
            {/* ⏱ how long the video is */}
            <VideoLenBadge src={p.video} />
          </button>
        ) : p.video ? (
          <video src={p.video} controls playsInline preload="metadata" onClick={(e) => e.stopPropagation()} className="block max-h-[520px] min-h-[300px] w-full bg-black object-cover" />
        ) : p.pano && p.cover ? (
          // 🌐 a 360° photo: drag to look around, ⛶ = full screen
          <div onClick={(e) => e.stopPropagation()}>
            <PanoCard src={p.cover} poster={p.thumb || p.cover} yaw={p.panoYaw || 0} title={p.author} />
          </div>
        ) : pic && photos.length > 1 ? (
          // 📸 2026-11: more than one photo → swipe through them (2 / 4 + dots), Instagram-style
          <div className="relative">
            <div
              onScroll={(e) => {
                const el = e.currentTarget;
                setPhotoAt(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
              }}
              className="flex h-[340px] snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {photos.map((src, i) => (
                // 🔭 each photo tilts in 3D (the sideways swipe still goes to the next photo)
                <Photo3D key={src} on={!!p.fx3d} drag={false} badge={false} className="h-full w-full shrink-0 snap-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={i === 0 ? (p.cover && p.thumb) || src : src}
                  alt=""
                  loading={i === 0 ? "eager" : "lazy"}
                  decoding="async"
                  draggable={false}
                  onPointerDown={() => {
                    held.current = false;
                    if (!onPhotoMenu) return;
                    holdTimer.current = window.setTimeout(() => {
                      held.current = true;
                      onPhotoMenu(src);
                    }, 500);
                  }}
                  onPointerUp={holdEnd}
                  onPointerLeave={holdEnd}
                  onPointerCancel={holdEnd}
                  onContextMenu={(e) => onPhotoMenu && (e.preventDefault(), holdEnd(), (held.current = true), onPhotoMenu(src))}
                  className="h-full w-full select-none object-cover [-webkit-touch-callout:none]"
                />
                </Photo3D>
              ))}
            </div>
            <span className="pointer-events-none absolute right-2.5 top-2.5 rounded-[10px] bg-black/55 px-2 py-0.5 text-[11.5px] font-bold text-white">
              {photoAt + 1} / {photos.length}
            </span>
            <span className="pointer-events-none absolute bottom-2.5 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-[10px] bg-black/25 px-1.5 py-1">
              {photos.map((_, i) => (
                <i key={i} className={`block h-1.5 rounded-full ${i === photoAt ? "w-3.5 bg-white" : "w-1.5 bg-white/55"}`} />
              ))}
            </span>
          </div>
        ) : pic ? (
          // 🔭 3D Look-around (the writer tapped 🔭 3D): drag sideways / tilt the phone
          <Photo3D on={!!p.fx3d}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={(p.cover && p.thumb) || pic}
            alt=""
            loading="lazy"
            decoding="async"
            draggable={false}
            onPointerDown={holdStart}
            onPointerUp={holdEnd}
            onPointerLeave={holdEnd}
            onPointerCancel={holdEnd}
            onContextMenu={(e) => onPhotoMenu && (e.preventDefault(), holdEnd(), (held.current = true), onPhotoMenu(pic))}
            className="block max-h-[520px] min-h-[260px] w-full select-none object-cover [-webkit-touch-callout:none]"
          />
          </Photo3D>
        ) : pollOnly ? (
          // 📊 a poll: the question, then the answers, right on the white card
          <div className="px-4 pb-1 text-left">
            {text && (
              <p className="mb-1 whitespace-pre-line break-words text-[16px] font-extrabold leading-snug text-[#16264A]">
                📊 <RichText text={text} />
              </p>
            )}
            <PollBox postId={p.id} poll={p.poll!} canEnd={!!onEdit} signedIn={signedIn} />
            {hasWords && <TranslateLink postId={p.id} />}
          </div>
        ) : plain ? (
          <div className="px-4 pb-1 text-left">
            <div
              className={sysKind ? "rounded-[20px] p-4 text-white shadow-[0_10px_22px_-10px_rgba(0,0,0,.35)]" : ""}
              style={sysKind ? { color: "#ffffff", background: SYS_GRADIENT[sysKind] } : undefined}
            >
            <div className={`relative ${long && !more ? "max-h-[9.6em] overflow-hidden" : ""}`}>
              {sysKind === "missions" && !long ? (
                // 🎯 app look: each mission is a soft bar with its SP on the right
                <div className="space-y-2">
                  {text.split("\n").filter((l) => l.trim()).map((l, i) => {
                    const sp = l.match(/\+\s*\d+\s*SP/);
                    return sp ? (
                      <div key={i} className="flex items-center justify-between gap-3 rounded-2xl bg-white/20 px-3.5 py-2.5 text-[15px] font-bold text-white">
                        <span className="min-w-0 break-words">{l.replace(sp[0], "").trim()}</span>
                        <span className="shrink-0">{sp[0]}</span>
                      </div>
                    ) : (
                      <p key={i} className="whitespace-pre-line break-words text-[14px] leading-[1.6] text-white">{l}</p>
                    );
                  })}
                </div>
              ) : (
              <p className={`whitespace-pre-line break-words leading-[1.5] ${long ? "text-[15px] font-medium" : "text-[18px] font-bold"}`} style={{ color: sysKind ? "#ffffff" : "#16264A" }}>
                <RichText text={long ? fullText : text} />
              </p>
              )}
              {long && !more && <span aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-b from-transparent to-white" />}
            </div>
            {long && (
              <button
                type="button"
                onClick={(e) => (e.stopPropagation(), setMore((v) => !v))}
                className="mt-1.5 rounded-full bg-[#EEF0FF] px-4 py-1.5 text-[12.5px] font-black text-[#4F46E5] transition active:scale-95"
              >
                {more ? "Show less ⌃" : "Read more ⌄"}
              </button>
            )}
            {hasWords && <TranslateLink postId={p.id} />}
            </div>
          </div>
        ) : (
          <div className="flex min-h-[220px] flex-col items-center justify-center px-6 py-8 text-center" style={{ background: sysKind ? SYS_GRADIENT[sysKind] : artBg }}>
            <p className={`whitespace-pre-line break-words font-extrabold leading-snug ${artSize} ${text.length > 140 ? "line-clamp-[9]" : ""}`} style={{ color: sysKind ? "#FFFFFF" : artInk, textShadow: sysKind || artInk === "#FFFFFF" ? "0 2px 12px rgba(0,0,0,.25)" : "none" }}>
              <RichText text={text || "📷"} onArt={sysKind ? "#FFFFFF" : artInk} />
            </p>
            {p.sharedId && (
              <button type="button" onClick={(e) => (e.stopPropagation(), router.push(`/feed/${p.sharedId}`))} className="mt-3 block w-[88%] rounded-2xl border border-white/50 bg-white/20 p-2.5 text-left" style={{ color: artInk }}>
                <span className="block text-[11.5px] font-bold opacity-85">↗ {p.sharedAuthor}</span>
                <span className="mt-0.5 line-clamp-2 block text-[13px] font-bold">{p.sharedTitle}</span>
              </button>
            )}
          </div>
        )}
        {bigHeart > 0 && (
          <span key={bigHeart} aria-hidden className="feed-bigheart pointer-events-none absolute left-1/2 top-1/2 text-[96px]">
            ❤️
          </span>
        )}
        {songUrl && <SongPlayCorner playing={song.playing} onToggle={song.toggle} />}
        {media && pic && !p.video && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setViewing(true);
            }}
            aria-label="See the full picture"
            className="absolute right-2.5 top-2.5 flex h-8 w-8 items-center justify-center rounded-full bg-black/35 text-[13px] text-white"
          >
            ⤢
          </button>
        )}
      </div>)}

      {/* 🌐 T3: under the Text Art / photo, not on it — the words stay clear */}
      {hasWords && !plain && !pollOnly && !p.sys && (
        <div className="px-4 [&>span]:mt-2.5">
          <TranslateLink postId={p.id} />
        </div>
      )}

      {/* 🎙 a voice Mig's player · 🔗 the first link as a card (2026-11) */}
      {p.audio && (
        <div className="mx-3 mt-2">
          <VoicePlayer src={p.audio} seconds={p.audioSec || 0} />
        </div>
      )}
      {!media && !p.audio && !p.sharedId && firstLink(fullText) && (
        <div className="mx-3 mt-2">
          <LinkCard url={firstLink(fullText)} />
        </div>
      )}
      {/* a shared Mig (photo / plain) shows what it shares under it */}
      {p.sharedId && (media || plain || pollOnly) && (
        <button type="button" onClick={() => router.push(`/feed/${p.sharedId}`)} className="mx-3 mt-2.5 block w-[calc(100%-1.5rem)] rounded-2xl border border-[#E6EAF2] bg-[#F7F9FC] p-2.5 text-left">
          <span className="block text-[11.5px] font-bold text-[#7C88A6]">↗ {p.sharedAuthor}</span>
          <span className="mt-0.5 line-clamp-2 block text-[13px] font-bold text-[#16264A]">{p.sharedTitle}</span>
        </button>
      )}

      {/* 🎁 14 gifts · Nila, Tania … (tap: 🏆 Top Gifters) */}
      {onGifts && <PostGiftBar p={p} onOpen={onGifts} />}
      {/* the reactions people used, then the buttons — on the white card */}
      {/* 😍😂👍 anima, vip and 46 others ·········· 👁 120 */}
      <div className="flex items-center gap-2 px-4 pt-2.5 text-[12.5px] font-semibold text-[#5B6B8C]">
        {p.likes > 0 ? (
          <button type="button" onClick={onReactors} className="min-w-0 flex-1 truncate text-left">
            <span className="mr-1 tracking-[-2px]">{topReacts || "👍"}</span> {reactLine(p, me)}
          </button>
        ) : (
          <span className="flex-1" />
        )}
        <span className="shrink-0 text-[11.5px] font-bold text-[#8A8FB0]">👁 {blogShort(p.views)}</span>
      </div>
      <div className="px-3 pb-3.5 pt-2 text-[#16264A]" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            {fly && (
              <span key={fly.k} className="feed-fly pointer-events-none absolute bottom-12 left-3 z-30 text-[24px]">
                {fly.e}
              </span>
            )}
            {pick && (
              // 😀 the six reactions: tap one (tap the same again to take it back)
              <div className="absolute bottom-12 left-0 z-20 flex gap-1 rounded-full bg-[#FFFFFF] px-2 py-1 shadow-[0_8px_20px_-6px_rgba(16,63,145,.45)]">
                {["👍", "❤️", "😂", "😮", "😢", "😡"].map((e) => (
                  <button
                    key={e}
                    type="button"
                    onClick={() => {
                      setPick(false);
                      setFly({ e, k: Date.now() });
                      onReact(e);
                    }}
                    className={`flex h-8 w-8 items-center justify-center rounded-full text-[20px] transition hover:-translate-y-0.5 hover:scale-125 ${reaction === e ? "bg-[#E6F0FF]" : ""}`}
                  >
                    {e}
                  </button>
                ))}
              </div>
            )}
            <button
              type="button"
              onClick={likeTap}
              onPointerDown={() => {
                // a long press (½ second) opens the reaction picker
                holdRef.current = window.setTimeout(() => setPick(true), 500);
              }}
              onPointerUp={() => {
                if (holdRef.current) window.clearTimeout(holdRef.current);
              }}
              onPointerLeave={() => {
                if (holdRef.current) window.clearTimeout(holdRef.current);
              }}
              onContextMenu={(e) => {
                e.preventDefault();
                setPick(true);
              }}
              aria-label={liked ? "Unlike" : "Like"}
              className={`relative flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-[#EEF2FA] text-[14px] font-semibold transition active:scale-[.98] ${liked ? "text-[#1D4ED8]" : "text-[#1F2A44]"}`}
            >
              {burst > 0 &&
                ["❤️", "💖", "✨", "💕"].map((h, i) => (
                  <span key={`${burst}-${i}`} aria-hidden className="feed-burst" style={{ ["--x" as string]: `${(i - 1.5) * 26}px` }}>
                    {h}
                  </span>
                ))}
              <span key={burst} className={`flex items-center gap-1.5 ${burst > 0 ? "feed-pop" : ""}`}>
                {liked ? reaction || "👍" : "👍"} {p.likes > 0 ? blogShort(p.likes) : "Like"}
              </span>
            </button>
          </div>
          {/* 🎨 K1·M3: 💬 blue and ↗ purple 6D buttons next to the pink ❤️ */}
          <button type="button" onClick={open} aria-label="Comments" className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#EEF2FA] text-[14px] font-semibold text-[#1F2A44] transition active:scale-[.98]">
            💬 {blogShort(p.comments)}
          </button>
          {/* 🔒 a 👥 / 🔒 post can't be shared */}
          {!p.privacy && (
            <button type="button" onClick={onShare} aria-label="Share" className="flex h-10 flex-1 items-center justify-center gap-1 rounded-xl bg-[#EEF2FA] text-[14px] font-semibold text-[#1F2A44] transition active:scale-[.98]">
              ↗ Share
            </button>
          )}
          {/* 🎁 a gift to the writer (not on my own Mig) */}
          {onGift && (
            <button type="button" onClick={onGift} aria-label="Send a gift" className="flex h-10 flex-1 items-center justify-center gap-1 rounded-[13px] bg-gradient-to-b from-[#FFF8E1] to-[#FFE7A8] text-[13.5px] font-black text-[#9A6B00] shadow-[0_3px_0_#E8C66A] transition active:translate-y-[2px] active:shadow-[0_1px_0_#E8C66A]">
              <GiftBoxIcon /> Gift
            </button>
          )}
          {/* 🔖 Save lives in the ⋯ menu now */}
        </div>
      </div>

      {viewing && pic && (
        // 🔍 full-screen picture: tap anywhere to close
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/90 p-3"
          onClick={(e) => {
            e.stopPropagation();
            setViewing(false);
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={pic} alt="" className="max-h-full max-w-full rounded-xl object-contain" />
          <span className="absolute right-4 top-4 rounded-full bg-white/15 px-3 py-1 text-sm font-bold text-white">✕</span>
        </div>
      )}
    </article>
  );
}

// 🫧 the bottom sheet a Mig opens in (X2): slides up, pull the top down to close
function MigSheet({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const start = useRef<number | null>(null);
  const [drag, setDrag] = useState(0);
  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-[#0B1F3A]/45 feed-sheet-fade" onClick={onClose}>
      <div
        ref={boxRef}
        onClick={(e) => e.stopPropagation()}
        onTouchStart={(e) => {
          start.current = (boxRef.current?.scrollTop || 0) <= 0 ? e.touches[0].clientY : null;
        }}
        onTouchMove={(e) => {
          if (start.current === null) return;
          const dy = e.touches[0].clientY - start.current;
          setDrag(dy > 0 ? dy : 0);
        }}
        onTouchEnd={() => {
          if (drag > 110) onClose();
          setDrag(0);
          start.current = null;
        }}
        className="feed-sheet-up relative h-[92dvh] w-full max-w-2xl overflow-y-auto overscroll-contain rounded-t-[26px] bg-[#F4F0FF] shadow-2xl"
        style={drag ? { transform: `translateY(${drag}px)`, transition: "none" } : undefined}
      >
        <div className="sticky top-0 z-40 flex justify-center bg-transparent pb-1 pt-2">
          <span className="h-1.5 w-11 rounded-full bg-white/80 shadow" />
        </div>
        <div className="-mt-[14px]">{children}</div>
      </div>
    </div>
  );
}

// ❤️ how often I reacted to each writer (localStorage; small and only a nicety)
const LIKED_KEY = "migwith.likedAuthors";
function readLikedAuthors(): Record<string, number> {
  try {
    const v = JSON.parse(localStorage.getItem(LIKED_KEY) || "{}");
    return v && typeof v === "object" ? (v as Record<string, number>) : {};
  } catch {
    return {};
  }
}
function bumpLiked(name: string): Record<string, number> {
  const m = readLikedAuthors();
  const k = name.toLowerCase();
  m[k] = Math.min(50, (m[k] || 0) + 1);
  // keep the 200 most liked writers
  const top = Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 200);
  const out = Object.fromEntries(top);
  try {
    localStorage.setItem(LIKED_KEY, JSON.stringify(out));
  } catch {
    // storage blocked
  }
  return out;
}
// 🧭 Popular, a little smarter: friends and writers I often like move up a few
// places, and one writer never shows twice in a row (their next Mig waits a bit).
// strong = ✨ For You: the people I like most and my friends come much higher (same as the app)
function rankFeed(list: BlogPost[], on: boolean, friends: Set<string>, liked: Record<string, number>, strong = false): BlogPost[] {
  if (!on || list.length < 3) return list;
  const scored = list.map((p, i) => {
    const a = p.author.toLowerCase();
    return {
      p,
      s: -i + (friends.has(a) ? (strong ? 6 : 3) : 0) + Math.min(liked[a] || 0, strong ? 8 : 5) * (strong ? 1.4 : 0.6) + (strong ? Math.min(p.likes + p.comments * 2, 30) * 0.08 : 0),
    };
  });
  scored.sort((x, y) => y.s - x.s);
  const out: BlogPost[] = [];
  const wait: BlogPost[] = [];
  for (const { p } of scored) {
    const last = out[out.length - 1];
    if (last && last.author === p.author) {
      wait.push(p);
      continue;
    }
    out.push(p);
    // a waiting Mig goes in as soon as it is not next to its own writer
    const j = wait.findIndex((w) => w.author !== p.author);
    if (j >= 0) out.push(...wait.splice(j, 1));
  }
  return [...out, ...wait];
}

// #️⃣ 🧭 a Mig as the server's short row (a hashtag's Migs, Explore)
type DiscoverRow = { id: string; author: string; title: string; excerpt: string; place: string; image: string; video?: boolean; bg: number; createdMs: number; likes: number; comments: number };

function DiscoverHit({ h, onOpen }: { h: DiscoverRow; onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen} className="mb-2.5 flex w-full items-center gap-2.5 rounded-[18px] bg-white p-3 text-left shadow-[0_3px_10px_-6px_rgba(30,27,75,.35)]">
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[12px] font-bold text-[#6B6F9A]">
          {h.author}
          {h.place ? ` · 📍 ${h.place}` : ""}
        </span>
        <span className="line-clamp-2 block text-[14.5px] font-extrabold text-[#1E1B4B]">{plainText(h.title || h.excerpt)}</span>
        <span className="block text-[12px] font-bold text-[#8A8FB0]">
          ❤️ {h.likes} · 💬 {h.comments}
        </span>
      </span>
      {h.image && (
        <span className="relative shrink-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={h.image} alt="" className="h-16 w-16 rounded-xl object-cover" />
          {h.video && <span className="absolute inset-0 grid place-items-center text-[16px] text-white">▶</span>}
        </span>
      )}
    </button>
  );
}

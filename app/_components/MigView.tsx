"use client";

import { EveryoneTag, SysTag, SystemCard } from "./SystemPost";
import Link from "next/link";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { GiftBoxIcon, PostGiftBar, PostGiftSheet, PostGiversSheet } from "./FeedGift";
import { LinkCard, MicButton, SongCorner, SongLine, VoicePlayer, firstLink, uploadVoice, usePostSong } from "./VoiceBits";
import { useRouter } from "next/navigation";
import { collection, doc, getDoc, limit, onSnapshot, orderBy, query } from "firebase/firestore";
import { db } from "../../lib/firebase";
import { useCurrentUser } from "../../lib/useCurrentUser";
import { useSenderColors } from "../../lib/senderColors";
import { useFriends } from "../../lib/privateChat";
import { PageShell } from "./PageShell";
import { EmotePanel, withEmotes } from "./Emote";
import { uploadChatImage } from "../../lib/imageUpload";
import { removeLastEmoteOrChar } from "../../lib/emotes";
import { openReport } from "./ReportDialog";
import { ReactorsSheet } from "./ReactorsSheet";
import { ViewersSheet } from "./ViewersSheet";
import { useBlockSets } from "../../lib/blocks";
import { PollBox } from "./PollBox";
import { TranslateChip, feedPlainText, useFeedTranslation } from "./FeedTranslate";
import {
  blogAgo,
  blogCall,
  blogCategoryLabel,
  blogPrivacyLabel,
  blogMood,
  BLOG_PRIVACY,
  BLOG_REACTIONS,
  blogCoverFallback,
  blogError,
  blogShort,
  toBlogComment,
  toBlogPost,
  type BlogComment,
  type BlogPost,
} from "../../lib/feed";

// 📰 One Feed post: cover, title, the writing (with its photos), ❤️ like,
// 💬 comments, ↗ share, 🚩 report. The writer can edit / delete; the miGlife
// team can delete any post or comment.

// 🫧 sheet = shown in the Feed's bottom sheet (X2): no page frame, ✕ closes it, and
// Edit / place / delete go back to the Feed through the callbacks.
export function MigView({
  id,
  sheet = false,
  onClose,
  onEdit,
  onPlace,
  onGone,
}: {
  id: string;
  sheet?: boolean;
  onClose?: () => void;
  onEdit?: (p: BlogPost) => void;
  onPlace?: (place: string) => void;
  onGone?: () => void;
}) {
  const router = useRouter();
  const Shell = sheet ? SheetFrame : PageFrame;
  const { user, username } = useCurrentUser();
  // 🚫 a block works both ways: their Mig and their comments are hidden
  const blockSets = useBlockSets(user?.uid);
  const [post, setPost] = useState<BlogPost | null | undefined>(undefined);
  const tr = useFeedTranslation(String(id || ""));
  const [comments, setComments] = useState<BlogComment[]>([]);
  const [liked, setLiked] = useState(false);
  const [likeBusy, setLikeBusy] = useState(false);
  const [text, setText] = useState("");
  // 💬 @mention in a comment: people in this Mig first, then my friends
  const myFriends = useFriends(username || "");
  const [sending, setSending] = useState(false);
  // 🙂🖼 (2026-12-01) the app's emotes and a photo in a comment
  const [cEmotes, setCEmotes] = useState(false);
  const [cPhoto, setCPhoto] = useState("");
  const [cPhotoPreview, setCPhotoPreview] = useState("");
  const [cPhotoBusy, setCPhotoBusy] = useState(false);
  const [cPhotoView, setCPhotoView] = useState<string | null>(null);
  const cPhotoInput = useRef<HTMLInputElement>(null);
  // ↩ the top comment I am replying to (null = a new top comment)
  const [replyTo, setReplyTo] = useState<BlogComment | null>(null);
  // 🧵 2026-11: replies stay folded under their comment ("▸ View 3 replies") until opened
  const [openThreads, setOpenThreads] = useState<Set<string>>(() => new Set());
  const toggleThread = (id: string) =>
    setOpenThreads((o) => {
      const n = new Set(o);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const [toast, setToast] = useState("");
  const [canMod, setCanMod] = useState(false);
  const [menu, setMenu] = useState(false);
  const [reactors, setReactors] = useState(false);
  const [viewers, setViewers] = useState(false);
  const viewed = useRef(false);
  // 🔒 a 👥 Friends / 🔒 Only me post: it comes from the server (no live updates);
  // bump privTick to read it again after a like / comment / change
  const [isPrivate, setIsPrivate] = useState(false);
  const [privTick, setPrivTick] = useState(0);
  const [privMenu, setPrivMenu] = useState(false);
  const commentsRef = useRef<HTMLDivElement>(null);
  // 🎵 the Mig's song plays by itself while it is open
  const songRef = useRef<HTMLElement | null>(null);
  const viewSong = usePostSong(`view_${id}`, post?.song && !post.audio && !post.video ? post.song.url : undefined, songRef, true);

  useEffect(() => {
    if (!id) return;
    const ref = doc(db, "blog_posts", id);
    const off1 = onSnapshot(
      ref,
      (s) => {
        if (s.exists()) {
          setIsPrivate(false);
          setPost(toBlogPost(s.id, s.data()));
        } else setIsPrivate(true); // maybe a 👥 / 🔒 post: asked from the server below
      },
      () => setIsPrivate(true)
    );
    const off2 = onSnapshot(query(collection(ref, "comments"), orderBy("createdAt", "asc"), limit(300)), (s) =>
      setComments(s.docs.map((d) => toBlogComment(d.id, d.data())))
    );
    return () => {
      off1();
      off2();
    };
  }, [id]);

  // 🔒 read a private post (and its comments) from the server
  useEffect(() => {
    if (!id || !isPrivate) return;
    if (!user) {
      setPost(null);
      return;
    }
    blogCall("getPost", { postId: id })
      .then((r) => {
        const p = r.post as Record<string, unknown> | undefined;
        if (!p) return setPost(null);
        setPost(toBlogPost(String(p.id), p));
        const cs = Array.isArray(r.comments) ? (r.comments as Record<string, unknown>[]) : [];
        setComments(cs.map((c) => toBlogComment(String(c.id), c)));
      })
      .catch(() => setPost(null));
    blogCall("myReactions", { postIds: [id], privateIds: [id] })
      .then((r) => setLiked(!!(r.reactions as Record<string, string> | undefined)?.[id]))
      .catch(() => {});
  }, [id, isPrivate, user, privTick]);
  // 👍 my reaction on each comment, and the comment whose reaction row is open
  const [cReact, setCReact] = useState<Record<string, string>>({});
  const [cPick, setCPick] = useState("");
  const [giftOpen, setGiftOpen] = useState(false);
  const [givers, setGivers] = useState(false);
  // ⭐ Top / 🕒 New / 📜 Old, and the most-liked main comment (2+ reactions)
  const [cSort, setCSort] = useState<"top" | "new" | "old">("top");
  const topCommentId = useMemo(() => {
    let best: BlogComment | null = null;
    for (const c of comments) if (!c.replyTo && c.likes >= 2 && (!best || c.likes > best.likes)) best = c;
    return best ? best.id : "";
  }, [comments]);
  // 📌 the writer pins one main comment (again = unpin)
  const pinComment = async (cid: string) => {
    if (!post) return;
    const before = post.pinnedComment;
    setPost({ ...post, pinnedComment: cid });
    try {
      await blogCall("pinComment", { postId: post.id, commentId: cid });
      setToast(cid ? "📌 Comment pinned" : "Unpinned");
      if (isPrivate) setPrivTick((n) => n + 1);
    } catch (e) {
      setPost((p) => (p ? { ...p, pinnedComment: before } : p));
      setToast(blogError(e));
    }
  };
  const holdRef = useRef<number | null>(null);
  const cIds = comments.map((c) => c.id).join(",");
  useEffect(() => {
    if (!user || !id || !cIds) return;
    let alive = true;
    blogCall("myCommentReactions", { postId: id, commentIds: cIds.split(",") })
      .then((r) => alive && setCReact((r.reactions as Record<string, string>) || {}))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [id, user, cIds]);
  const reactComment = async (c: BlogComment, emoji: string) => {
    if (!user) return router.push("/login");
    if (!post) return;
    setCPick("");
    const was = cReact[c.id] || "";
    const next = was === emoji ? "" : emoji;
    // at once; the server's answer settles it
    const bump = (cur: Record<string, number>) => {
      const m = { ...cur };
      if (was) m[was] = Math.max(0, (m[was] || 0) - 1);
      if (next) m[next] = (m[next] || 0) + 1;
      Object.keys(m).forEach((k) => !m[k] && delete m[k]);
      return m;
    };
    const setCounts = (cid: string, reactions: Record<string, number>) =>
      setComments((list) => list.map((x) => (x.id === cid ? { ...x, reactions, likes: Object.values(reactions).reduce((a, b) => a + b, 0) } : x)));
    setCReact((m) => ({ ...m, [c.id]: next }));
    setCounts(c.id, bump(c.reactions));
    try {
      const r = await blogCall("commentReact", { postId: post.id, commentId: c.id, reaction: next });
      setCReact((m) => ({ ...m, [c.id]: String(r.reaction || "") }));
      setCounts(c.id, (r.reactions as Record<string, number>) || {});
    } catch (e) {
      setCReact((m) => ({ ...m, [c.id]: was }));
      setCounts(c.id, c.reactions);
      setToast(blogError(e));
    }
  };
  const setPrivacy = async (next: string) => {
    if (!post) return;
    try {
      await blogCall("setPrivacy", { postId: post.id, privacy: next || "everyone" });
      setToast(`Now: ${blogPrivacyLabel(next)}`);
      if (post.privacy && !next) setIsPrivate(false);
      else if (!post.privacy && next) setIsPrivate(true);
      setPrivTick((n) => n + 1);
      setPost({ ...post, privacy: next as BlogPost["privacy"] });
    } catch (e) {
      setToast(blogError(e));
    }
  };

  // my like + one view (counted once per person, on the server)
  useEffect(() => {
    if (!id || !user) return;
    getDoc(doc(db, "blog_posts", id, "likes", user.uid))
      .then((s) => setLiked(s.exists()))
      .catch(() => {});
    if (!viewed.current) {
      viewed.current = true;
      blogCall("view", { postId: id }).catch(() => {});
      blogCall("canModerate")
        .then((r) => setCanMod(r.canModerate === true))
        .catch(() => {});
    }
  }, [id, user]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  const names = useMemo(() => Array.from(new Set([post?.author || "", ...comments.map((c) => c.author)].filter(Boolean))), [post, comments]);
  const colorOf = useSenderColors(names);
  const mine = !!user && post?.authorUid === user.uid;

  const like = async () => {
    if (!user) return router.push("/login");
    if (!post || likeBusy) return;
    setLikeBusy(true);
    setLiked(!liked); // at once; the server's answer settles it
    try {
      const r = await blogCall("like", { postId: post.id });
      setLiked(r.liked === true);
      if (isPrivate) setPrivTick((n) => n + 1);
    } catch (e) {
      setLiked(liked);
      setToast(blogError(e));
    } finally {
      setLikeBusy(false);
    }
  };
  // 🎙 a voice comment: upload the clip, then the comment carries its link
  const sendVoice = async (blob: Blob, sec: number) => {
    if (!user || !post || sending) return;
    setSending(true);
    try {
      const audio = await uploadVoice(blob);
      await blogCall("comment", { postId: post.id, text: "", audio, audioSec: sec, parentId: replyTo?.id || "" });
      if (replyTo) setOpenThreads((o) => new Set(o).add(replyTo.replyTo || replyTo.id));
      setReplyTo(null);
      if (isPrivate) setPrivTick((n) => n + 1);
      setTimeout(() => commentsRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }), 300);
    } catch (e) {
      setToast(blogError(e));
    } finally {
      setSending(false);
    }
  };
  const send = async () => {
    if (!user) return router.push("/login");
    const t = text.trim();
    if ((!t && !cPhoto) || !post || sending || cPhotoBusy) return;
    setSending(true);
    try {
      await blogCall("comment", { postId: post.id, text: t, image: cPhoto, parentId: replyTo?.id || "" });
      // my reply shows right away: open its thread
      if (replyTo) setOpenThreads((o) => new Set(o).add(replyTo.replyTo || replyTo.id));
      setReplyTo(null);
      setText("");
      setCPhoto("");
      setCPhotoPreview("");
      setCEmotes(false);
      if (isPrivate) setPrivTick((n) => n + 1);
      setTimeout(() => commentsRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }), 300);
    } catch (e) {
      setToast(blogError(e));
    } finally {
      setSending(false);
    }
  };
  const share = async () => {
    if (!post) return;
    const url = `${window.location.origin}/feed/${post.id}`;
    try {
      if (navigator.share) await navigator.share({ title: post.title, text: `📰 ${post.title} — a Mig by ${post.author} on miGlife`, url });
      else {
        await navigator.clipboard.writeText(url);
        setToast("Link copied ✓");
      }
    } catch {
      // closed the share sheet
    }
  };
  // 📋 copy words (C3): the Mig's own text, or its translation
  const copyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // old browsers: a hidden textarea + execCommand
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand("copy");
      } catch {
        // nothing more to try
      }
      ta.remove();
    }
    setToast("Copied ✓");
  };
  const remove = async () => {
    if (!post || !confirm(mine ? "Delete this Mig?" : `Delete ${post.author}'s Mig?`)) return;
    try {
      await blogCall("delete", { postId: post.id });
      if (sheet) {
        onGone?.();
        onClose?.();
      } else router.replace("/feed");
    } catch (e) {
      setToast(blogError(e));
    }
  };
  const removeComment = async (c: BlogComment) => {
    if (!post || !confirm("Delete this comment?")) return;
    try {
      await blogCall("deleteComment", { postId: post.id, commentId: c.id });
      if (isPrivate) setPrivTick((n) => n + 1);
    } catch (e) {
      setToast(blogError(e));
    }
  };

  if (post === undefined)
    return (
      <Shell>
        <div className="mx-auto max-w-2xl animate-pulse px-3 pt-4">
          <div className="h-52 rounded-2xl bg-white/60" />
          <div className="mt-4 h-6 w-2/3 rounded bg-white/60" />
          <div className="mt-3 h-24 rounded bg-white/50" />
        </div>
      </Shell>
    );
  if (post === null || (!!user && post.authorUid !== user.uid && blockSets.hidden.has(post.author.toLowerCase())))
    return (
      <Shell>
        <div className="mx-auto max-w-2xl px-3 pt-16 text-center text-[#5A6F93]">
          <div className="text-4xl">📝</div>
          <p className="mt-2 font-semibold">This Mig is gone.</p>
          <Link href="/feed" className="mt-4 inline-block rounded-xl bg-[#2563EB] px-4 py-2 font-bold text-white">
            Back to Feed
          </Link>
        </div>
      </Shell>
    );

  const pic = post.cover;
  const color = colorOf(post.author) || "#1D4ED8";
  return (
    <Shell>
      <article className={`mx-auto max-w-2xl ${sheet ? "pb-4" : "pb-28"}`}>
        <div className="relative">
          <div className="bg-cover bg-center sm:mt-3 sm:rounded-2xl" style={{ backgroundImage: pic ? `url("${pic}")` : blogCoverFallback(post.id), height: pic ? 220 : 110 }} />
          <button
            type="button"
            onClick={() => (sheet ? onClose?.() : window.history.length > 1 ? router.back() : router.push("/feed"))}
            className="absolute left-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-black/35 text-xl text-white backdrop-blur"
            aria-label={sheet ? "Close" : "Back"}
          >
            {sheet ? "✕" : "‹"}
          </button>
          <button
            type="button"
            onClick={() => setMenu(!menu)}
            className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-black/35 text-lg font-bold text-white backdrop-blur"
            aria-label="More"
          >
            ⋯
          </button>
          {menu && (
            <div className="absolute right-3 top-14 z-20 w-44 overflow-hidden rounded-xl bg-white text-[14px] font-semibold text-[#0F1D3A] shadow-xl" onClick={() => setMenu(false)}>
              {mine && (
                // ✏️ edit in the Feed's writer (colours, photos, place…)
                <button
                  type="button"
                  onClick={() => {
                    if (sheet && onEdit) return onEdit(post);
                    try {
                      sessionStorage.setItem("migwith.feedEdit", post.id);
                    } catch {
                      return router.push(`/feed/write?edit=${post.id}`);
                    }
                    router.push("/feed");
                  }}
                  className="block w-full px-4 py-2.5 text-left hover:bg-[#F1F5FB]"
                >
                  ✏️ Edit
                </button>
              )}
              {mine && !post.sharedId && (
                <button type="button" onClick={(e) => (e.stopPropagation(), setPrivMenu((v) => !v))} className="block w-full px-4 py-2.5 text-left hover:bg-[#F1F5FB]">
                  {blogPrivacyLabel(post.privacy)} ▾
                </button>
              )}
              {mine && privMenu &&
                BLOG_PRIVACY.map(([k, icon, label]) => (
                  <button
                    key={k || "all"}
                    type="button"
                    onClick={() => (setPrivMenu(false), setPrivacy(k))}
                    className={`block w-full py-2 pl-8 pr-4 text-left text-[13px] hover:bg-[#F1F5FB] ${post.privacy === k ? "font-black text-[#6366F1]" : ""}`}
                  >
                    {icon} {label} {post.privacy === k ? "✓" : ""}
                  </button>
                ))}
              {(mine || canMod) && (
                <button type="button" onClick={remove} className="block w-full px-4 py-2.5 text-left text-[#DC2626] hover:bg-[#FEF2F2]">
                  🗑 Delete
                </button>
              )}
              {!mine && (
                <button
                  type="button"
                  onClick={() =>
                    user
                      ? openReport({ kind: "blog_post", targetUsername: post.author, messageId: post.id, preview: post.title })
                      : router.push("/login")
                  }
                  className="block w-full px-4 py-2.5 text-left hover:bg-[#F1F5FB]"
                >
                  🚩 Report
                </button>
              )}
              {!post.privacy && (
                <button type="button" onClick={share} className="block w-full px-4 py-2.5 text-left hover:bg-[#F1F5FB]">
                  ↗ Share
                </button>
              )}
              {(post.title.trim() || feedPlainText(post.body)) && (
                <button
                  type="button"
                  onClick={() => copyText([post.title.trim(), feedPlainText(post.body)].filter(Boolean).join("\n\n"))}
                  className="block w-full px-4 py-2.5 text-left hover:bg-[#F1F5FB]"
                >
                  📋 Copy text
                </button>
              )}
              {tr?.text && (
                <button
                  type="button"
                  onClick={() => copyText([tr.title, tr.text].filter(Boolean).join("\n\n"))}
                  className="block w-full px-4 py-2.5 text-left hover:bg-[#F1F5FB]"
                >
                  🌐 Copy translation
                </button>
              )}
            </div>
          )}
        </div>

        <div className="px-4 pt-3">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12.5px] text-[#5A6F93]">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[12px] font-bold text-white" style={{ background: color }}>
              {post.author.slice(0, 1).toUpperCase()}
            </span>
            <Link href={`/profile/${encodeURIComponent(post.author)}`} data-notranslate className="truncate font-bold" style={{ color }}>
              {post.author}
            </Link>
            {post.system && <SysTag />}
            {blogMood(post.mood) && (
              <span className="shrink-0 font-semibold text-[#3B4266]">
                is {blogMood(post.mood)![0]} <b>{blogMood(post.mood)![1]}</b>
              </span>
            )}
            {(post.mates || []).length > 0 && (
              // 🤝 MigMates who said yes
              <span className="font-semibold text-[#3B4266]">
                — with{" "}
                {post.mates.map((n, i) => (
                  <span key={n}>
                    {i > 0 ? (i === post.mates.length - 1 ? " and " : ", ") : ""}
                    <Link href={`/profile/${encodeURIComponent(n)}`} className="font-bold text-[#1E3A6E] hover:underline">
                      {n}
                    </Link>
                  </span>
                ))}
              </span>
            )}
            <span className="shrink-0">
              · {blogAgo(post.createdMs)}
              {post.edited ? " · edited" : ""} · {blogCategoryLabel(post.category)}
              {post.privacy ? ` · ${blogPrivacyLabel(post.privacy)}` : <> · <EveryoneTag /></>}
            </span>
          </div>
          {post.song && !post.audio && !post.video && (
            <div className="mt-1.5 flex items-center gap-2">
              <SongLine title={post.song.title} className="min-w-0 flex-1" />
              {viewSong.playing && !viewSong.muted && <span className="shrink-0 text-[11px] font-bold text-[#DB2777]">♪ Playing</span>}
              <SongCorner playing={viewSong.playing} muted={viewSong.muted} inline />
            </div>
          )}
          {post.place && (
            <button
              type="button"
              onClick={() => {
                if (sheet && onPlace) return onPlace(post.place);
                try {
                  sessionStorage.setItem("migwith.feedPlace", post.place);
                } catch {
                  // blocked
                }
                router.push("/feed");
              }}
              className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#FFE4E6] to-[#FCE7F3] px-2.5 py-0.5 text-[12.5px] font-extrabold text-[#BE185D]"
            >
              <span className="font-semibold text-[#5A6F93]">is at</span> 📍 {post.place}
              {post.placeSub ? <span className="font-semibold text-[#BE185D]/70">, {post.placeSub.split(",")[0]}</span> : null}
            </button>
          )}
          <div className="mt-2 flex justify-end">
            <TranslateChip postId={post.id} title={post.title} text={feedPlainText(post.body)} />
          </div>
          {tr?.text && (
            <div className="mt-3 whitespace-pre-line rounded-2xl border border-[#6366F1]/15 bg-[#EEF2FF] px-3.5 py-3 text-[15px] leading-[1.65] text-[#253A5E]">
              <div className="mb-1 flex items-center text-[11px] font-extrabold text-[#4F46E5]">
                🌐 Translation
                <button
                  type="button"
                  onClick={() => copyText([tr.title, tr.text].filter(Boolean).join("\n\n"))}
                  className="ml-auto rounded-full bg-white px-2.5 py-0.5 text-[11px] font-extrabold text-[#2563EB] shadow-[0_1px_2px_rgba(0,0,0,.06)] active:scale-95"
                >
                  📋 Copy
                </button>
              </div>
              {/* long-press / drag to select part of it (the phone's own Copy menu) */}
              <div className="select-text">{tr.text}</div>
            </div>
          )}
          <div className="select-text">
            {/* ⚙️ a System post shows its card instead of the plain words */}
            {post.sys ? <div className="mt-2"><SystemCard sys={post.sys} onOpenPost={(id) => router.push(`/feed/${id}`)} /></div> : <BlogBody body={post.body} mentions={post.mentions} />}
          {/* 📊 the poll */}
          {post.poll && <PollBox postId={post.id} poll={post.poll} canEnd={mine || canMod} signedIn={!!user} />}
          {/* 🎬 the post's video (it was missing on this page before) */}
          {post.video && (
            <video
              src={post.video}
              poster={post.thumb || undefined}
              controls
              autoPlay
              playsInline
              preload="metadata"
              className="mt-3 block max-h-[560px] w-full rounded-2xl bg-black object-contain"
            />
          )}
          {/* 🎙 the voice clip · 🔗 the first link as a card */}
          {post.audio && (
            <div className="mt-3">
              <VoicePlayer src={post.audio} seconds={post.audioSec || 0} />
            </div>
          )}

          {!post.video && !post.audio && firstLink(post.body) && (
            <div className="mt-3">
              <LinkCard url={firstLink(post.body)} />
            </div>
          )}
          </div>

          <div className="mt-3 flex gap-2.5">
            <button
              type="button"
              onClick={like}
              className={`flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl text-[14px] font-bold shadow-[0_2px_6px_-3px_rgba(30,60,120,.35)] transition active:scale-95 ${
                liked ? "bg-[#FFE4EC] text-[#E2366F]" : "bg-white text-[#1D4ED8]"
              }`}
            >
              {liked ? "❤️" : "🤍"} {blogShort(post.likes)}
            </button>
            <button
              type="button"
              onClick={() => document.getElementById("blog-comment")?.focus()}
              className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-white text-[14px] font-bold text-[#1D4ED8] shadow-[0_2px_6px_-3px_rgba(30,60,120,.35)]"
            >
              💬 {blogShort(post.comments)}
            </button>
            {!post.privacy && <button
              type="button"
              onClick={share}
              className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-white text-[14px] font-bold text-[#1D4ED8] shadow-[0_2px_6px_-3px_rgba(30,60,120,.35)]"
            >
              ↗ Share
            </button>}
          </div>
          <div className="mt-2 flex items-center text-[12px]">
            {/* 👥 who reacted (same sheet as the Feed) */}
            {post.likes > 0 && (
              <button type="button" onClick={() => setReactors(true)} className="font-bold text-[#4F46E5] active:opacity-60">
                {/* the reactions really used, most first (older posts: all 👍) */}
                {Object.entries(post.reactions || {})
                  .filter(([, n]) => n > 0)
                  .sort((a, b) => b[1] - a[1])
                  .slice(0, 3)
                  .map(([e]) => e)
                  .join("") || "👍"}{" "}
                {blogShort(post.likes)} · See who reacted
              </button>
            )}
            {/* 👁 the writer taps → who saw the post */}
            {mine ? (
              <button type="button" onClick={() => setViewers(true)} className="ml-auto font-bold text-[#4F46E5] active:opacity-60">
                👁 {blogShort(post.views)} {post.views === 1 ? "view" : "views"} · See who
              </button>
            ) : (
              <span className="ml-auto text-[#6B7FA6]">👁 {blogShort(post.views)} {post.views === 1 ? "view" : "views"}</span>
            )}
          </div>
          {/* 🎁 gifts on this Mig: 🏆 Top Gifters, and a gift to the writer */}
          {(post.gifts > 0 || (user && !mine && post.privacy !== "me")) && (
            <div className="-mx-3 mt-1 flex items-center gap-2 pr-3">
              <div className="min-w-0 flex-1">{post.gifts > 0 && <PostGiftBar p={post} onOpen={() => setGivers(true)} />}</div>
              {user && !mine && post.privacy !== "me" && (
                <button type="button" onClick={() => setGiftOpen(true)} className="mt-2.5 h-9 shrink-0 rounded-[12px] bg-gradient-to-b from-[#FFF8E1] to-[#FFE7A8] px-3.5 text-[13px] font-black text-[#9A6B00] shadow-[0_3px_0_#E8C66A] transition active:translate-y-[2px] active:shadow-[0_1px_0_#E8C66A]">
                  <span className="flex items-center gap-1"><GiftBoxIcon size={17} /> Gift</span>
                </button>
              )}
            </div>
          )}
          {giftOpen && user && (
            <PostGiftSheet
              post={post}
              uid={user.uid}
              onClose={() => setGiftOpen(false)}
              onSent={(icon) => {
                setToast(`${icon} Gift sent to ${post.author}`);
                if (isPrivate) setPrivTick((n) => n + 1);
              }}
            />
          )}
          {givers && <PostGiversSheet post={post} onClose={() => setGivers(false)} onProfile={(n) => router.push(`/profile/${encodeURIComponent(n)}`)} />}
          {reactors && <ReactorsSheet postId={post.id} onClose={() => setReactors(false)} />}
          {viewers && <ViewersSheet postId={post.id} onClose={() => setViewers(false)} />}

          <div className="mb-2 mt-3 flex items-center gap-2">
            <h3 className="text-[15px] font-black text-[#0B1B3F]">Comments <span className="font-bold text-[#5B6B8C]">{blogShort(comments.length)}</span></h3>
            {/* ⭐ Top · 🕒 New · 📜 Old (a pinned comment always comes first) */}
            {comments.length > 1 && (
              <span className="ml-auto flex gap-1">
                {(["top", "new", "old"] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setCSort(k)}
                    className={`rounded-full px-2.5 py-1 text-[11.5px] font-bold ${cSort === k ? "bg-[#0B2A5B] text-white" : "bg-[#EEF3FA] text-[#4A6280]"}`}
                  >
                    {k === "top" ? "⭐ Top" : k === "new" ? "🕒 New" : "📜 Old"}
                  </button>
                ))}
              </span>
            )}
          </div>
          <div ref={commentsRef} className="space-y-3.5" onClick={(e) => cPick && !(e.target as HTMLElement).closest("[data-react]") && setCPick("")}>
            {comments.length === 0 && <p className="text-[13px] text-[#6B7FA6]">No comments yet. Say something nice!</p>}
            {orderComments(comments.filter((c) => !blockSets.hidden.has(String(c.author || "").toLowerCase())), cSort, post.pinnedComment).map((c, ci, all) => {
              const cc = colorOf(c.author) || "#2563EB";
              const canDel = !!user && (c.authorUid === user.uid || mine || canMod);
              const isReply = !!c.replyTo;
              // 🧵 folded threads: the replies of a closed comment are hidden; a "View N replies"
              // line sits under the comment, and "Hide replies" under the last open reply
              const threadOf = (x: BlogComment) => x.replyTo || x.id;
              const replyCount = isReply ? 0 : all.filter((x) => x.replyTo === c.id).length;
              const threadOpen = openThreads.has(threadOf(c));
              if (isReply && threadOpen === false && all.some((x) => x.id === c.replyTo)) return null;
              const lastOpenReply = isReply && threadOpen && all[ci + 1]?.replyTo !== c.replyTo;
              // 💬 C2 (2026-11-25): a closed thread shows its first reply in one line, then "↳ View N more replies"
              const firstReply = !isReply && !threadOpen ? all.find((x) => x.replyTo === c.id) : undefined;
              const threadLine = threadOpen ? (
                <button type="button" onClick={() => toggleThread(threadOf(c))} className="ml-[54px] text-[13px] font-extrabold text-[#1D4ED8]">
                  ▴ Hide replies
                </button>
              ) : (
                <div className="ml-[46px] min-w-0">
                  {firstReply && (
                    <button type="button" onClick={() => toggleThread(threadOf(c))} className="flex w-full min-w-0 items-center gap-2 py-0.5 text-left text-[13px] text-[#253A5E]">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10.5px] font-bold text-white" style={{ background: colorOf(firstReply.author) || "#2563EB" }}>
                        {firstReply.author.slice(0, 1).toUpperCase()}
                      </span>
                      <span className="min-w-0 truncate">
                        <b className="font-extrabold text-[#0B1B3F]" data-notranslate>{firstReply.author}</b>{" "}
                        {firstReply.audio && firstReply.text === "🎙 Voice" ? "🎙 Voice" : firstReply.text}
                      </span>
                    </button>
                  )}
                  {(!firstReply || replyCount > 1) && (
                    <button type="button" onClick={() => toggleThread(threadOf(c))} className="mt-1 pl-2 text-[13px] font-extrabold text-[#1D4ED8]">
                      ↳ View {firstReply ? `${replyCount - 1} more` : replyCount} {replyCount - (firstReply ? 1 : 0) === 1 ? "reply" : "replies"}
                    </button>
                  )}
                </div>
              );
              const pinned = !isReply && c.id === post.pinnedComment;
              const top = !isReply && !pinned && c.id === topCommentId;
              return (
                <Fragment key={c.id}>
                <div className={`flex gap-2.5 ${isReply ? "ml-[46px]" : ""}`}>
                  <Link
                    href={`/profile/${encodeURIComponent(c.author)}`}
                    className={`mt-0.5 flex shrink-0 items-center justify-center rounded-full font-bold text-white ${isReply ? "h-7 w-7 text-[12px]" : "h-9 w-9 text-[15px]"}`}
                    style={{ background: cc }}
                  >
                    {c.author.slice(0, 1).toUpperCase()}
                  </Link>
                  <div className="relative min-w-0 flex-1">
                  <div className="relative inline-block max-w-full rounded-[18px] bg-[#F1F4FA] px-3 py-2 text-[14.5px] leading-snug text-[#0B1B3F]">
                    {/* the small label above the name */}
                    {(pinned || top || c.authorUid === post.authorUid) && (
                      <span className={`block text-[11px] font-bold leading-tight ${pinned ? "text-[#1D4ED8]" : top ? "text-[#B45309]" : "text-[#5B6B8C]"}`}>
                        {[pinned && "📌 Pinned", top && "🏆 Top comment", c.authorUid === post.authorUid && "✍️ Author"].filter(Boolean).join(" · ")}
                      </span>
                    )}
                    <Link href={`/profile/${encodeURIComponent(c.author)}`} data-notranslate className="block text-[14px] font-extrabold text-[#0B1B3F] underline-offset-2 hover:underline">
                      {c.author}
                    </Link>
                    {/* 🎙 a voice comment: the player (its words are just "🎙 Voice") */}
                    {c.audio && (
                      <span className="mt-0.5 block">
                        <VoicePlayer src={c.audio} seconds={c.audioSec || 0} compact />
                      </span>
                    )}
                    {!((c.audio && c.text === "🎙 Voice") || (c.image && c.text === "🖼 Photo")) && (
                      <span className="break-words">{withEmotes(c.text, 15, (s2, k) => <Fragment key={k}>{commentWithMentions(s2)}</Fragment>)}</span>
                    )}
                    {/* 🖼 a photo in the comment: tap = full size */}
                    {c.image && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={c.image} alt="" loading="lazy" onClick={() => setCPhotoView(c.image || null)} className="mt-1.5 block max-h-[220px] w-full max-w-[220px] cursor-zoom-in rounded-xl object-cover" />
                    )}
                  </div>
                    {/* the six reactions, after a long press on Like */}
                    {cPick === c.id && (
                      <div data-react className="absolute -top-11 left-0 z-20 flex gap-0.5 rounded-full bg-white px-1.5 py-1 shadow-[0_6px_18px_-6px_rgba(30,40,90,.45)]">
                        {BLOG_REACTIONS.map(([e, label]) => (
                          <button key={e} type="button" aria-label={label} onClick={() => reactComment(c, e)} className="rounded-full px-1 text-[24px] leading-none transition hover:scale-125 active:scale-110">
                            {e}
                          </button>
                        ))}
                      </div>
                    )}
                    <div className="mt-1 flex items-center gap-3.5 pl-2.5 text-[12.5px] font-bold text-[#5B6B8C]">
                      <span className="font-semibold">{blogAgo(c.createdMs)}</span>
                      {(() => {
                        const mineR = cReact[c.id] || "";
                        const look = BLOG_REACTIONS.find(([e]) => e === mineR);
                        const clear = () => holdRef.current && (window.clearTimeout(holdRef.current), (holdRef.current = null));
                        return (
                          <button
                            type="button"
                            onPointerDown={() => {
                              clear();
                              holdRef.current = window.setTimeout(() => {
                                holdRef.current = null;
                                setCPick(c.id);
                              }, 450);
                            }}
                            onPointerUp={(e) => {
                              if (holdRef.current) {
                                clear();
                                e.preventDefault();
                                void reactComment(c, mineR || "👍");
                              }
                            }}
                            onPointerLeave={clear}
                            data-react
                            onContextMenu={(e) => (e.preventDefault(), setCPick(c.id))}
                            className="select-none font-bold"
                            style={{ color: look ? look[2] : undefined }}
                          >
                            {look ? `${look[0]} ${look[1]}` : "Like"}
                          </button>
                        );
                      })()}
                      {user && (
                        <button
                          type="button"
                          onClick={() => {
                            // ↩ reply: the box says who it answers and starts with @name
                            setReplyTo(isReply ? comments.find((x) => x.id === c.replyTo) || c : c);
                            setText(`@${c.author} `);
                            document.getElementById("blog-comment")?.focus();
                          }}
                          className="font-bold"
                        >
                          Reply
                        </button>
                      )}
                      {mine && !isReply && (
                        <button type="button" onClick={() => pinComment(pinned ? "" : c.id)} className="font-semibold text-[#0E7A62]">
                          {pinned ? "Unpin" : "📌 Pin"}
                        </button>
                      )}
                      {canDel && (
                        <button type="button" onClick={() => removeComment(c)} className="font-semibold text-[#DC2626]/80">
                          Delete
                        </button>
                      )}
                      {/* 👍❤️ 5 — the reactions on this comment, at the end of the row */}
                      {c.likes > 0 && (
                        <span className="ml-auto flex items-center gap-1 pr-1 font-semibold text-[#5B6B8C]">
                          {blogShort(c.likes)}
                          <span className="flex">
                            {Object.entries(c.reactions)
                              .sort((a, b) => b[1] - a[1])
                              .slice(0, 3)
                              .map(([e]) => (
                                <span key={e} className="-mr-0.5 text-[14px] leading-none">{e}</span>
                              ))}
                          </span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                {!isReply && replyCount > 0 && !threadOpen && threadLine}
                {lastOpenReply && threadLine}
                </Fragment>
              );
            })}
          </div>
        </div>
      </article>

      {/* comment box, fixed at the bottom */}
      <div className={`${sheet ? "sticky" : "fixed inset-x-0"} bottom-0 z-30 border-t border-[#EEF2F8] bg-white px-3 pb-[max(10px,env(safe-area-inset-bottom))] pt-2.5`}>
        {replyTo && (
          <div className="mx-auto mb-1.5 flex max-w-2xl items-center justify-between text-[12px] font-semibold text-[#2563EB]">
            <span>↩ Replying to {replyTo.author}</span>
            <button type="button" onClick={() => { setReplyTo(null); setText(""); }} className="text-[#8494B2]">✕</button>
          </div>
        )}
        {user && (() => {
          // 💬 typing "@an…" → people in this Mig (writer, MigMates, commenters), then friends
          const m = text.match(/@([A-Za-z0-9_.\-]{0,20})$/);
          if (!m) return null;
          const q = m[1].toLowerCase();
          const me = (username || "").toLowerCase();
          const inMig = Array.from(new Set([post.author, ...(post.mates || []), ...comments.map((c) => c.author)])).filter((n) => n && n.toLowerCase() !== me);
          const seen = new Set(inMig.map((n) => n.toLowerCase()));
          const pool = [...inMig.map((n) => [n, "in this Mig"] as const), ...myFriends.filter((n) => !seen.has(n.toLowerCase()) && n.toLowerCase() !== me).map((n) => [n, "friend"] as const)];
          const list = pool.filter(([n]) => n.toLowerCase().startsWith(q) && n.toLowerCase() !== q).slice(0, 6);
          if (!list.length) return null;
          return (
            <div className="mx-auto mb-1.5 max-w-2xl overflow-hidden rounded-2xl border border-[#E5EAF5] bg-white shadow-[0_10px_24px_-12px_rgba(11,42,91,.5)]">
              {list.map(([n, why]) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => {
                    setText((t) => t.replace(/@[A-Za-z0-9_.\-]{0,20}$/, `@${n} `));
                    document.getElementById("blog-comment")?.focus();
                  }}
                  className="flex w-full items-center gap-2.5 border-b border-[#F0F1F7] px-3 py-2 text-left last:border-0 hover:bg-[#F4F8FD]"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-full text-[12px] font-bold text-white" style={{ background: colorOf(n) || "#2563EB" }}>
                    {n.slice(0, 1).toUpperCase()}
                  </span>
                  <span className="flex-1 text-[13.5px] font-extrabold text-[#1E1B4B]">@{n}</span>
                  <span className="text-[11px] font-semibold text-[#8A94B0]">{why}</span>
                </button>
              ))}
            </div>
          );
        })()}
        {/* 🖼 the photo waiting to be sent */}
        {cPhotoPreview && (
          <div className="mx-auto mb-2 flex max-w-2xl items-center gap-2.5">
            <span className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={cPhotoPreview} alt="" className="h-[52px] w-[52px] rounded-[10px] object-cover" />
              <button type="button" aria-label="Remove photo" onClick={() => { setCPhoto(""); setCPhotoPreview(""); }} className="absolute -right-1.5 -top-1.5 flex h-[18px] w-[18px] items-center justify-center rounded-full bg-[#111]/80 text-[11px] font-bold text-white">✕</button>
            </span>
            <span className="text-[13px] text-[#5B6B8C]">{cPhotoBusy ? "Uploading photo…" : "1 photo · add a few words (optional)"}</span>
          </div>
        )}
        {/* 🙂 the app's own emotes (same as the room chat); stays open for several */}
        {cEmotes && (
          <div className="mx-auto mb-2 max-w-2xl">
            <EmotePanel
              docked
              onPick={(code) => setText((t) => { const piece = (t && !/\s$/.test(t) ? " " : "") + code + " "; return t.length + piece.length <= 500 ? t + piece : t; })}
              onBackspace={() => setText((t) => removeLastEmoteOrChar(t))}
            />
          </div>
        )}
        <div className="mx-auto flex max-w-2xl items-center gap-2">
          {user ? (
            <>
              {/* (2026-12-01, miglife: my own photo next to the box was removed) */}
              <div className="flex min-w-0 flex-1 items-center rounded-full bg-[#F1F4FA] pl-4 pr-1">
                <input
                  id="blog-comment"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && send()}
                  maxLength={500}
                  placeholder={replyTo ? `Reply to ${replyTo.author}…` : "Write a comment…"}
                  className="h-11 min-w-0 flex-1 bg-transparent text-[14.5px] text-[#0B1B3F] outline-none placeholder:text-[#8C98B3]"
                />
                {/* 🙂 the app's emotes · 🖼 a photo */}
                <button type="button" aria-label="Emotes" onClick={() => setCEmotes((v) => !v)} className="shrink-0 rounded-full p-1.5 text-[19px] leading-none">🙂</button>
                <button type="button" aria-label="Photo" disabled={cPhotoBusy} onClick={() => cPhotoInput.current?.click()} className="shrink-0 rounded-full p-1.5 text-[18px] leading-none disabled:opacity-50">🖼</button>
                <input
                  ref={cPhotoInput}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    e.target.value = "";
                    if (!f || !user) return;
                    setCPhotoPreview(URL.createObjectURL(f));
                    setCPhotoBusy(true);
                    try {
                      setCPhoto(await uploadChatImage(`room_images/blog_${user.uid}`, f));
                    } catch (err) {
                      setCPhotoPreview("");
                      setToast(err instanceof Error ? err.message : "Photo upload failed.");
                    } finally {
                      setCPhotoBusy(false);
                    }
                  }}
                />
                {/* 🎙 a voice comment: tap to record, tap again to send it */}
                <MicButton disabled={sending} onClip={(blob, sec) => void sendVoice(blob, sec)} />
              </div>
              <button
                type="button"
                onClick={send}
                disabled={sending || cPhotoBusy || (!text.trim() && !cPhoto)}
                aria-label="Send"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#1D4ED8] text-[16px] font-bold text-white transition active:scale-95 disabled:bg-[#B9C6E4]"
              >
                {sending ? "…" : "➤"}
              </button>
            </>
          ) : (
            <Link href="/login" className="w-full rounded-full bg-gradient-to-b from-[#3B82F6] to-[#1D4ED8] py-2.5 text-center text-[14px] font-bold text-white">
              Log in to like and comment
            </Link>
          )}
        </div>
      </div>

      {cPhotoView && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black" onClick={() => setCPhotoView(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={cPhotoView} alt="" className="max-h-full max-w-full object-contain" />
        </div>
      )}
      {toast && (
        <div className="fixed bottom-20 left-1/2 z-40 -translate-x-1/2 rounded-full bg-[#0F1D3A]/90 px-4 py-2 text-[13px] font-semibold text-white">{toast}</div>
      )}
    </Shell>
  );
}

function PageFrame({ children }: { children: React.ReactNode }) {
  return <PageShell light>{children}</PageShell>;
}
function SheetFrame({ children }: { children: React.ReactNode }) {
  return <div className="min-h-full bg-[linear-gradient(180deg,#EAF3FF,#F4F0FF)]">{children}</div>;
}

/** The writing: paragraphs, **bold**, @names and ![](photo) lines. */
function BlogBody({ body, mentions }: { body: string; mentions: string[] }) {
  const blocks = body.split(/\n/);
  return (
    <div className="mt-3 text-[15px] leading-[1.65] text-[#253A5E]">
      {blocks.map((line, i) => {
        const img = line.trim().match(/^!\[\]\((https:\/\/[^)\s]+)\)$/);
        if (img)
          return (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={i} src={img[1]} alt="" loading="lazy" className="my-3 w-full rounded-xl object-cover" />
          );
        if (!line.trim()) return <div key={i} className="h-3" />;
        return (
          <p key={i} className="break-words">
            {inline(line, mentions)}
          </p>
        );
      })}
    </div>
  );
}
function inline(line: string, mentions: string[] = []): React.ReactNode[] {
  // **bold** and @mentions (a tagged friend = a soft purple pill)
  return line.split(/(\*\*[^*]+\*\*|@[A-Za-z0-9_.-]{2,30})/g).map((part, i) => {
    if (/^\*\*[^*]+\*\*$/.test(part)) return <b key={i}>{part.slice(2, -2)}</b>;
    if (/^@[A-Za-z0-9_.-]{2,30}$/.test(part))
      return (
        <Link
          key={i}
          href={`/profile/${encodeURIComponent(part.slice(1))}`}
          className={
            mentions.includes(part.slice(1).toLowerCase())
              ? "rounded-md bg-[#EFEAFF] px-1.5 py-[1px] font-bold text-[#4C3FB0]"
              : "font-semibold text-[#2563EB]"
          }
        >
          {part}
        </Link>
      );
    return part;
  });
}

// 💬 a comment's @names in blue, tap → their profile
function commentWithMentions(text: string) {
  return text.split(/(@[A-Za-z0-9_.\-]{2,30})/g).map((part, i) =>
    part.length > 1 && part[0] === "@" && part.toLowerCase() !== "@all" ? (
      <Link key={i} href={`/profile/${encodeURIComponent(part.slice(1))}`} onClick={(e) => e.stopPropagation()} className="font-extrabold text-[#2563EB] hover:underline">
        {part}
      </Link>
    ) : (
      <span key={i}>{part}</span>
    )
  );
}

// 💬 main comments in the chosen order (📌 pinned first), each followed by its replies (oldest first)
function orderComments(list: BlogComment[], sort: "top" | "new" | "old", pinned: string): BlogComment[] {
  const mains = list.filter((c) => !c.replyTo);
  const ids = new Set(mains.map((c) => c.id));
  const replies = new Map<string, BlogComment[]>();
  const orphans: BlogComment[] = [];
  for (const c of list) {
    if (!c.replyTo) continue;
    if (!ids.has(c.replyTo)) orphans.push(c);
    else replies.set(c.replyTo, [...(replies.get(c.replyTo) || []), c]);
  }
  mains.sort((a, b) => {
    if (a.id === pinned) return -1;
    if (b.id === pinned) return 1;
    if (sort === "top") return b.likes - a.likes || (replies.get(b.id)?.length || 0) - (replies.get(a.id)?.length || 0) || a.createdMs - b.createdMs;
    return sort === "new" ? b.createdMs - a.createdMs : a.createdMs - b.createdMs;
  });
  const out: BlogComment[] = [];
  for (const m of mains) out.push(m, ...(replies.get(m.id) || []).sort((a, b) => a.createdMs - b.createdMs));
  return [...out, ...orphans.sort((a, b) => a.createdMs - b.createdMs)];
}

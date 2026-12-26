"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { PRESENCE_HEARTBEAT_MS, roomHref, roomListName } from "../../lib/rooms";
import { touchOpenRooms, useOpenRooms } from "../../lib/openRooms";
import { useOpenChats } from "../../lib/openChats";
import { CallTabPill } from "./CallTabPill";
import { useGlowingRoomTabs } from "../../lib/roomTabGlow";
import { useSession } from "./AppSession";
import { HeaderAuth } from "./AuthControls";
import { MenuPanel } from "./SideMenu";
import { useIsClassic } from "../../lib/uiStyle";
import { isOnSwipeContent, swipeReplyClaim } from "./SwipeToReply";
import {
  SWIPE_BODY,
  clearSwipeStyle,
  dragTo,
  peekHasCopy,
  prepareBeside,
  removePeek,
  showPeek,
  slideAway,
  slideBack,
  swipeEnter,
  swipeState,
} from "./SwipeBody";
import { PillGlyphIcon, PillTabStrip, type PillColors, type PillTabItem } from "./PillTabs";
import { useDarkTheme } from "./SideMenuQ";
import { setRoomsGlow } from "../../lib/roomGlowStore";

// The app's top bar: ☰ menu and the pill tab strip (Lobby, Rooms, the page you
// are on, the open rooms, an open chat) — only the open tab shows its name.
// Signed out: logo + Login.

// Page name shown in the pill, by path.
const PAGE_NAMES: [string, string][] = [
  ["/explore", "Discover"],
  ["/members", "Community"],
  ["/gifts", "Gift Gallery"],
  ["/gift-contest", "Gift Contest"],
  ["/lucky", "Lucky User"],
  ["/style-studio", "Style Studio"],
  ["/supporter-colours", "Supporters Badge"],
  ["/stickers", "Sticker Store"],
  ["/merchant", "miGlife Partner"],
  ["/mentor", "Mentor"],
  ["/leaderboard", "Leader Board"],
  ["/security", "Security PIN"],
  ["/settings", "Settings"],
  ["/friends", "Friends"],
  ["/messages", "Messages"],
  ["/chat/", "Chat"],
  ["/alerts", "Alerts"],
  ["/wallet", "Wallet"],
  ["/profile/edit", "Edit Profile"],
  ["/profile", "Profile"],
];

export function TopBar() {
  // 🌙 must stay the FIRST hook, before any early return (React error #310 otherwise)
  const darkBar = useDarkTheme();
  const pathname = usePathname() || "/";
  const { user, loading, badges } = useSession();
  const [open, setOpen] = useState(false);
  const uid = user?.uid;
  const classic = useIsClassic();

  // Rooms you are in: one tab each, like the app.
  const openRooms = useOpenRooms(uid);
  // 💬 open private chats stay as tabs (like the app) until closed
  const savedChats = useOpenChats(uid);
  const currentRoom = pathname.startsWith("/room/") ? decodeURIComponent(pathname.slice("/room/".length)) : null;
  // 🔦 open room tabs with something new in them glow red ⇄ green
  const glowingRooms = useGlowingRoomTabs(uid, openRooms, currentRoom);
  useEffect(() => setRoomsGlow(glowingRooms.size > 0), [glowingRooms]);

  // Keep the rooms you are in but not looking at fresh (the open room page does its own).
  useEffect(() => {
    if (!uid) return;
    const t = setInterval(() => touchOpenRooms(uid, currentRoom), PRESENCE_HEARTBEAT_MS * 3);
    return () => clearInterval(t);
  }, [uid, currentRoom]);

  // Swipe left / right to move between the tabs, in the order they are shown:
  // Contacts, Rooms, this page's own tab (Alerts, Wallet …), the open rooms,
  // then an open private chat — like the app. (A page tab used to be left out,
  // so on Alerts etc. a swipe did nothing.)
  const router = useRouter();
  const swipeChat = pathname.startsWith("/chat/") ? pathname : null;
  const chatHere = swipeChat ? decodeURIComponent(swipeChat.slice("/chat/".length)) : "";
  const openChats = chatHere && !savedChats.some((f) => f.toLowerCase() === chatHere.toLowerCase()) ? [...savedChats, chatHere] : savedChats;
  const chatHref = (f: string) => `/chat/${encodeURIComponent(f)}`;
  const swipePage =
    !swipeChat && !pathname.startsWith("/room/") && pathname !== "/" && pathname !== "/rooms" && pathname !== "/feed" && PAGE_NAMES.some(([p]) => pathname.startsWith(p))
      ? pathname
      : null;
  const order = [
    // 📰 Feed is the first tab, before Lobby
    ...(uid ? ["/feed"] : []),
    "/",
    // 💬 2026-12-09: the Rooms tab sits right after the Lobby (swipe Lobby ⇄ Rooms)
    ...(uid ? ["/rooms"] : []),
    ...(swipePage ? [swipePage] : []),
    ...openRooms.map((r) => roomHref(r)),
    ...openChats.map(chatHref),
  ];
  const here = currentRoom ? roomHref(currentRoom) : pathname;
  // 2026-12-11: a page you opened (Secret, Settings, Alerts, Wallet …) closes with its ← /
  // Back only — a sideways swipe no longer takes you away from it by accident (like the app).
  const pageOpen = !!swipePage;
  const orderRef = useRef({ order, here, pageOpen });
  orderRef.current = { order, here, pageOpen };
  // The tabs next to this one load ahead, so a swipe opens them at once.
  const orderKey = order.join("|");
  // ⚡ Every open tab is fetched ahead (fully), and again every 4 minutes, so
  // tapping or swiping to any of them opens at once instead of waiting for
  // the server.
  useEffect(() => {
    const all = () => order.forEach((p) => p !== here && router.prefetch(p, { kind: "full" } as Parameters<typeof router.prefetch>[1]));
    const t0 = window.setTimeout(all, 1500);
    const every = window.setInterval(all, 4 * 60_000);
    return () => {
      clearTimeout(t0);
      clearInterval(every);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderKey, here, router]);
  useEffect(() => {
    const i = order.indexOf(here);
    if (i < 0) return;
    [order[i - 1], order[i + 1]].forEach((p) => p && router.prefetch(p));
    // …and the tabs beside this one are made ready while the phone is idle.
    const t = window.setTimeout(() => prepareBeside(order[i - 1], order[i + 1]), 900);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderKey, here, router]);
  useEffect(() => {
    if (!uid) return;
    // The page follows the finger (like the app's pager); let go past a quarter
    // of the screen, or flick, and it slides out while the next tab slides in.
    // Up / down stays the browser's own (touch-action: pan-y in globals.css),
    // so listening here never holds a scroll back.
    type Start = {
      x: number;
      y: number;
      t: number;
      reply: boolean;
      mode: "" | "drag" | "scroll";
      // the finger's recent positions (last ~100 ms), for how fast it was moving when let go
      samples: { x: number; t: number }[];
    };
    // ⚡ smoother swipes (miglife): while a page is being dragged the Glass
    // theme's blur is switched off — re-blurring the whole page every frame
    // was the main stutter on phones.
    const swiping = (on: boolean) => document.documentElement.classList.toggle("is-swiping", on);
    let unswipeTimer = 0;
    let start: Start | null = null;
    let frame = 0;
    let pendingDx = 0;
    const body = () => document.querySelector<HTMLElement>(SWIPE_BODY);
    const neighbour = (dx: number) => {
      const { order, here } = orderRef.current;
      const i = order.indexOf(here);
      if (i < 0) return undefined;
      return order[dx < 0 ? i + 1 : i - 1];
    };
    const paint = () => {
      frame = 0;
      const el = body();
      if (!el || !start || start.mode !== "drag") return;
      const dx = pendingDx;
      // The tab that way right beside the page; no tab that way: the page
      // only gives a little, like the end of the app's pager.
      const next = neighbour(dx);
      if (next) showPeek(el, next, dx < 0 ? 1 : -1);
      else removePeek();
      // no tab that way: a soft rubber band, more give at first, less further out
      dragTo(el, next ? dx : Math.sign(dx) * 60 * (1 - Math.exp(-Math.abs(dx) / 180)));
    };
    const onStart = (e: TouchEvent) => {
      const el = e.target as Element | null;
      // Leave sideways scrollers, text boxes and game tables alone.
      if (e.touches.length !== 1 || el?.closest("input, textarea, select, [data-noswipe], .overflow-x-auto")) {
        start = null;
        return;
      }
      const x = e.touches[0].clientX;
      // The screen edges belong to iPhone's own back / forward swipe.
      if (x < 28 || x > window.innerWidth - 28) {
        start = null;
        return;
      }
      // A right-swipe on someone's message is swipe-to-reply (the room page handles it).
      const replyLine = el?.closest("[data-swipe-reply]");
      const now = performance.now();
      start = {
        x,
        y: e.touches[0].clientY,
        t: Date.now(),
        // On a full-width line only the message itself replies; empty space slides rooms.
        reply: !!replyLine && isOnSwipeContent(replyLine, x, e.touches[0].clientY),
        mode: "",
        samples: [{ x, t: now }],
      };
      swipeState.touchedAt = Date.now();
    };
    const onMove = (e: TouchEvent) => {
      if (!start || start.mode === "scroll" || orderRef.current.pageOpen || orderRef.current.order.indexOf(orderRef.current.here) < 0) return;
      const cx = e.touches[0].clientX;
      const dx = cx - start.x;
      const dy = e.touches[0].clientY - start.y;
      const now = performance.now();
      start.samples.push({ x: cx, t: now });
      while (start.samples.length > 2 && now - start.samples[0].t > 100) start.samples.shift();
      if (!start.mode) {
        if (Math.abs(dx) < 7 && Math.abs(dy) < 7) return;
        // On a message the right drag is swipe-to-reply: the page stays put.
        start.mode = Math.abs(dx) > Math.abs(dy) * 1.3 && !(start.reply && dx > 0) ? "drag" : "scroll";
        if (start.mode === "scroll") return;
        swipeState.dragging = true;
        clearTimeout(unswipeTimer);
        swiping(true);
        const el = body();
        if (el) el.style.willChange = "transform";
        // From where the finger is now: no jump at the start.
        start.x = cx - Math.sign(dx) * 1;
      }
      // One move per screen frame, however many touches the phone sends.
      pendingDx = cx - start.x;
      if (!frame) frame = requestAnimationFrame(paint);
    };
    const onEnd = (e: TouchEvent) => {
      if (!start) return;
      if (frame) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
      const s = start;
      start = null;
      swipeState.dragging = false;
      // the blur comes back once the page has settled
      const unswipe = (ms: number) => {
        clearTimeout(unswipeTimer);
        unswipeTimer = window.setTimeout(() => swiping(false), ms);
      };

      const dx = e.changedTouches[0].clientX - s.x;
      const dy = e.changedTouches[0].clientY - s.y;
      const quick = Date.now() - s.t < 700;
      const el = body();
      const next = neighbour(dx);
      if (s.mode === "drag") {
        // px per ms over the last ~100 ms of the drag (steadier than the last two touches)
        const first = s.samples[0];
        const last = s.samples[s.samples.length - 1];
        const v = performance.now() - last.t > 90 ? 0 : (last.x - first.x) / Math.max(16, last.t - first.t);
        const width = window.innerWidth;
        const flick = Math.abs(v) > 0.3 && Math.sign(v) === Math.sign(dx) && Math.abs(dx) > 20;
        const go = !!next && (Math.abs(dx) > width * 0.25 || flick);
        if (!el) {
          unswipe(300);
          if (go && next) router.push(next);
          return;
        }
        if (go && next) {
          const side = dx < 0 ? 1 : -1;
          const withCopy = peekHasCopy();
          // A faster flick finishes faster, like the app.
          const left = width - Math.abs(dx);
          // ⚡ quicker settle (was 320–460 ms)
          const ms = Math.round(Math.min(340, Math.max(220, left / Math.max(Math.abs(v), 1.4))));
          slideAway(el, side, ms);
          unswipe(ms + 260);
          // No copy of that tab yet: it slides in by itself once it opens.
          if (!withCopy) {
            swipeEnter.dir = side;
            swipeEnter.at = Date.now();
          }
          window.setTimeout(() => {
            router.push(next);
            // Same page kept (nothing new opened)? Put it back.
            window.setTimeout(() => {
              if (el.isConnected) {
                swipeEnter.dir = 0;
                removePeek();
                clearSwipeStyle(el);
              }
            }, 1500);
            // ⚡ the next page starts opening while the slide runs (it used to
            // wait for the slide to end, then open — the swipe felt slow)
          }, withCopy ? Math.round(ms * 0.45) : Math.min(ms, 120));
        } else {
          slideBack(el, 260);
          unswipe(300);
        }
        return;
      }
      // A right drag the message took for reply isn't a room slide; a quick flick it left alone is.
      if (s.reply && dx > 0 && swipeReplyClaim.at >= s.t) return;
      if (orderRef.current.pageOpen) return; // an opened page closes with ← / Back only
      if (!quick || Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 1.8) return;
      if (next) router.push(next);
    };
    // The phone took the touch (a call, the system bar …): page back in place.
    const onCancel = () => {
      const wasDrag = start?.mode === "drag";
      start = null;
      swipeState.dragging = false;
      if (frame) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
      const el = body();
      if (wasDrag && el) slideBack(el, 220);
      clearTimeout(unswipeTimer);
      unswipeTimer = window.setTimeout(() => swiping(false), 260);
    };
    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchmove", onMove, { passive: true });
    window.addEventListener("touchend", onEnd, { passive: true });
    window.addEventListener("touchcancel", onCancel, { passive: true });
    return () => {
      if (frame) cancelAnimationFrame(frame);
      clearTimeout(unswipeTimer);
      swiping(false);
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", onEnd);
      window.removeEventListener("touchcancel", onCancel);
    };
  }, [uid, router]);

  // a new page: is it a chat? (behind a chat the page takes the chat's colour)
  useEffect(() => {
    const check = () => document.documentElement.classList.toggle("chat-page", !!document.querySelector(".h-screen-minus-bar"));
    check();
    const t = window.setTimeout(check, 400);
    return () => window.clearTimeout(t);
  }, [pathname]);

  // The height above the on-screen keyboard (iPhone keeps 100dvh the same when
  // the keyboard opens), for chat pages that size themselves to the screen.
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const root = document.documentElement;
    const set = () => {
      root.style.setProperty("--vvh", `${Math.round(vv.height)}px`);
      // Where the visible part starts: iPhone can slide the view down under the
      // keyboard even when the page itself can't scroll; the page follows it.
      root.style.setProperty("--vvtop", `${Math.max(0, Math.round(vv.offsetTop))}px`);
      // iPhone scrolls the page up under the keyboard; put it back so the top bar stays.
      // Only on the chat pages, which fit the screen; elsewhere let it scroll to the box.
      const chat = !!document.querySelector(".h-screen-minus-bar");
      const kbOpen = vv.height < window.innerHeight - 80;
      root.classList.toggle("kb-lock", chat && kbOpen);
      // behind a chat (seen for a moment while the keyboard slides): the chat's colour
      root.classList.toggle("chat-page", chat);
      if (chat && kbOpen && (window.scrollY !== 0 || vv.offsetTop !== 0)) window.scrollTo(0, 0);
    };
    // iPhone moves the page in steps while the keyboard slides in.
    // FIX (blank sky / half a page for a moment when the keyboard opened): it
    // was only checked a few times (50 … 800 ms), so in between the page sat in
    // the wrong place. Now it follows EVERY frame while the keyboard moves
    // (about 1.2 s), plus the old checks as a last safety.
    let timers: number[] = [];
    let raf = 0;
    let followUntil = 0;
    const follow = () => {
      set();
      raf = performance.now() < followUntil ? requestAnimationFrame(follow) : 0;
    };
    const settle = () => {
      timers.forEach(clearTimeout);
      set();
      followUntil = performance.now() + 1200;
      if (!raf) raf = requestAnimationFrame(follow);
      timers = [300, 800, 1400].map((ms) => window.setTimeout(set, ms));
    };
    set();
    vv.addEventListener("resize", settle);
    vv.addEventListener("scroll", set);
    window.addEventListener("scroll", set, { passive: true });
    window.addEventListener("focusin", settle);
    window.addEventListener("focusout", settle);
    return () => {
      timers.forEach(clearTimeout);
      if (raf) cancelAnimationFrame(raf);
      vv.removeEventListener("resize", settle);
      vv.removeEventListener("scroll", set);
      window.removeEventListener("scroll", set);
      window.removeEventListener("focusin", settle);
      window.removeEventListener("focusout", settle);
      root.classList.remove("kb-lock");
      root.classList.remove("chat-page");
      root.style.removeProperty("--vvh");
      root.style.removeProperty("--vvtop");
    };
  }, []);

  // The real height of the top bar (the Classic one with its tabs is taller), so
  // chat pages that fit the screen leave exactly the rest for the message list.
  useEffect(() => {
    const header = document.querySelector<HTMLElement>("header[data-topbar]");
    if (!header) return;
    const root = document.documentElement;
    const set = () => root.style.setProperty("--topbar-h", `${Math.round(header.getBoundingClientRect().height)}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(header);
    return () => {
      ro.disconnect();
      root.style.removeProperty("--topbar-h");
    };
  }, []);

  // Close the menu when the page changes.
  useEffect(() => setOpen(false), [pathname]);

  if (loading) return <div className="h-[56px]" />;

  if (!user) {
    return (
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-2.5 sm:px-6">
        <Link href="/" className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#2F80ED] to-[#174EA6] text-white">
            <span className="text-lg font-black">M</span>
          </div>
          <span className="text-xl font-black tracking-wide text-[#0B2A5B]">
            MIG<span className="text-[#2F80ED]">life</span>
          </span>
        </Link>
        <HeaderAuth />
      </div>
    );
  }

  const onHome = pathname === "/";
  const onRooms = pathname === "/rooms";
  const pageName = currentRoom ? undefined : PAGE_NAMES.find(([p]) => pathname.startsWith(p))?.[1];
  const chatWith = pathname.startsWith("/chat/") ? decodeURIComponent(pathname.slice("/chat/".length)) : null;

  const menu =
    open &&
    createPortal(
      <div className="fixed inset-0 z-50 lg:hidden" onClick={() => setOpen(false)}>
        <div className="absolute inset-0 bg-black/40" />
        <nav
          className="absolute inset-y-0 left-0 flex w-80 max-w-[82vw] flex-col overflow-y-auto bg-white p-3 text-[#0B2A5B] shadow-2xl pb-safe pt-[max(0.75rem,env(safe-area-inset-top))]"
          onClick={(e) => e.stopPropagation()}
        >
          <MenuPanel />
        </nav>
      </div>,
      document.body
    );

  // ⚡ The tabs, in swipe order (the app's buildPillTabs). Room names are shown
  // without the icon in front of them.
  // 📰 the Feed tab (first): /feed itself, not a writer's ?author= list or a post
  const onFeed = pathname === "/feed";
  const title = currentRoom || chatWith || onHome || onRooms || onFeed ? null : pageName ?? null;
  const pillTabs = (roomsLabel: string): PillTabItem[] => [
    ...(uid ? [{ key: "feed", glyph: "news" as const, label: "Feed", selected: onFeed, href: "/feed" }] : []),
    { key: "home", glyph: "friends", label: "Lobby", selected: onHome, href: "/" },
    // 💬 2026-12-09 (miglife): the chat rooms have their own page now (no longer under the Lobby)
    ...(uid ? [{ key: "rooms", glyph: "chat" as const, label: "Rooms", selected: onRooms, href: "/rooms" }] : []),
    ...(title ? [{ key: "page", glyph: "list" as const, label: title, selected: true }] : []),
    ...openRooms.map((r) => ({
      key: `r_${r}`,
      glyph: "list" as const,
      label: roomListName(r),
      selected: r === currentRoom,
      href: roomHref(r),
      alert: glowingRooms.has(r),
      notranslate: true,
    })),
    ...openChats.map((f) => ({
      key: `c_${f}`,
      glyph: "list" as const,
      label: f,
      selected: !!chatWith && f.toLowerCase() === chatWith.toLowerCase(),
      href: chatHref(f),
      notranslate: true,
    })),
  ];
  // 🔔 something new (alerts / messages / requests): the ☰ glows red ⇄ green —
  // it is always on screen, unlike the Lobby tab that slides away.
  const hasUnread = badges.alerts + badges.messages + badges.requests > 0;

  // 📟 CLASSIC style (Settings › Appearance › App style): ONE orange header
  // with ☰ and the tab bar right inside it — the open tab a white pill with an
  // orange name, the others white icons straight on the orange (like the app).
  if (classic) {
    const colors: PillColors = {
      pillTop: "#FFFFFF",
      pillBottom: "#FFF3E3",
      pillText: "#E06C00",
      idleIcon: "#FFFFFF",
      idleTile: "#F07A00",
      activeIcon: "#E06C00",
    };
    return (
      <>
        <div
          className="flex h-[58px] items-center border-b border-[#C45F00] bg-gradient-to-b from-[#FF9D2E] to-[#F07A00] pl-2 pr-1"
          style={{ boxShadow: "inset 0 1px 0 rgba(255,255,255,0.35)" }}
        >
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label="Menu"
            className="relative mr-2 flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-[10px] border border-white/40 bg-white/20 text-[19px] font-bold text-white lg:hidden"
          >
            <span className={hasUnread ? "pill-alert-blink" : undefined}>☰</span>
          </button>
          <PillTabStrip items={pillTabs("Rooms")} colors={colors} className="min-w-0 flex-1" />
          <CallTabPill />
        </div>
        {menu}
      </>
    );
  }

  // ✨ MODERN: a blue → violet bar (the Home profile card's colours), a round
  // ☰ button, and white icons with the open tab as a white pill, its name blue.
  // 🎨 Modern Light / Dark: one flat brand blue (same as the app's top bar)
  // 🍑 2026-12-08 (like the app): the Peach light bar is orange, the open tab's name green
  // 🍑 C "Light Peach" (miglife 2026-12-10, like the app): a light peach bar with brown icons
  // (dark mode keeps its black bar and white icons). darkBar is read at the top of TopBar.
  const barInk = darkBar ? "#FFFFFF" : "#5A2A0C";
  const colors: PillColors = {
    pillTop: "#FFFFFF",
    pillBottom: "#FFFFFF",
    pillText: "#1E6E54",
    idleIcon: barInk,
    idleTile: darkBar ? "#C85A10" : "#FFCFAA",
    activeIcon: "#1E6E54",
  };
  return (
    <>
      <div className="topbar-6d-wrap">
      <div
        className="topbar-6d flex items-center px-2 py-1.5 sm:px-4"
        style={{ background: "linear-gradient(90deg,#FFD9BC,#FFC59A)" }}
      >
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Menu"
          className={`glass-shine btn-6d mr-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border lg:hidden ${
            darkBar ? "border-white/35 bg-white/[0.18]" : "border-[#5A2A0C]/20 bg-white/60"
          } ${hasUnread ? "pill-alert-blink" : darkBar ? "text-white" : "text-[#5A2A0C]"}`}
        >
          <PillGlyphIcon glyph="menu" selected={false} tile="#FFFFFF" />
        </button>
        <PillTabStrip items={pillTabs("Chat Rooms")} colors={colors} className="min-w-0 flex-1" />
        {/* 📞 a put-away call: the green tab brings it back */}
        <CallTabPill />
        {/* No 🔔 / বাংলা here, like the app (alerts: the ☰ glows; language: Settings). */}
      </div>
      </div>

      {/* Side menu — in <body>, so nothing in the header can box it in */}
      {menu}
    </>
  );
}

"use client";

// 🌙 The bottom menu of the Night design (the app's NightNav.kt): Home · Rooms · Chats · Me.
// Only on the four tab pages (Chats and Friends are one tab); gone while typing.
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "../AppSession";
import { useRoomsGlow } from "../../../lib/roomGlowStore";
import { NightIcon } from "./parts";

const TABS = [
  { key: "home", href: "/feed", icon: "home", label: "Home", paths: ["/feed"] },
  { key: "rooms", href: "/rooms", icon: "room", label: "Rooms", paths: ["/rooms"] },
  { key: "chats", href: "/messages", icon: "chat", label: "Chats", paths: ["/messages", "/friends", "/"] },
  { key: "me", href: "/me", icon: "me", label: "Me", paths: ["/me"] },
] as const;

export function NightNav() {
  const pathname = usePathname() || "/";
  const { user, badges } = useSession();
  const roomsGlow = useRoomsGlow();
  const [typing, setTyping] = useState(false);
  const current = TABS.find((t) => (t.paths as readonly string[]).includes(pathname));
  const shown = !!user && !!current;

  useEffect(() => {
    document.documentElement.classList.toggle("has-night-nav", shown);
    return () => document.documentElement.classList.remove("has-night-nav");
  }, [shown]);
  // typing on a phone: the menu makes room for the keyboard
  useEffect(() => {
    const check = () => {
      const el = document.activeElement as HTMLElement | null;
      const text = !!el && (el.tagName === "TEXTAREA" || (el.tagName === "INPUT" && !/^(checkbox|radio|button|file|range)$/.test((el as HTMLInputElement).type)) || el.isContentEditable);
      setTyping(text && window.matchMedia("(pointer: coarse)").matches);
    };
    const later = () => window.setTimeout(check, 50);
    window.addEventListener("focusin", check);
    window.addEventListener("focusout", later);
    return () => {
      window.removeEventListener("focusin", check);
      window.removeEventListener("focusout", later);
    };
  }, []);

  if (!shown || typing) return null;
  return (
    <nav className="nt fixed inset-x-0 bottom-0 z-40 mx-auto w-full max-w-[480px] px-3.5 pb-[max(12px,env(safe-area-inset-bottom))]">
      <div className="flex items-center justify-between rounded-full border border-[var(--nt-line)] bg-[var(--nt-surface)] p-[7px] shadow-[0_8px_24px_#100C2A55]">
        {TABS.map((t) => {
          const on = t.key === current.key;
          const dot = (t.key === "chats" && badges.messages + badges.requests > 0) || (t.key === "rooms" && roomsGlow.size > 0) || (t.key === "me" && badges.emails > 0);
          return (
            <Link
              key={t.key}
              href={t.href}
              aria-label={t.label}
              aria-current={on ? "page" : undefined}
              onClick={() => on && pathname === t.href && window.scrollTo({ top: 0, behavior: "smooth" })}
              data-nodark=""
              className={`relative flex h-[50px] items-center gap-[9px] rounded-full transition-all ${
                on ? "bg-gradient-to-r from-[#3D7BFF] to-[#8B5CFF] px-5 text-white" : "px-[17px] text-[var(--nt-muted)]"
              }`}
            >
              <span className="relative">
                <NightIcon name={t.icon} size={23} />
                {dot && <span className="absolute -right-1 -top-1 h-[11px] w-[11px] rounded-full border-[1.5px] border-[var(--nt-surface)] bg-[#FF7A1A]" />}
              </span>
              {on && <span className="text-[15px] font-semibold">{t.label}</span>}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

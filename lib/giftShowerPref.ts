"use client";

import { useEffect, useState } from "react";

// 🎁 "Hide Gift Showers" (room ⋮ menu): a Gift Shower line is not shown in this
// browser's chat. One setting for every room, kept in this browser only.
// The gift itself still happens — only the line is hidden.

const KEY = "migwith.hideGiftShower";
const EVENT = "migwith-hide-gift-shower";

// 🍎 2026-12-11 BUG FIX (iPhone): when Safari does not let the page save (Private /
// Lockdown mode, blocked site data) the switch read back "off" every time, so tapping
// "Hide Gift Showers" did nothing. The setting now lives in memory first; saving it in
// the browser is only so it is remembered next time.
let memo: boolean | null = null;

function readHideGiftShower(): boolean {
  if (memo !== null) return memo;
  try {
    memo = localStorage.getItem(KEY) === "1";
  } catch {
    memo = false;
  }
  return memo;
}

export function toggleHideGiftShower() {
  const next = !readHideGiftShower();
  memo = next;
  try {
    localStorage.setItem(KEY, next ? "1" : "0");
  } catch {
    // storage blocked — the setting still works until the page is reloaded
  }
  window.dispatchEvent(new Event(EVENT));
}

export function useHideGiftShower(): boolean {
  const [hide, setHide] = useState(false);
  useEffect(() => {
    const load = () => setHide(readHideGiftShower());
    load();
    // another tab changed it: read the saved value again
    const fromOtherTab = (e: StorageEvent) => {
      if (e.key !== KEY) return;
      memo = e.newValue === "1";
      load();
    };
    window.addEventListener(EVENT, load);
    window.addEventListener("storage", fromOtherTab);
    return () => {
      window.removeEventListener(EVENT, load);
      window.removeEventListener("storage", fromOtherTab);
    };
  }, []);
  return hide;
}

/** Is this chat line a Gift Shower line (the one the sender's shower posts)? */
export function isGiftShowerLine(text: string): boolean {
  return text.includes("GIFT SHOWER");
}

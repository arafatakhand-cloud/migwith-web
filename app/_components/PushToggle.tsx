"use client";

import { useEffect, useState } from "react";
import { pushStatus, turnPushOff, turnPushOn, type PushStatus } from "../../lib/push";
import { NightIcon, NIGHT_PRIMARY, NIGHT_SECONDARY } from "./night/parts";

/* "Notifications on this device" card (Alerts page). */
export function PushToggle() {
  const [status, setStatus] = useState<PushStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    pushStatus().then(setStatus);
  }, []);

  if (status === null || status === "unsupported") return null;

  const toggle = async () => {
    setBusy(true);
    setError("");
    try {
      if (status === "on") await turnPushOff();
      else await turnPushOn();
    } catch (err: any) {
      setError(err?.message || "Something went wrong. Please try again.");
    } finally {
      setStatus(await pushStatus());
      setBusy(false);
    }
  };

  return (
    <div className="mt-3 rounded-[22px] border border-[var(--nt-line)] bg-[var(--nt-surface)] p-3.5 text-[var(--nt-ink)]">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--nt-raise)]">
          <NightIcon name={status === "on" ? "bell" : "bellOff"} size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[14.5px] font-semibold">{status === "on" ? "Notifications are on" : "Get notifications on this device"}</p>
          <p className="text-[12.5px] leading-4 text-[var(--nt-muted)]">
            {status === "ios-install"
              ? "On iPhone, first add miGlife to your Home Screen (Share → Add to Home Screen), then open it from there."
              : status === "blocked"
                ? "Notifications are blocked. Allow them for this site in your browser settings."
                : "Messages, gifts, friend requests and invites — even when miGlife is closed."}
          </p>
        </div>
        {(status === "on" || status === "off") && (
          <button type="button" onClick={toggle} disabled={busy} className={`${status === "on" ? NIGHT_SECONDARY : NIGHT_PRIMARY} h-9 px-4 text-[13.5px]`}>
            {busy ? "Please wait…" : status === "on" ? "Turn off" : "Turn on"}
          </button>
        )}
      </div>
      {error && <p className="mt-2 text-[12.5px] text-[var(--nt-error)]">{error}</p>}
    </div>
  );
}

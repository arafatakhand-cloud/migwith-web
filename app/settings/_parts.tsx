"use client";

// 🌙 The pieces of Settings, like the app's NightSettings.kt: groups in one card,
// rows with a line icon, switches. page.tsx keeps every setting; this file only draws.
import Link from "next/link";
import { CHAT_TEXT_MAX, CHAT_TEXT_MIN, setChatTextSize, useChatTextSize } from "../../lib/chatTextSize";
import { setThemeMode, useThemeMode, type ThemeMode } from "../../lib/theme";
import { NightIcon } from "../_components/night/parts";
import { NightToggle } from "../_components/night/Auth";
import type { NightIconName } from "../../lib/nightIcons";

/** A small title and one card with the rows in it. */
export function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <p className="mb-2 px-1.5 text-[14px] font-semibold text-[var(--nt-muted)]">{title}</p>
      <div className="overflow-hidden rounded-[24px] border border-[var(--nt-line)] bg-[var(--nt-surface)]">{children}</div>
    </section>
  );
}

export function Row({
  icon,
  tint,
  title,
  subtitle,
  value,
  right,
  href,
  onClick,
}: {
  icon: NightIconName;
  tint: string;
  title: string;
  subtitle?: string;
  value?: string;
  right?: React.ReactNode;
  href?: string;
  onClick?: () => void;
}) {
  const body = (
    <>
      <span className="nt-tile flex h-[37px] w-[37px] shrink-0 items-center justify-center rounded-xl" style={{ "--tint": tint } as React.CSSProperties}>
        <NightIcon name={icon} size={18} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15.5px] font-semibold text-[var(--nt-ink)]">{title}</span>
        {subtitle && <span className="line-clamp-2 text-[13px] leading-[17px] text-[var(--nt-muted)]">{subtitle}</span>}
      </span>
      {right ?? (
        <span className="flex shrink-0 items-center gap-[5px] text-[var(--nt-muted)]">
          {value && <span className="text-[14px] font-medium text-[var(--nt-soft)]">{value}</span>}
          <NightIcon name="chevron" size={18} />
        </span>
      )}
    </>
  );
  // the line above a row starts after the icon; the first row has none
  const cls =
    "relative flex min-h-[62px] w-full items-center gap-3.5 px-[15px] py-[9px] text-left before:absolute before:left-[66px] before:right-0 before:top-0 before:h-px before:bg-[var(--nt-line)] first:before:hidden";
  if (href) return <Link href={href} className={cls}>{body}</Link>;
  if (onClick) return <button type="button" onClick={onClick} className={cls}>{body}</button>;
  return <div className={cls}>{body}</div>;
}

export function Switch({ on, onChange, disabled, label }: { on: boolean; onChange: (v: boolean) => void; disabled?: boolean; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={() => onChange(!on)} className="flex shrink-0 rounded-full py-1.5 disabled:opacity-50">
      <NightToggle on={on} />
    </button>
  );
}

// 🔠 Room text size inside the Appearance group: A− · size · A+ (saved in this browser).
export function TextSizeRow() {
  const size = useChatTextSize();
  const step = (d: number) => setChatTextSize(Math.min(CHAT_TEXT_MAX, Math.max(CHAT_TEXT_MIN, size + d)));
  const key = "flex h-[34px] w-[34px] items-center justify-center rounded-full bg-[var(--nt-raise)] font-semibold text-[var(--nt-ink)] disabled:opacity-45";
  return (
    <Row
      icon="type"
      tint="#2C5FD6"
      title="Room text size"
      subtitle="How big chat text is in rooms"
      right={
        <span className="flex shrink-0 items-center">
          <button type="button" aria-label="Smaller text" disabled={size <= CHAT_TEXT_MIN} onClick={() => step(-1)} className={`${key} text-[12.5px]`}>
            A−
          </button>
          <span className="w-8 text-center text-[15px] font-semibold">{size}</span>
          <button type="button" aria-label="Bigger text" disabled={size >= CHAT_TEXT_MAX} onClick={() => step(1)} className={`${key} text-[15px]`}>
            A+
          </button>
        </span>
      }
    />
  );
}

// 🎨 Theme: Light / Dark / Auto.
export function AppModeCard() {
  const mode = useThemeMode();
  const opts: [ThemeMode, NightIconName, string][] = [
    ["light", "sun", "Light"],
    ["dark", "moon", "Dark"],
    ["auto", "phone", "Auto"],
  ];
  return (
    <Group title="Theme">
      <div className="p-3.5">
        <div className="flex gap-2.5">
          {opts.map(([id, icon, label]) => {
            const on = mode === id;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={on}
                onClick={() => setThemeMode(id)}
                className={`flex flex-1 flex-col items-center rounded-[18px] py-[13px] ${
                  on ? "border-2 border-[#3D7BFF] bg-[#3D7BFF]/10 text-[var(--nt-ink)]" : "border border-[var(--nt-line)] bg-[var(--nt-raise)] text-[var(--nt-soft)]"
                }`}
              >
                <NightIcon name={icon} size={22} className={on ? "text-[var(--nt-link)]" : ""} />
                <span className="mt-1.5 text-[14px] font-semibold">{label}</span>
              </button>
            );
          })}
        </div>
        <p className="ml-0.5 mt-2.5 text-[13px] text-[var(--nt-muted)]">Auto follows your phone&apos;s light or dark setting</p>
      </div>
    </Group>
  );
}

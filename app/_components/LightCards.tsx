"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { BackButton } from "./BackButton";
import { flipMegaphone } from "./Megaphone";
import { ClassicListRow, ClassicSectionBar, ClassicTitleBar } from "./Classic";
import { useIsClassic } from "../../lib/uiStyle";

// Pieces shared by the app-style light pages (Explore, Members, Gift Shops).

export function PageTitle({
  title,
  subtitle,
  icon,
  backHref,
  onBack,
}: {
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  backHref?: string;
  /** a back that stays on the page (a list inside it, say) */
  onBack?: () => void;
}) {
  const router = useRouter();
  const classic = useIsClassic();
  // backHref: always go to that page (like the app's fixed back), so two pages
  // can't send you back and forth through the browser history.
  const back = () => (onBack ? onBack() : backHref ? router.push(backHref) : window.history.length > 1 ? router.back() : router.push("/"));
  if (classic)
    return (
      <div className="-mx-3 mb-2 sm:-mx-6">
        <ClassicTitleBar
          title={
            <>
              {icon && <span className="mr-1">{flipMegaphone(icon)}</span>}
              {title}
            </>
          }
          subtitle={subtitle ? subtitle.toLowerCase().replace(/^./, (c) => c.toUpperCase()) : undefined}
          onBack={back}
        />
      </div>
    );
  // 🌙 like the app's NightHead: the round back button, then the title
  return (
    <div className="flex items-center gap-[13px] pb-3.5 pt-2.5">
      <BackButton onClick={back} />
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-[26px] font-extrabold leading-tight tracking-tight">{title}</h1>
        {subtitle && <p className="truncate text-[13px] text-[var(--nt-muted)]">{subtitle}</p>}
      </div>
    </div>
  );
}

export function SectionLabel({ children }: { children: React.ReactNode }) {
  const classic = useIsClassic();
  if (classic) return <ClassicSectionBar>{flipMegaphone(children)}</ClassicSectionBar>;
  return (
    <p className="mb-2 mt-4 border-l-4 border-[#2F80ED] pl-2 text-xs font-bold uppercase tracking-widest text-[#35507E]">
      {flipMegaphone(children)}
    </p>
  );
}

// A pastel card: coloured icon box, title and subtitle, round › on the right.
export function PastelCard({
  icon,
  title,
  subtitle,
  color,
  href,
  onClick,
  note,
  right,
  quiet = false,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  color: string;
  href?: string;
  onClick?: () => void;
  note?: string;
  /** Replaces the › on the right (a switch, say). */
  right?: React.ReactNode;
  /** Less colour: silver icon tile and arrow, silver layer under the card (only the emoji is coloured). */
  quiet?: boolean;
}) {
  const classic = useIsClassic();
  if (classic)
    return (
      <ClassicListRow
        icon={icon}
        title={title}
        subtitle={subtitle}
        color={color}
        href={href}
        onClick={onClick}
        right={right ?? (note ? <span className="shrink-0 text-[10px] font-bold text-[#8A97A8]">{note}</span> : undefined)}
      />
    );
  const body = (
    <>
      {/* 🎨 no icon before the name (miglife) */}
      <span className="min-w-0 flex-1">
        <span className="block truncate font-bold text-[#0B2A5B]">{title}</span>
        <span className="block truncate text-xs text-[#6B7A99]">{subtitle}</span>
      </span>
      {right ? (
        right
      ) : note ? (
        <span className="shrink-0 rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-bold text-[#6B7A99]">{note}</span>
      ) : (
        <span className="shrink-0 text-xl leading-none text-[#A9B4C2]">›</span>
      )}
    </>
  );
  // 🎨 Modern Light / Dark: a flat card — plain surface, thin border, no 3D / 6D
  const cls = "flex w-full items-center gap-3 rounded-[18px] border px-3 py-3 text-left transition";
  const style = { background: "var(--card-surface, #ffffff)", borderColor: "var(--card-line, #E3E8F2)" };
  // A `right` with nothing to open (a switch, say) stays a plain row; with an
  // href / onClick the whole card still opens it (Discover's LIVE, Play Zone).
  if (right && !href && !onClick)
    return (
      <div className={cls} style={style}>
        {body}
      </div>
    );
  if (href)
    return (
      <Link href={href} className={`${cls} hover:brightness-[0.98]`} style={style}>
        {body}
      </Link>
    );
  return (
    <button type="button" onClick={onClick} disabled={!onClick} className={`${cls} ${onClick ? "" : "opacity-70"}`} style={style}>
      {body}
    </button>
  );
}

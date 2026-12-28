"use client";

// 🎬 "MigClips for you" — the row on Home after the second Mig (the app's NightClipsRail).
import { useEffect, useState } from "react";
import { httpsCallable } from "../../../lib/functions";
import { functions } from "../../../lib/firebase";
import { toBlogPost, type BlogPost } from "../../../lib/feed";
import { NightIcon } from "./parts";

const reelsCall = httpsCallable<{ limit: number }, { posts?: { id: string; data: Record<string, unknown> }[] }>(functions, "blogReels");
const COLORS = [["#3D7BFF", "#6A3DE0"], ["#FF9A3D", "#E8457D"], ["#17B890", "#2374D6"], ["#9B5CFF", "#E34FA6"]];
// read again after 10 minutes
let kept: { at: number; list: BlogPost[] } = { at: 0, list: [] };

export function NightClips({ onOpen, hidden }: { onOpen: (id: string) => void; hidden: Set<string> }) {
  const [list, setList] = useState<BlogPost[]>(kept.list);
  useEffect(() => {
    if (kept.list.length && Date.now() - kept.at < 600_000) return;
    let gone = false;
    reelsCall({ limit: 16 })
      .then(({ data }) => {
        const got = (data?.posts || []).map((x) => toBlogPost(x.id, x.data)).filter((p) => p.video && !p.privacy);
        // the ones with a picture first
        const next = [...got].sort((a, b) => Number(!a.cover && !a.thumb) - Number(!b.cover && !b.thumb)).slice(0, 10);
        kept = { at: Date.now(), list: next };
        if (!gone) setList(next);
      })
      .catch(() => {});
    return () => {
      gone = true;
    };
  }, []);

  const clips = list.filter((c) => !hidden.has(c.author.toLowerCase()));
  if (!clips.length) return null;
  return (
    <section className="pb-1 pt-1">
      <div className="flex items-center gap-[9px]">
        <NightIcon name="video" size={21} />
        <h2 className="nt-display flex-1 text-[21px] font-bold">MigClips for you</h2>
        <button type="button" onClick={() => onOpen("")} className="px-1.5 py-1 text-[14px] font-medium text-[var(--nt-soft)]">
          See all
        </button>
      </div>
      <div className="no-scrollbar -mx-4 mt-[11px] flex gap-2.5 overflow-x-auto px-4" data-noswipe="">
        {clips.map((c, i) => {
          const pic = c.thumb || c.cover;
          const words = (c.title || c.excerpt || "").replace(/\s+/g, " ").trim() || c.author;
          return (
            <button
              key={c.id}
              type="button"
              data-nodark=""
              onClick={() => onOpen(c.id)}
              className="relative h-[178px] w-[120px] shrink-0 overflow-hidden rounded-[20px] text-left"
              style={{ background: `linear-gradient(160deg, ${COLORS[i % 4][0]}, ${COLORS[i % 4][1]})` }}
            >
              {pic && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={pic} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
              )}
              <span className="absolute inset-x-0 bottom-0 h-[86px] bg-gradient-to-b from-transparent to-black/70" />
              <span className="absolute left-2.5 top-2.5 flex h-[29px] w-[29px] items-center justify-center rounded-full bg-black/40 text-white">
                <NightIcon name="play" size={13} fill />
              </span>
              <span data-notranslate className="absolute inset-x-[11px] bottom-[11px] line-clamp-2 text-[13.5px] font-semibold leading-[17px] text-white">
                {words}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

"use client";

import { useEffect, useRef } from "react";

/*
 * 🔭 3D Look-around for Feed photos (miglife 2026-12-03), same as the app (Photo3D in
 * Pano360.kt). The writer turns it on with the 🔭 3D button (the Mig's fx3d).
 *
 * The photo is shown a little bigger than its frame and gently tilted in 3D:
 *  - drag sideways on a one-photo Mig to look around it (up / down still scrolls the Feed)
 *  - tilting the phone moves it too (the view slowly re-centres to how the phone is held)
 *  - when nobody touches it, it sways slowly by itself
 * One animation loop drives every photo on the screen; photos off the screen are skipped.
 */

type Item = { el: HTMLElement; pan: number; touched: boolean; phase: number; visible: boolean };
const items = new Set<Item>();
let raf = 0;
// 📱 the phone's tilt, -1…1, measured from a baseline that slowly follows how it is held
const tilt = { x: 0, y: 0, bx: NaN, by: NaN, on: false };

function onOrient(e: DeviceOrientationEvent) {
  if (e.beta == null || e.gamma == null) return;
  if (Number.isNaN(tilt.bx)) {
    tilt.bx = e.gamma;
    tilt.by = e.beta;
  }
  tilt.bx += (e.gamma - tilt.bx) * 0.02;
  tilt.by += (e.beta - tilt.by) * 0.02;
  tilt.x = Math.max(-1, Math.min(1, (e.gamma - tilt.bx) / 12));
  tilt.y = Math.max(-1, Math.min(1, (e.beta - tilt.by) / 12));
}

function loop(now: number) {
  raf = items.size ? requestAnimationFrame(loop) : 0;
  const t = now / 1000;
  for (const it of items) {
    if (!it.visible) continue;
    const sway = it.touched ? 0 : Math.sin(t * 0.8 + it.phase);
    const sx = Math.max(-1, Math.min(1, it.pan + sway * 0.55 + tilt.x));
    const sy = Math.max(-1, Math.min(1, (it.touched ? 0 : Math.sin(t * 0.55 + it.phase) * 0.2) + tilt.y));
    it.el.style.transform = `translate3d(${(-sx * 12).toFixed(2)}%, ${(-sy * 10).toFixed(2)}%, 0) scale(1.36) rotateY(${(sx * 8).toFixed(2)}deg) rotateX(${(-sy * 6).toFixed(2)}deg)`;
  }
}

function add(it: Item) {
  items.add(it);
  if (!tilt.on && typeof window !== "undefined") {
    tilt.on = true;
    window.addEventListener("deviceorientation", onOrient);
  }
  if (!raf) raf = requestAnimationFrame(loop);
}
function remove(it: Item) {
  items.delete(it);
  if (!items.size && tilt.on) {
    tilt.on = false;
    tilt.bx = tilt.by = NaN;
    window.removeEventListener("deviceorientation", onOrient);
  }
}

export default function Photo3D(props: { children: React.ReactNode; drag?: boolean; badge?: boolean; className?: string; on?: boolean }) {
  // 🔭 only Migs whose writer tapped 3D (on = false → the plain photo)
  if (props.on === false) return <div className={props.className}>{props.children}</div>;
  return <Photo3DOn {...props} />;
}

function Photo3DOn({ children, drag = true, badge = true, className = "" }: { children: React.ReactNode; drag?: boolean; badge?: boolean; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const moved = useRef(false);

  useEffect(() => {
    const el = inner.current;
    const wrap = box.current;
    if (!el || !wrap) return;
    // people who asked their phone for less motion get the plain photo
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const it: Item = { el, pan: 0, touched: false, phase: Math.random() * 6.28, visible: true };
    add(it);
    const io = typeof IntersectionObserver !== "undefined" ? new IntersectionObserver(([e]) => (it.visible = e.isIntersecting)) : null;
    io?.observe(wrap);
    // 👆 sideways drag = look around (up / down is left to the Feed's scroll)
    let start: { x: number; y: number; pan: number } | null = null;
    let sideways = false;
    const down = (e: PointerEvent) => {
      if (!drag) return;
      start = { x: e.clientX, y: e.clientY, pan: it.pan };
      sideways = false;
      moved.current = false;
    };
    const move = (e: PointerEvent) => {
      if (!start) return;
      const dx = e.clientX - start.x;
      const dy = e.clientY - start.y;
      if (!sideways) {
        if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) return void (start = null);
        if (Math.abs(dx) < 8) return;
        sideways = true;
        moved.current = true;
        it.touched = true;
      }
      it.pan = Math.max(-1, Math.min(1, start.pan - (dx / Math.max(1, wrap.clientWidth)) * 2.2));
    };
    const up = () => (start = null);
    wrap.addEventListener("pointerdown", down);
    wrap.addEventListener("pointermove", move);
    wrap.addEventListener("pointerup", up);
    wrap.addEventListener("pointercancel", up);
    return () => {
      remove(it);
      io?.disconnect();
      wrap.removeEventListener("pointerdown", down);
      wrap.removeEventListener("pointermove", move);
      wrap.removeEventListener("pointerup", up);
      wrap.removeEventListener("pointercancel", up);
    };
  }, [drag]);

  return (
    <div
      ref={box}
      className={`relative overflow-hidden ${className}`}
      style={{ perspective: "900px", touchAction: drag ? "pan-y" : undefined }}
      // a drag is not a tap: it must not open the photo
      onClickCapture={(e) => {
        if (moved.current) {
          e.stopPropagation();
          e.preventDefault();
          moved.current = false;
        }
      }}
    >
      <div ref={inner} className="h-full w-full" style={{ willChange: "transform", transform: "scale(1.36)" }}>
        {children}
      </div>
      {badge && <span className="pointer-events-none absolute left-2.5 top-2.5 rounded-full bg-black/50 px-2.5 py-1 text-[11.5px] font-bold text-white">🔭 3D</span>}
    </div>
  );
}

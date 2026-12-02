"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

/*
 * 🌐 360° photo viewer (miglife 2026-12-02), same as the app (Pano360.kt).
 *
 * The photo is an equirectangular panorama (a phone's Photo Sphere / a 360° camera,
 * 2:1). It is drawn with a tiny WebGL shader: for every pixel the direction you look
 * at is turned into a spot on the photo. Wider panoramas (a phone "Panorama", 4:1 …)
 * work too: they only cover a band around the horizon, the rest stays dark.
 *
 *  - drag = look around · two fingers / mouse wheel = zoom
 *  - 📱 Gyro = turn the phone to look around (asks for motion permission on iPhone)
 *  - 🔄 Auto = turns slowly by itself until you touch it
 */

const VERT = `attribute vec2 aPos; varying vec2 vUv; void main(){ vUv = aPos; gl_Position = vec4(aPos, 0.0, 1.0); }`;
const FRAG = `precision highp float;
uniform sampler2D uTex; uniform float uYaw; uniform float uPitch; uniform float uFov; uniform float uAspect; uniform float uVSpan;
varying vec2 vUv;
void main(){
  float t = tan(uFov * 0.5);
  vec3 d = normalize(vec3(vUv.x * t * uAspect, vUv.y * t, -1.0));
  float cp = cos(uPitch), sp = sin(uPitch);
  d = vec3(d.x, d.y * cp + d.z * sp, -d.y * sp + d.z * cp);
  float cy = cos(uYaw), sy = sin(uYaw);
  d = vec3(d.x * cy - d.z * sy, d.y, d.x * sy + d.z * cy);
  float lon = atan(d.x, -d.z);
  float lat = asin(clamp(d.y, -1.0, 1.0));
  float v = 0.5 - lat / uVSpan;
  if (v < 0.0 || v > 1.0) { gl_FragColor = vec4(0.06, 0.07, 0.08, 1.0); return; }
  gl_FragColor = texture2D(uTex, vec2(fract(lon / 6.2831853 + 0.5), v));
}`;

/** Does this photo file say it is a 360° photo? (Photo Sphere XMP, or a 2:1 shape and big) */
export async function isPanoFile(file: File): Promise<boolean> {
  try {
    const head = await file.slice(0, 256 * 1024).text();
    if (/GPano:ProjectionType\s*=\s*["']equirectangular|<GPano:ProjectionType>equirectangular|UsePanoramaViewer\s*=\s*["']True/i.test(head)) return true;
    const bmp = await createImageBitmap(file);
    const r = bmp.width / bmp.height;
    const big = bmp.width >= 3000;
    bmp.close();
    return big && r > 1.95 && r < 2.05;
  } catch {
    return false;
  }
}

type Props = {
  src: string;
  /** the direction it starts at, 0–359° */
  yaw?: number;
  className?: string;
  /** small card in the Feed (hint + ⛶) or the full screen viewer (Gyro · Zoom · Auto) */
  mode?: "card" | "full";
  onFull?: () => void;
  /** the writer moves the start direction (the writer's preview) */
  onYaw?: (deg: number) => void;
};

export default function Pano360({ src, yaw = 0, className = "", mode = "card", onFull, onYaw }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const view = useRef({ yaw: (yaw * Math.PI) / 180, pitch: 0, fov: mode === "full" ? 1.4 : 1.25 });
  const [state, setState] = useState<"loading" | "ok" | "error">("loading");
  const [auto, setAuto] = useState(mode === "card");
  const [gyro, setGyro] = useState(false);
  const [hint, setHint] = useState(true);
  const [heading, setHeading] = useState(yaw);
  const autoRef = useRef(auto);
  autoRef.current = auto;
  const onYawRef = useRef(onYaw);
  onYawRef.current = onYaw;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext("webgl", { antialias: false, preserveDrawingBuffer: false });
    if (!gl) {
      setState("error");
      return;
    }
    const sh = (type: number, code: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, code);
      gl.compileShader(s);
      return s;
    };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      setState("error");
      return;
    }
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(prog, "aPos");
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
    const u = (n: string) => gl.getUniformLocation(prog, n);
    const uYaw = u("uYaw"), uPitch = u("uPitch"), uFov = u("uFov"), uAspect = u("uAspect"), uVSpan = u("uVSpan");
    let vSpan = Math.PI;
    let ready = false;
    let raf = 0;
    let alive = true;

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      if (!alive) return;
      // the GPU may not take a very wide photo: shrink it to what it can hold
      const max = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE) as number, 8192);
      let source: TexImageSource = img;
      if (img.naturalWidth > max) {
        const c = document.createElement("canvas");
        c.width = max;
        c.height = Math.round((img.naturalHeight * max) / img.naturalWidth);
        c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
        source = c;
      }
      vSpan = Math.min(Math.PI, (2 * Math.PI * img.naturalHeight) / img.naturalWidth);
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      try {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source);
      } catch {
        // the photo's server did not allow it (CORS): show it as a normal photo
        setState("error");
        return;
      }
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      ready = true;
      setState("ok");
    };
    img.onerror = () => alive && setState("error");
    img.src = src;

    let last = performance.now();
    let shownHeading = -1;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const v = view.current;
      if (autoRef.current) v.yaw += dt * 0.18;
      // keep the view inside the photo (a narrow panorama can't look straight up)
      const maxPitch = Math.max(0, vSpan / 2 - v.fov / 2);
      v.pitch = Math.max(-maxPitch, Math.min(maxPitch, v.pitch));
      const w = Math.round(canvas.clientWidth * Math.min(2, devicePixelRatio || 1));
      const h = Math.round(canvas.clientHeight * Math.min(2, devicePixelRatio || 1));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      if (!ready || !w || !h) return;
      gl.viewport(0, 0, w, h);
      gl.uniform1f(uYaw, v.yaw);
      gl.uniform1f(uPitch, v.pitch);
      gl.uniform1f(uFov, v.fov);
      gl.uniform1f(uAspect, w / h);
      gl.uniform1f(uVSpan, vSpan);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      const deg = Math.round(((((v.yaw * 180) / Math.PI) % 360) + 360) % 360);
      if (Math.abs(deg - shownHeading) >= 2) {
        shownHeading = deg;
        setHeading(deg);
      }
    };
    raf = requestAnimationFrame(frame);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    };
  }, [src]);

  // 👆 drag to look around, 🤏 pinch / wheel to zoom
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const pts = new Map<number, { x: number; y: number }>();
    let pinch = 0;
    const down = (e: PointerEvent) => {
      canvas.setPointerCapture(e.pointerId);
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      setAuto(false);
      setHint(false);
    };
    const move = (e: PointerEvent) => {
      const p = pts.get(e.pointerId);
      if (!p) return;
      const v = view.current;
      if (pts.size === 2) {
        pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
        const [a, b] = [...pts.values()];
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch) v.fov = Math.max(0.5, Math.min(1.9, v.fov * (pinch / dist)));
        pinch = dist;
        return;
      }
      const k = v.fov / Math.max(1, canvas.clientHeight);
      v.yaw -= (e.clientX - p.x) * k;
      v.pitch -= (e.clientY - p.y) * k;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    };
    const up = (e: PointerEvent) => {
      pts.delete(e.pointerId);
      pinch = 0;
      onYawRef.current?.(Math.round(((((view.current.yaw * 180) / Math.PI) % 360) + 360) % 360));
    };
    const wheel = (e: WheelEvent) => {
      if (mode !== "full") return;
      e.preventDefault();
      const v = view.current;
      v.fov = Math.max(0.5, Math.min(1.9, v.fov * (1 + e.deltaY * 0.001)));
    };
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", up);
    canvas.addEventListener("wheel", wheel, { passive: false });
    return () => {
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", up);
      canvas.removeEventListener("wheel", wheel);
    };
  }, [mode]);

  // 📱 Gyro: the phone's turn moves the view
  useEffect(() => {
    if (!gyro) return;
    let lastA: number | null = null;
    let lastB: number | null = null;
    const on = (e: DeviceOrientationEvent) => {
      if (e.alpha == null || e.beta == null) return;
      const v = view.current;
      if (lastA != null && lastB != null) {
        let da = e.alpha - lastA;
        if (da > 180) da -= 360;
        if (da < -180) da += 360;
        v.yaw -= (da * Math.PI) / 180;
        v.pitch -= ((e.beta - lastB) * Math.PI) / 180;
      }
      lastA = e.alpha;
      lastB = e.beta;
    };
    window.addEventListener("deviceorientation", on);
    return () => window.removeEventListener("deviceorientation", on);
  }, [gyro]);

  const toggleGyro = async () => {
    if (gyro) return setGyro(false);
    const D = (window as unknown as { DeviceOrientationEvent?: { requestPermission?: () => Promise<string> } }).DeviceOrientationEvent;
    if (D?.requestPermission) {
      const r = await D.requestPermission().catch(() => "denied");
      if (r !== "granted") return;
    }
    setAuto(false);
    setGyro(true);
  };

  const chip = "rounded-full bg-black/55 px-3 py-1.5 text-[12.5px] font-bold text-white backdrop-blur-sm";
  return (
    <div data-nodark="" className={`relative select-none overflow-hidden bg-[#111] ${className}`} style={{ touchAction: "none" }}>
      <canvas ref={canvasRef} className="block h-full w-full cursor-grab active:cursor-grabbing" />
      {state === "loading" && <div className="absolute inset-0 flex items-center justify-center text-[13px] font-bold text-white/80">🌐 Loading 360°…</div>}
      {state === "error" && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" className="absolute inset-0 h-full w-full object-cover" />
      )}
      <div className={`pointer-events-none absolute left-2.5 top-2.5 ${chip}`}>🌐 360°</div>
      {mode === "card" && hint && state === "ok" && <div className={`pointer-events-none absolute bottom-2.5 left-1/2 -translate-x-1/2 whitespace-nowrap ${chip}`}>👆 Drag to look around</div>}
      {mode === "card" && onFull && (
        <button
          type="button"
          onClick={(e) => (e.stopPropagation(), onFull())}
          className="absolute bottom-2.5 right-2.5 flex h-9 w-9 items-center justify-center rounded-full bg-black/55 text-[17px] text-white"
          aria-label="Full screen"
        >
          ⛶
        </button>
      )}
      {mode === "full" && (
        <>
          <div className="pointer-events-none absolute right-3.5 top-16 flex h-14 w-14 flex-col items-center justify-center rounded-full border-2 border-white bg-black/50 text-[11px] font-bold text-white">
            <span className="text-[14px] text-[#F87171]" style={{ transform: `rotate(${-heading}deg)` }}>▲</span>
            {heading}°
          </div>
          <div className="absolute bottom-24 left-1/2 flex -translate-x-1/2 gap-2.5">
            <button type="button" onClick={toggleGyro} className={`${chip} ${gyro ? "!bg-[#2563EB]" : ""}`}>📱 Gyro</button>
            <button type="button" onClick={() => (view.current.fov = view.current.fov > 1 ? 0.75 : 1.4)} className={chip}>🔍 Zoom</button>
            <button type="button" onClick={() => setAuto((a) => !a)} className={`${chip} ${auto ? "!bg-[#2563EB]" : ""}`}>🔄 Auto</button>
          </div>
        </>
      )}
    </div>
  );
}

/**
 * 🌐 the Feed card: the 360° viewer only runs while the card is on the screen (a phone
 * can hold just a few WebGL views at once), and ⛶ opens it full screen.
 */
export function PanoCard({ src, poster, yaw = 0, title = "" }: { src: string; poster: string; yaw?: number; title?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  const [full, setFull] = useState(false);
  useEffect(() => {
    const el = box.current;
    if (!el || typeof IntersectionObserver === "undefined") return setSeen(true);
    const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { rootMargin: "150px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    if (!full) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const key = (e: KeyboardEvent) => e.key === "Escape" && setFull(false);
    window.addEventListener("keydown", key);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", key);
    };
  }, [full]);
  return (
    <div ref={box} className="h-[260px] w-full">
      {seen && !full ? (
        <Pano360 src={src} yaw={yaw} className="h-full w-full" onFull={() => setFull(true)} />
      ) : (
        <div data-nodark="" className="relative h-full w-full bg-[#111]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={poster} alt="" loading="lazy" className="h-full w-full object-cover" />
          <div className="absolute left-2.5 top-2.5 rounded-full bg-black/55 px-3 py-1.5 text-[12.5px] font-bold text-white">🌐 360°</div>
        </div>
      )}
      {full && createPortal(
        <div className="fixed inset-0 z-[300] bg-black">
          <Pano360 src={src} yaw={yaw} mode="full" className="h-full w-full" />
          <div className="absolute left-3 right-3 top-3 flex items-center justify-between">
            <button type="button" onClick={() => setFull(false)} className="h-10 w-10 rounded-full bg-black/50 text-[20px] text-white" aria-label="Close">✕</button>
            <span className="rounded-full bg-black/50 px-3 py-1 text-[14px] font-bold text-white">🌐 360°{title ? ` · ${title}` : ""}</span>
            <span className="w-10" />
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}

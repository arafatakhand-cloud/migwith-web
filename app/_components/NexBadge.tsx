// 💠 NEX: the round Jade badge with a white "NEX" (miglife picked design A) — same as the app.
export const NEX_JADE = "#00A383";

export function NexBadge({ size = 18, className = "" }: { size?: number; className?: string }) {
  return (
    <span
      data-notranslate
      aria-label="NEX"
      title="NEX"
      className={`keep-round inline-flex shrink-0 items-center justify-center rounded-full font-black text-white ${className}`}
      style={{ width: size, height: size, background: NEX_JADE, fontSize: size * 0.34, lineHeight: 1, border: "1.5px solid rgba(255,255,255,.55)", verticalAlign: "-0.2em" }}
    >
      NEX
    </span>
  );
}

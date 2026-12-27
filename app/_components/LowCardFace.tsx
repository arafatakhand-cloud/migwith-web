// 🃏 LowCard cards, "Big & Clear" (like the app's LowCardCards.kt): a big rank,
// a big suit and four colours (♠ black, ♥ red, ♦ blue, ♣ green). One look for
// the game box and for the little cards inside the chat lines.

// the suits are drawn (not typed), so no phone turns ♥ into an emoji
const SHAPES: Record<string, string> = {
  "♠": "M50 4C50 4 8 38 8 62c0 14 10 23 22 23 7 0 13-3 17-8-1 10-5 16-12 21h30c-7-5-11-11-12-21 4 5 10 8 17 8 12 0 22-9 22-23C92 38 50 4 50 4z",
  "♥": "M50 93C50 93 6 62 6 33 6 18 17 8 30 8c9 0 16 5 20 13C54 13 61 8 70 8c13 0 24 10 24 25 0 29-44 60-44 60z",
  "♦": "M50 3L88 50 50 97 12 50z",
  "♣": "M50 6c-12 0-21 9-21 21 0 5 2 9 4 12-2-1-5-2-8-2-12 0-20 9-20 20s9 20 21 20c9 0 16-4 20-11 0 14-4 24-12 30h32c-8-6-12-16-12-30 4 7 11 11 20 11 12 0 21-9 21-20s-8-20-20-20c-3 0-6 1-8 2 2-3 4-7 4-12 0-12-9-21-21-21z",
};
const INKS: Record<string, string> = { "♠": "#14141A", "♥": "#E0242F", "♦": "#1565D8", "♣": "#108A3E" };

function Suit({ suit, size, color }: { suit: string; size: number; color: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden className="block">
      <path d={SHAPES[suit] ?? SHAPES["♠"]} fill={color} />
    </svg>
  );
}

/** The face of a card ("10♥"). isLow = red edge, isHigh = gold edge. */
export function LowCardFace({ card, w, h, isLow, isHigh }: { card: string; w: number; h: number; isLow?: boolean; isHigh?: boolean }) {
  const rank = card.slice(0, -1);
  const suit = card.slice(-1);
  const ink = INKS[suit] ?? INKS["♠"];
  const edge = isLow ? "#FF1744" : isHigh ? "#FFB300" : "#B9BFD6";
  return (
    <span
      role="img"
      aria-label={card}
      className="relative inline-block shrink-0 bg-white"
      style={{
        width: w,
        height: h,
        borderRadius: w * 0.16,
        border: `${isLow || isHigh ? 2 : 1}px solid ${edge}`,
        boxShadow: isLow || isHigh ? `0 0 9px ${edge}` : "0 1px 3px rgba(0,0,0,.35)",
      }}
    >
      <span
        className="absolute inset-x-0 text-center font-black"
        style={{ top: h * 0.03, color: ink, fontSize: h * (rank.length > 1 ? 0.42 : 0.48), lineHeight: 1.05, letterSpacing: -0.5 }}
      >
        {rank}
      </span>
      <span className="absolute inset-x-0 flex justify-center" style={{ bottom: h * 0.07 }}>
        <Suit suit={suit} size={w * 0.52} color={ink} />
      </span>
    </span>
  );
}

/** A card that has not been drawn yet: red, a gold frame and a gold diamond. */
export function LowCardBack({ w, h }: { w: number; h: number }) {
  return (
    <span
      className="inline-block shrink-0 p-[2px]"
      style={{
        width: w,
        height: h,
        borderRadius: w * 0.16,
        border: "2px solid #FFFFFF",
        background: "linear-gradient(150deg, #D8232F, #8E0B18)",
        boxShadow: "0 1px 3px rgba(0,0,0,.45)",
      }}
    >
      <span
        className="flex h-full w-full items-center justify-center rounded-[3px] border border-[#FFD54F]"
        style={{
          background:
            "repeating-linear-gradient(45deg, rgba(255,255,255,.15) 0 1px, transparent 1px 6px), repeating-linear-gradient(-45deg, rgba(255,255,255,.15) 0 1px, transparent 1px 6px)",
        }}
      >
        <Suit suit="♦" size={w * 0.36} color="#FFD54F" />
      </span>
    </span>
  );
}

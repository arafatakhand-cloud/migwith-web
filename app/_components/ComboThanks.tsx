// 🙏 "name: 🙏 Thanks @x for the Gift ×N combo! 🔥" → a small one-line pill (like the app).

export type ComboThanks = { from: string; to: string; gift: string; count: string };

const LINE = /^([^:\n]{1,40}): 🙏 Thanks @(\S{1,40}) for the (.{1,40}) ×(\d{1,7}) combo! 🔥$/u;

export function comboThanksOf(text: string): ComboThanks | null {
  const m = LINE.exec(text.trim());
  return m ? { from: m[1].trim(), to: m[2], gift: m[3], count: m[4] } : null;
}

export function ComboThanksPill({ t, onMention }: { t: ComboThanks; onMention: (name: string) => void }) {
  return (
    <div className="my-1 flex justify-center px-2">
      <button
        type="button"
        onClick={() => onMention(t.from)}
        className="flex max-w-full flex-wrap items-center justify-center gap-x-2 gap-y-1 rounded-[22px] bg-gradient-to-r from-[#FF7A59] via-[#FF4F8B] to-[#8B5CF6] px-3.5 py-2 text-[13.5px] text-white shadow-[0_4px_12px_rgba(255,79,139,.28)]"
      >
        <span>🙏</span>
        <span>
          <b>{t.from}</b> thanks <b>{t.to}</b>
        </span>
        <span className="rounded-full bg-white/25 px-2 py-0.5 text-[12px] font-extrabold">
          {t.gift} ×{t.count} 🔥
        </span>
      </button>
    </div>
  );
}

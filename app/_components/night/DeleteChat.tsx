"use client";

// 🗑️ Delete a chat: the small sheet (press and hold in the list) and the question.
import { NightIcon } from "./parts";

export function DeleteChatSheet({ friend, onDelete, onClose }: { friend: string; onDelete: () => void; onClose: () => void }) {
  return (
    <div data-nodark="" className="fixed inset-0 z-[90] flex items-end justify-center bg-black/45" onClick={onClose}>
      <div className="w-full max-w-[520px] rounded-t-[28px] bg-[var(--nt-surface)] px-2.5 pb-6 pt-3.5 text-[var(--nt-ink)]" onClick={(e) => e.stopPropagation()}>
        <p data-notranslate className="truncate px-4 py-1.5 text-[15px] font-bold">{friend}</p>
        <button type="button" onClick={onDelete} className="flex w-full items-center gap-4 rounded-2xl px-4 py-3.5 text-left text-[16px] font-medium text-[var(--nt-error)]">
          <NightIcon name="trash" size={22} />
          Delete chat
        </button>
      </div>
    </div>
  );
}

export function DeleteChatAsk({ friend, onYes, onNo }: { friend: string; onYes: () => void; onNo: () => void }) {
  return (
    <div data-nodark="" role="dialog" aria-modal="true" className="fixed inset-0 z-[95] flex items-center justify-center bg-black/50 p-6" onClick={onNo}>
      <div className="w-full max-w-[360px] rounded-[26px] bg-[var(--nt-surface)] p-[22px] text-[var(--nt-ink)]" onClick={(e) => e.stopPropagation()}>
        <p className="text-[20px] font-bold">Delete chat?</p>
        <p className="mt-2.5 text-[14.5px] leading-relaxed text-[var(--nt-soft)]">
          This removes the chat from your list and clears it on this device. <span data-notranslate>{friend}</span> will still have it.
        </p>
        <div className="mt-4 flex justify-end gap-6 text-[15px] font-bold">
          <button type="button" onClick={onNo} className="text-[var(--nt-link)]">Cancel</button>
          <button type="button" onClick={onYes} className="text-[var(--nt-error)]">Delete</button>
        </div>
      </div>
    </div>
  );
}

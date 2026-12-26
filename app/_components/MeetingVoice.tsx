"use client";

// 🎙 The Meeting room's voice: the stage above the chat (who is on mic) and the
// bar above the message box (ask for the mic · mute · leave). See lib/meetingVoice.ts.
import { useEffect, useState } from "react";
import {
  isVoiceRoom, startMeetingVoice, useMeetingVoice, voiceAsk, voiceGive, voiceMute, voiceMuteMe, voiceSeat, voiceTake, voiceTapToHear, voiceUseHere,
  type VoiceSpeaker,
} from "../../lib/meetingVoice";
import { useSenderColors } from "../../lib/senderColors";
import { NightAvatar, NightIcon } from "./night/parts";

const PRIMARY = "flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-[linear-gradient(90deg,#3D7BFF,#8B5CFF)] px-[18px] text-[14px] font-semibold text-white transition active:scale-95";
const PLAIN = "flex items-center justify-center gap-2 whitespace-nowrap rounded-full border border-[var(--nt-line)] bg-[var(--nt-surface)] font-semibold text-[var(--nt-ink)] transition active:scale-95";

export function MeetingStage({ room, uid }: { room: string; uid: string }) {
  const here = isVoiceRoom(room);
  useEffect(() => {
    if (here && uid) startMeetingVoice(room, uid);
  }, [here, room, uid]);
  const v = useMeetingVoice();
  const [sheet, setSheet] = useState<"asks" | string | null>(null); // "asks" or a speaker's uid
  const state = v.room === room ? v.state : null;
  useSenderColors(state ? [...state.speakers.map((s) => s.name), ...state.asks.map((a) => a.name)] : []);
  if (!here || !state) return null;

  const me = state.me;
  const picked = sheet && sheet !== "asks" ? state.speakers.find((s) => s.uid === sheet) : undefined;
  const canTouch = (s: VoiceSpeaker) => me.manage && s.uid !== me.uid && me.rank > s.rank;
  const label = (s: VoiceSpeaker) => (s.uid === me.uid ? "You" : s.role === "owner" ? "Owner" : s.role === "moderator" ? "Moderator" : "Speaker");

  return (
    <>
      <div data-nodark="" data-noswipe="" className="nt mx-2.5 mt-2.5 shrink-0 rounded-[22px] border border-[var(--nt-line)] bg-[var(--nt-surface)] px-2.5 pb-2 pt-[11px]">
        <div className="flex items-center gap-2 px-1 pb-2 text-[12.5px]">
          <span className={`h-2 w-2 rounded-full ${state.speakers.length ? "bg-[#22C98A]" : "bg-[var(--nt-muted)]"}`} />
          <b className="text-[var(--nt-ink)]">{state.speakers.length ? "Voice live" : "Voice room"}</b>
          <span className="truncate text-[var(--nt-muted)]">
            {state.speakers.length} of {state.max} on mic
          </span>
          {me.manage && state.asksCount > 0 && (
            <button type="button" onClick={() => setSheet("asks")} className="ml-auto flex items-center gap-1 whitespace-nowrap rounded-full bg-[#FF7A1A] px-2.5 py-0.5 font-bold text-white">
              <NightIcon name="hand" size={13} /> {state.asksCount}
            </button>
          )}
          {v.needTap ? (
            <button type="button" onClick={voiceTapToHear} className={`${me.manage && state.asksCount > 0 ? "" : "ml-auto"} flex items-center gap-1 whitespace-nowrap font-bold text-[var(--nt-link)]`}>
              <NightIcon name="volume" size={15} /> Tap to hear
            </button>
          ) : (
            <span className={`${me.manage && state.asksCount > 0 ? "" : "ml-auto"} flex items-center gap-1 whitespace-nowrap font-semibold text-[var(--nt-link)]`}>
              <NightIcon name="volume" size={15} /> {state.listeners} here
            </span>
          )}
        </div>
        <div className="grid grid-cols-4 gap-1" data-notranslate="">
          {state.speakers.map((s) => {
            const muted = s.uid === me.uid ? v.muted : s.muted;
            const talking = v.talking.includes(s.uid) && !muted;
            return (
              <button key={s.uid} type="button" disabled={!canTouch(s)} onClick={() => setSheet(s.uid)} className="flex min-w-0 flex-col items-center gap-0.5">
                <span className={`relative rounded-full border-[2.5px] p-[3px] ${talking ? "border-[#22C98A] shadow-[0_0_0_4px_rgba(34,201,138,.18)]" : "border-transparent"}`}>
                  <NightAvatar name={s.name} size={46} />
                  <span className={`absolute bottom-0 right-0 flex h-[19px] w-[19px] items-center justify-center rounded-full border-2 border-[var(--nt-surface)] text-white ${muted ? "bg-[#D02947]" : "bg-[#3D7BFF]"}`}>
                    <NightIcon name={muted ? "micOff" : "mic"} size={11} />
                  </span>
                </span>
                <b className="max-w-full truncate text-[12.5px] text-[var(--nt-ink)]">{s.name}</b>
                <span className="text-[10.5px] text-[var(--nt-muted)]">{label(s)}</span>
              </button>
            );
          })}
          {state.speakers.length < state.max && (
            <div className="flex flex-col items-center gap-0.5">
              <span className="border-[2.5px] border-transparent p-[3px]">
                <span className="flex h-[46px] w-[46px] items-center justify-center rounded-full border border-dashed border-[var(--nt-muted)] bg-[var(--nt-raise)] text-[var(--nt-muted)]">
                  <NightIcon name="mic" size={19} />
                </span>
              </span>
              <b className="text-[12.5px] text-[var(--nt-muted)]">Free</b>
            </div>
          )}
        </div>
      </div>

      {sheet && me.manage && (
        <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/40" onClick={() => setSheet(null)}>
          <div data-nodark="" className="nt max-h-[70dvh] w-full max-w-[520px] overflow-y-auto rounded-t-[26px] bg-[var(--nt-surface)] px-4 pb-[max(18px,env(safe-area-inset-bottom))] pt-2 text-[var(--nt-ink)]" onClick={(e) => e.stopPropagation()}>
            <div className="mx-auto mb-2.5 h-[5px] w-[42px] rounded-full bg-[var(--nt-line)]" />
            {picked ? (
              <>
                <p data-notranslate="" className="mb-3 text-[16px] font-bold">{picked.name}</p>
                <div className="flex gap-2.5">
                  <button type="button" disabled={picked.muted} onClick={() => { void voiceMute(picked.uid); setSheet(null); }} className={`${PLAIN} h-11 flex-1 text-[14px] disabled:opacity-50`}>
                    <NightIcon name="micOff" size={17} /> {picked.muted ? "Muted" : "Mute"}
                  </button>
                  <button type="button" onClick={() => { void voiceTake(picked.uid); setSheet(null); }} className={`${PLAIN} h-11 flex-1 text-[14px] !text-[var(--nt-error)]`}>
                    Take mic away
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="mb-1.5 flex items-center gap-2 text-[16px] font-bold">
                  Want to speak <span className="rounded-full bg-[#FF7A1A] px-2 text-[12px] font-bold text-white">{state.asksCount}</span>
                </p>
                {state.asks.length === 0 && <p className="py-3 text-[14px] text-[var(--nt-muted)]">Nobody is waiting.</p>}
                {state.asks.map((a) => (
                  <div key={a.uid} className="flex items-center gap-2.5 py-[7px]">
                    <NightAvatar name={a.name} size={40} />
                    <span className="min-w-0 flex-1">
                      <b data-notranslate="" className="block truncate text-[14.5px]">{a.name}</b>
                      <span className="text-[11.5px] text-[var(--nt-muted)]">{a.secondsAgo < 60 ? "asked just now" : `asked ${Math.floor(a.secondsAgo / 60)} min ago`}</span>
                    </span>
                    <button type="button" onClick={() => void voiceGive(a.uid, true)} className={`${PRIMARY} !h-[34px] !px-3.5 !text-[13px]`}>
                      Give mic
                    </button>
                    <button type="button" onClick={() => void voiceGive(a.uid, false)} className={`${PLAIN} h-[34px] px-3.5 text-[13px]`}>
                      No
                    </button>
                  </div>
                ))}
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}

export function MeetingDock({ room }: { room: string }) {
  const v = useMeetingVoice();
  const state = v.room === room ? v.state : null;
  if (!isVoiceRoom(room) || !state) return null;
  const me = state.me;
  const seated = state.speakers.some((s) => s.uid === me.uid);
  const hint = "text-[11.5px] leading-[15px] text-[var(--nt-muted)]";

  return (
    <div data-nodark="" data-noswipe="" className="nt shrink-0 px-2.5 pt-2">
      {v.note && <p className="mb-1.5 px-1 text-[12.5px] font-semibold text-[var(--nt-error)]">{v.note}</p>}
      {me.blocked ? (
        <p className="px-1 text-[12.5px] text-[var(--nt-error)]">{me.blocked}</p>
      ) : seated && v.elsewhere ? (
        <div className="flex items-center gap-2.5">
          <span className={`${hint} flex-1`}>You are on mic on another device.</span>
          <button type="button" onClick={voiceUseHere} className={`${PLAIN} h-[34px] px-3.5 text-[13px]`}>
            Use this one
          </button>
        </div>
      ) : seated ? (
        <div className="flex items-center gap-3 rounded-[22px] border border-[var(--nt-line)] bg-[var(--nt-surface)] px-3 py-2">
          <button
            type="button"
            onClick={() => void voiceMuteMe()}
            aria-label={v.muted ? "Unmute" : "Mute"}
            className={`flex h-[50px] w-[50px] shrink-0 items-center justify-center rounded-full text-white transition active:scale-95 ${
              v.muted ? "bg-[#D02947]" : "bg-[linear-gradient(135deg,#22C98A,#0E8F63)] shadow-[0_0_0_5px_rgba(34,201,138,.18)]"
            }`}
          >
            <NightIcon name={v.muted ? "micOff" : "mic"} size={27} />
          </button>
          <span className="min-w-0 flex-1">
            <b className="block text-[13.5px] text-[var(--nt-ink)]">{v.muted ? "Your mic is off" : "You are on mic"}</b>
            <span className="text-[12px] text-[var(--nt-muted)]">{v.muted ? "Tap to speak" : "Tap to mute"}</span>
          </span>
          <button type="button" onClick={() => void voiceSeat(false)} className={`${PLAIN} h-[34px] px-3.5 text-[13px]`}>
            Leave mic
          </button>
        </div>
      ) : me.manage ? (
        <div className="flex items-center gap-2.5">
          <button type="button" onClick={() => void voiceSeat(true)} className={PRIMARY}>
            <NightIcon name="mic" size={18} /> Take a mic
          </button>
          <span className={hint}>Tap a speaker to mute or remove</span>
        </div>
      ) : (
        <div className="flex items-center gap-2.5">
          {me.asked ? (
            <button type="button" onClick={() => void voiceAsk(false)} className={`${PLAIN} h-11 px-4 text-[14px]`}>
              <NightIcon name="hand" size={18} /> Cancel request
            </button>
          ) : (
            <button type="button" onClick={() => void voiceAsk(true)} className={PRIMARY}>
              <NightIcon name="hand" size={18} /> Ask for mic
            </button>
          )}
          <span className={hint}>{me.asked ? "Waiting for the owner or a moderator…" : "The owner or a moderator will let you speak"}</span>
        </div>
      )}
    </div>
  );
}

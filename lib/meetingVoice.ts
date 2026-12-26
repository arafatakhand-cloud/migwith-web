"use client";

// 🎙 Live voice in the Meeting room. The owner / a moderator gives the mic, the
// others listen. The server (api.miglife.app/voice/…) says who may speak and
// listen; the sound goes over WebRTC through the voice server on the VPS.
// One voice connection for the whole tab: it stays while the room tab is open,
// also on other pages, and ends when the tab is closed or on logout.
import { useSyncExternalStore } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { API_VPS_URL, auth } from "./firebase";
import { isAutoLeft, onAutoLeft, readOpenRooms } from "./openRooms";

export const isVoiceRoom = (room: string) => room.trim().toLowerCase() === "meeting";

export type VoiceSpeaker = { uid: string; name: string; role: string; muted: boolean; seq: number; device: string; rank: number; live: boolean };
export type VoiceState = {
  max: number;
  listeners: number;
  me: { uid: string; manage: boolean; rank: number; asked: boolean; blocked: string };
  speakers: VoiceSpeaker[];
  asks: { uid: string; name: string; secondsAgo: number }[];
  asksCount: number;
};
export type VoiceSnap = {
  room: string;
  state: VoiceState | null;
  /** who is talking right now (for the green ring) */
  talking: string[];
  /** my own mic, at once when I tap it */
  muted: boolean;
  elsewhere: boolean;
  needTap: boolean;
  note: string;
};

const EMPTY: VoiceSnap = { room: "", state: null, talking: [], muted: false, elsewhere: false, needTap: false, note: "" };
let snap: VoiceSnap = EMPTY;
const subs = new Set<() => void>();
function set(patch: Partial<VoiceSnap>) {
  snap = { ...snap, ...patch };
  subs.forEach((f) => f());
}
export function useMeetingVoice(): VoiceSnap {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => snap,
    () => EMPTY
  );
}

type Listen = { pc: RTCPeerConnection; audio: HTMLAudioElement; seq: number; since: number };
type Talk = { pc: RTCPeerConnection; track: MediaStreamTrack; since: number };

let run = 0; // a new number for every start / stop: late answers are dropped
let pollTimer: ReturnType<typeof setTimeout> | null = null;
let ringTimer: ReturnType<typeof setInterval> | null = null;
let noteTimer: ReturnType<typeof setTimeout> | null = null;
let unwatch: (() => void)[] = [];
const listens = new Map<string, Listen>();
const connecting = new Set<string>();
let talk: Talk | null = null;
let talkBusy = false;
let talkAgainAt = 0;
let takeOver = false;
let muteWanted: { muted: boolean; until: number } | null = null;

function device(): string {
  try {
    let id = localStorage.getItem("migwith.voiceDevice");
    if (!id) localStorage.setItem("migwith.voiceDevice", (id = `web-${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`));
    return id;
  } catch {
    return "web";
  }
}

function note(text: string) {
  set({ note: text });
  if (noteTimer) clearTimeout(noteTimer);
  noteTimer = setTimeout(() => set({ note: "" }), 4000);
}

class ApiError extends Error {
  constructor(public code: string, message: string) {
    super(message);
  }
}

async function api<T>(op: string, body: Record<string, unknown> = {}): Promise<T> {
  const token = await auth.currentUser?.getIdToken();
  if (!token) throw new ApiError("unauthenticated", "Please log in.");
  const r = await fetch(`${API_VPS_URL}/voice/${op}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ room: snap.room, ...body }),
  });
  const j = await r.json().catch(() => null);
  if (!r.ok || !j) throw new ApiError(String(j?.error?.status || "unavailable"), String(j?.error?.message || "Voice is not ready yet."));
  return j as T;
}

export function startMeetingVoice(room: string, uid: string) {
  if (snap.room === room) return;
  stopMeetingVoice();
  const mine = ++run;
  set({ ...EMPTY, room });
  // closing the room tab, being put out of the room or logging out ends the voice
  let wasOpen = false;
  const check = () => {
    const open = readOpenRooms(uid).includes(room);
    wasOpen = wasOpen || open;
    if ((wasOpen && !open) || isAutoLeft(uid, room)) stopMeetingVoice();
  };
  window.addEventListener("migwith-open-rooms", check);
  unwatch = [
    () => window.removeEventListener("migwith-open-rooms", check),
    onAutoLeft(check),
    onAuthStateChanged(auth, (u) => {
      if (u?.uid !== uid) stopMeetingVoice();
    }),
  ];
  check();
  ringTimer = setInterval(() => {
    check(); // also notes the moment the tab appears, so closing it is noticed
    if (mine === run) void rings(mine);
  }, 600);
  void poll(mine);
}

export function stopMeetingVoice() {
  run++;
  if (pollTimer) clearTimeout(pollTimer);
  if (ringTimer) clearInterval(ringTimer);
  pollTimer = ringTimer = null;
  unwatch.forEach((f) => f());
  unwatch = [];
  for (const uid of [...listens.keys()]) dropListen(uid);
  connecting.clear();
  dropTalk();
  talkBusy = takeOver = false;
  muteWanted = null;
  set(EMPTY);
}

async function poll(mine: number) {
  if (pollTimer) clearTimeout(pollTimer);
  try {
    const state = await api<VoiceState>("state", { device: device() });
    if (mine !== run) return;
    apply(state, mine);
  } catch {
    // no network or the server is restarting: keep what is playing, try again
  }
  if (mine === run) pollTimer = setTimeout(() => void poll(mine), 2000);
}

function apply(state: VoiceState, mine: number) {
  const me = state.speakers.find((s) => s.uid === state.me.uid);
  if (muteWanted && (Date.now() > muteWanted.until || !me || me.muted === muteWanted.muted)) muteWanted = null;
  const muted = muteWanted ? muteWanted.muted : !!me?.muted;
  const elsewhere = !!me && !!me.device && me.device !== device() && !takeOver;
  set({ state, muted, elsewhere });
  if (state.me.blocked) {
    for (const uid of [...listens.keys()]) dropListen(uid);
    dropTalk();
    return;
  }

  // ---- hearing the others
  const wanted = new Map(state.speakers.filter((s) => s.uid !== state.me.uid && s.live).map((s) => [s.uid, s]));
  for (const [uid, l] of listens) {
    const s = wanted.get(uid);
    const dead = l.pc.connectionState === "failed" || l.pc.connectionState === "closed" || (l.pc.connectionState !== "connected" && Date.now() - l.since > 12_000);
    if (!s || s.seq !== l.seq || dead) dropListen(uid);
  }
  for (const [uid, s] of wanted) if (!listens.has(uid) && !connecting.has(uid)) void listen(uid, s.seq, mine);

  // ---- my own mic
  if (!me || elsewhere) {
    dropTalk();
    return;
  }
  if (talk) {
    talk.track.enabled = !muted;
    const s = talk.pc.connectionState;
    const dead = s === "failed" || s === "closed" || (s !== "connected" && Date.now() - talk.since > 12_000) || talk.track.readyState === "ended";
    if (dead) dropTalk();
  }
  if (!talk && !talkBusy && Date.now() >= talkAgainAt) void speak(mine);
}

/** The offer with this browser's addresses in it (the server needs them all at once). */
async function offerOf(pc: RTCPeerConnection): Promise<string> {
  await pc.setLocalDescription(await pc.createOffer());
  if (pc.iceGatheringState !== "complete") {
    await new Promise<void>((done) => {
      const check = () => pc.iceGatheringState === "complete" && done();
      pc.addEventListener("icegatheringstatechange", check);
      setTimeout(done, 1200);
    });
  }
  return pc.localDescription?.sdp || "";
}

async function listen(uid: string, seq: number, mine: number) {
  connecting.add(uid);
  const pc = new RTCPeerConnection();
  const audio = new Audio();
  audio.autoplay = true;
  try {
    pc.addTransceiver("audio", { direction: "recvonly" });
    pc.ontrack = (e) => {
      audio.srcObject = e.streams[0] || new MediaStream([e.track]);
      audio.play().catch(() => mine === run && set({ needTap: true }));
    };
    const { sdp } = await api<{ sdp: string }>("listen", { uid, sdp: await offerOf(pc) });
    if (mine !== run) throw new Error("stopped");
    await pc.setRemoteDescription({ type: "answer", sdp });
    listens.set(uid, { pc, audio, seq, since: Date.now() });
  } catch {
    pc.close();
    audio.srcObject = null;
  } finally {
    connecting.delete(uid);
  }
}

function dropListen(uid: string) {
  const l = listens.get(uid);
  if (!l) return;
  listens.delete(uid);
  l.pc.close();
  l.audio.srcObject = null;
}

async function speak(mine: number) {
  talkBusy = true;
  let pc: RTCPeerConnection | null = null;
  let stream: MediaStream | null = null;
  try {
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    } catch {
      note("Allow the microphone to speak.");
      talkAgainAt = Date.now() + 10_000;
      return;
    }
    if (mine !== run) return;
    const track = stream.getAudioTracks()[0];
    track.enabled = !snap.muted;
    pc = new RTCPeerConnection();
    pc.addTransceiver(track, { direction: "sendonly", streams: [stream] });
    const { sdp } = await api<{ sdp: string }>("talk", { device: device(), takeOver, sdp: await offerOf(pc) });
    if (mine !== run) return;
    await pc.setRemoteDescription({ type: "answer", sdp });
    talk = { pc, track, since: Date.now() };
    takeOver = false;
    pc = null;
    stream = null;
  } catch (e) {
    talkAgainAt = Date.now() + 4000;
    if (e instanceof ApiError && e.code !== "ALREADY_EXISTS") note(e.message);
  } finally {
    pc?.close();
    stream?.getTracks().forEach((t) => t.stop());
    talkBusy = false;
  }
}

function dropTalk() {
  if (!talk) return;
  talk.pc.close();
  talk.track.stop();
  talk = null;
}

/** Whose sound is loud enough right now. */
async function rings(mine: number) {
  const level = async (pc: RTCPeerConnection, type: string) => {
    let v = 0;
    (await pc.getStats()).forEach((r) => {
      if (r.type === type && typeof r.audioLevel === "number") v = Math.max(v, r.audioLevel);
    });
    return v;
  };
  const now: string[] = [];
  try {
    for (const [uid, l] of listens) if ((await level(l.pc, "inbound-rtp")) > 0.02) now.push(uid);
    const myUid = snap.state?.me.uid;
    if (talk && myUid && !snap.muted && (await level(talk.pc, "media-source")) > 0.02) now.push(myUid);
  } catch {
    return;
  }
  if (mine === run && now.join() !== snap.talking.join()) set({ talking: now });
}

async function act(op: string, body: Record<string, unknown>) {
  const mine = run;
  try {
    const state = await api<VoiceState>(op, body);
    if (mine === run) apply(state, mine);
  } catch (e) {
    if (mine === run) note(e instanceof Error ? e.message : "Could not do that.");
  }
}

export const voiceAsk = (on: boolean) => act("ask", { on });
export const voiceGive = (uid: string, on: boolean) => act("give", { uid, on });
export const voiceSeat = (on: boolean) => {
  talkAgainAt = 0;
  if (!on) dropTalk();
  return act("seat", { on });
};
export const voiceMuteMe = () => {
  const muted = !snap.muted;
  muteWanted = { muted, until: Date.now() + 5000 };
  if (talk) talk.track.enabled = !muted;
  set({ muted });
  return act("mute", { muted });
};
export const voiceMute = (uid: string) => act("mute", { uid, muted: true });
export const voiceTake = (uid: string) => act("take", { uid });
/** I am on mic on another device and want it here. */
export const voiceUseHere = () => {
  takeOver = true;
  talkAgainAt = 0;
  set({ elsewhere: false });
};
/** Browsers may block sound until a tap. */
export const voiceTapToHear = () => {
  listens.forEach((l) => void l.audio.play().catch(() => {}));
  set({ needTap: false });
};

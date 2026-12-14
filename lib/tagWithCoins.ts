"use client";

import { httpsCallable } from "firebase/functions";
import { functions } from "./firebase";

// 🏷💰 Tag with coins — the web version of the app's maTagWithCoins (TagWithCoins.kt).
// Mentor / Merchant "Tag User" moves the tag amount to the user's ID, then sends the tag request:
//   1. sendTagRequest { dryRun }  — every tag check on the server, nothing written
//   2. verifySecurityPin          — the sender's Security PIN
//   3. transferCoins              — the tag amount goes to the user's ID (daily limit checked there)
//   4. sendTagRequest             — the tag request + the user's alert / push
// Coins move only when steps 1 and 2 pass. The same operationId is used for every retry of one
// tag, so a retry never pays twice. The web never writes balances or tag requests itself.

const sendTagRequest = httpsCallable<{ toUsername: string; amount: number; dryRun?: boolean }, unknown>(functions, "sendTagRequest");
const getUserByUsername = httpsCallable<{ username: string }, { uid: string; username: string }>(functions, "getUserByUsername");
const verifySecurityPin = httpsCallable<{ pin: string }, { valid: boolean; locked?: boolean }>(functions, "verifySecurityPin");
const transferCoins = httpsCallable<{ toUid: string; amount: number; operationId: string }, { success: boolean }>(functions, "transferCoins");

function messageOf(e: unknown, fallback: string): string {
  const raw = String((e as { message?: string })?.message || "").trim();
  return (raw.replace(/^.*?INTERNAL:\s*/i, "") || fallback).trim();
}

/** null error = done. coinsSent tells whether the coins already went (a later failure still counts). */
export async function tagUserWithCoins(opts: {
  target: string;
  amount: number;
  pin: string;
  operationId: string;
}): Promise<{ err: string | null; coinsSent: boolean }> {
  const { target, amount, pin, operationId } = opts;

  // 1 — can this user be tagged? (nothing is written)
  try {
    await sendTagRequest({ toUsername: target, amount, dryRun: true });
  } catch (e) {
    return { err: messageOf(e, "Could not tag this user."), coinsSent: false };
  }

  // the user's id for the transfer
  let toUid = "";
  try {
    const r = await getUserByUsername({ username: target });
    toUid = String(r.data?.uid || "");
  } catch {
    toUid = "";
  }
  if (!toUid) return { err: "User not found.", coinsSent: false };

  // 2 — Security PIN
  try {
    const r = await verifySecurityPin({ pin });
    if (!r.data?.valid) return { err: "Incorrect Security PIN.", coinsSent: false };
  } catch (e) {
    return { err: messageOf(e, "Could not verify your PIN."), coinsSent: false };
  }

  // 3 — the tag coins go to the user's ID
  try {
    await transferCoins({ toUid, amount, operationId });
  } catch (e) {
    return { err: messageOf(e, "Transfer failed."), coinsSent: false };
  }

  // 4 — the tag request
  try {
    await sendTagRequest({ toUsername: target, amount });
    return { err: null, coinsSent: true };
  } catch (e) {
    return { err: `✅ ${amount.toLocaleString()} coins sent — but the tag request failed: ${messageOf(e, "try again")}`, coinsSent: true };
  }
}

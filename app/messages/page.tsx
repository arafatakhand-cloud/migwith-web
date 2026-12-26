"use client";

import { PageShell } from "../_components/PageShell";
import { NightChats } from "../_components/night/NightChats";

// 🌙 Chats tab: my private chats and my open rooms.
// (Signed-out visitors are sent to /login by AppSession.)
export default function MessagesPage() {
  return (
    <PageShell light hideTopBar>
      <NightChats />
    </PageShell>
  );
}

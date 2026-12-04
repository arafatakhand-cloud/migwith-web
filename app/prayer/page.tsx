"use client";

import { PageShell } from "../_components/PageShell";
import { PrayerPage } from "../_components/Prayer";

// 🕌 Prayer Times (web.miglife.app/prayer) — opened from the card on top of the Feed
// and from the daily "Prayer times" System post.
export default function PrayerRoute() {
  return (
    <PageShell light>
      <PrayerPage />
    </PageShell>
  );
}

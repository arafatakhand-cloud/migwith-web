"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

// 2026-12-09: Season Pass and Daily Missions were removed (miglife) — old links go to Discover.
export default function Removed() {
  const router = useRouter();
  useEffect(() => { router.replace("/explore"); }, [router]);
  return null;
}

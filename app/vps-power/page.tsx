import type { Metadata } from "next";
import VpsPower from "../_components/VpsPower";

// 🔌 web.miglife.app/vps-power — restart the VPS when nothing else works.
// No login (login itself runs on the VPS): the restart password guards it.
export const metadata: Metadata = { title: "VPS power · miGlife", robots: { index: false, follow: false } };

export default function VpsPowerPage() {
  return (
    <main className="mx-auto min-h-[100dvh] max-w-md px-4 py-8">
      <VpsPower />
    </main>
  );
}

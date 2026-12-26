"use client";

import { useFounderPerms } from "../../../lib/founder";
import { ContestWinners } from "../../_components/ContestWinners";
import { FounderShell } from "../_Shell";

export default function ContestWinnersPage() {
  const f = useFounderPerms();
  return (
    <FounderShell title="🎄 Contest Winners" allowed={f.can("vip")} loaded={f.loaded}>
      <ContestWinners />
    </FounderShell>
  );
}

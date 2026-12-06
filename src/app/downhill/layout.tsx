import type { Metadata } from "next";
import { pageMeta } from "@/app/_shared/seo";
import ModeGate from "@/components/modes/ModeGate";
import PoolDataGate from "@/components/players/PoolDataGate";

export const metadata: Metadata = pageMeta({
  path: "/downhill",
  title: "Downhill — The NBA Draft Where Every Bid Must Drop",
  description:
    "Every bid must be lower than your last. Spend big early on a star, or start low and never go higher. A blind-bid NBA draft against the CPU.",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <ModeGate mode="downhill">
      <PoolDataGate>{children}</PoolDataGate>
    </ModeGate>
  );
}

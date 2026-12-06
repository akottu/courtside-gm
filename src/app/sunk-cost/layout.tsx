import type { Metadata } from "next";
import { pageMeta } from "@/app/_shared/seo";
import ModeGate from "@/components/modes/ModeGate";
import PoolDataGate from "@/components/players/PoolDataGate";

export const metadata: Metadata = pageMeta({
  path: "/sunk-cost",
  title: "Sunk Cost — All-Pay Auction NBA Draft",
  description:
    "$50 each, and every bid you lose is still spent. Pick your fights in an all-pay NBA auction draft against the CPU.",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <ModeGate mode="sunk-cost">
      <PoolDataGate>{children}</PoolDataGate>
    </ModeGate>
  );
}

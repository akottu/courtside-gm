import type { Metadata } from "next";
import { pageMeta } from "@/app/_shared/seo";
import ModeGate from "@/components/modes/ModeGate";
import PoolDataGate from "@/components/players/PoolDataGate";

export const metadata: Metadata = pageMeta({
  path: "/cut-and-choose",
  title: "You Cut, I Choose — Split Ten NBA Legends Into Two Teams",
  description:
    "No money, no bids. One GM splits ten all-time NBA players into two teams of five, the other takes the team it likes. Cut it even, or pick the better half.",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <ModeGate mode="cut-and-choose">
      <PoolDataGate>{children}</PoolDataGate>
    </ModeGate>
  );
}

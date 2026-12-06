import type { Metadata } from "next";
import { pageMeta } from "@/app/_shared/seo";
import ModeGate from "@/components/modes/ModeGate";
import PoolDataGate from "@/components/players/PoolDataGate";

export const metadata: Metadata = pageMeta({
  path: "/blacktop",
  title: "Blacktop 3v3 — Street Basketball Draft Game",
  description:
    "Draft 3 NBA players with a $15 budget for a street-style 3v3 game to 21. Guard, wing, big: build the best pickup squad and beat the CPU or a friend.",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <ModeGate mode="blacktop">
      <PoolDataGate>{children}</PoolDataGate>
    </ModeGate>
  );
}

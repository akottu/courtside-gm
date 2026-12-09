import type { Metadata } from "next";
import { pageMeta } from "@/app/_shared/seo";
import ModeGate from "@/components/modes/ModeGate";
import PoolDataGate from "@/components/players/PoolDataGate";

export const metadata: Metadata = pageMeta({
  path: "/cinderella",
  title: "Cinderella — Can the 16 Seed Win It All?",
  description:
    "A 64-team bracket of AI GMs and you're the 16 seed: beat a Legend 1 seed with an Elite Campus, then five more. Win them all and you cut down the nets.",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <ModeGate mode="cinderella">
      <PoolDataGate>{children}</PoolDataGate>
    </ModeGate>
  );
}

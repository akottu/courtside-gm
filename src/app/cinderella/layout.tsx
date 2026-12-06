import type { Metadata } from "next";
import { pageMeta } from "@/app/_shared/seo";
import ModeGate from "@/components/modes/ModeGate";
import PoolDataGate from "@/components/players/PoolDataGate";

export const metadata: Metadata = pageMeta({
  path: "/cinderella",
  title: "Cinderella — Can the 16 Seed Win It All?",
  description:
    "Six rounds, a fresh draft each, and every CPU has more money than you. Win them all and the 16 seed cuts down the nets.",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <ModeGate mode="cinderella">
      <PoolDataGate>{children}</PoolDataGate>
    </ModeGate>
  );
}

import type { Metadata } from "next";
import { pageMeta } from "@/app/_shared/seo";
import PoolDataGate from "@/components/players/PoolDataGate";

export const metadata: Metadata = pageMeta({
  path: "/perfect-team",
  title: "Perfect Team — Build the Best NBA Five for $25",
  description:
    "A solo NBA puzzle: every player has a price, you have $25. Pick the five who make the best team, then see how close you got to perfect.",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return <PoolDataGate>{children}</PoolDataGate>;
}

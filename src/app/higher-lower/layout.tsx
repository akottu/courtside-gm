import type { Metadata } from "next";
import { pageMeta } from "@/app/_shared/seo";
import PoolDataGate from "@/components/players/PoolDataGate";

export const metadata: Metadata = pageMeta({
  path: "/higher-lower",
  title: "Higher or Lower — NBA Player Ratings Game",
  description:
    "Is the next NBA player rated higher or lower? Keep the streak going as the ratings get closer. A new run every day, or play endless.",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return <PoolDataGate>{children}</PoolDataGate>;
}

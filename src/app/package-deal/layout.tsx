import type { Metadata } from "next";
import { pageMeta } from "@/app/_shared/seo";
import { FAMILY_POOLS } from "@/domain/players/families";
import ModeGate from "@/components/modes/ModeGate";

export const metadata: Metadata = pageMeta({
  path: "/package-deal",
  title: "Package Deal — Bid on NBA Players in Pairs",
  description:
    "NBA players come up in pairs and one bid buys both. Draft three pairs; your weakest fit of the six is cut, and your best five play a best-of-7.",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  // Family pools (brothers, fathers and sons) are always drafted as package deals.
  return (
    <ModeGate mode="package-deal" openForPools={Array.from(FAMILY_POOLS)}>
      {children}
    </ModeGate>
  );
}

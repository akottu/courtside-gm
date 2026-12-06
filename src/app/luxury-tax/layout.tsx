import type { Metadata } from "next";
import { pageMeta } from "@/app/_shared/seo";
import ModeGate from "@/components/modes/ModeGate";
import PoolDataGate from "@/components/players/PoolDataGate";

export const metadata: Metadata = pageMeta({
  path: "/luxury-tax",
  title: "Luxury Tax — Go Over the Cap in an NBA Draft",
  description:
    "Spend past the $25 cap, up to $50, for the NBA players you want, but every dollar over costs your team score, more each time. An auction draft against the CPU.",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <ModeGate mode="luxury-tax">
      <PoolDataGate>{children}</PoolDataGate>
    </ModeGate>
  );
}

import type { Metadata } from "next";
import { pageMeta } from "@/app/_shared/seo";
import ModeGate from "@/components/modes/ModeGate";
import PoolDataGate from "@/components/players/PoolDataGate";

export const metadata: Metadata = pageMeta({
  path: "/one-man-show",
  title: "One-Man Show — The NBA Draft Where Your Star Counts Double",
  description:
    "Your best player counts double and the other four count half. Fight for the star, fill the rest cheap. A blind-bid NBA draft against the CPU.",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <ModeGate mode="one-man-show">
      <PoolDataGate>{children}</PoolDataGate>
    </ModeGate>
  );
}

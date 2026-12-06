import type { Metadata } from "next";
import { pageMeta } from "@/app/_shared/seo";
import ModeGate from "@/components/modes/ModeGate";
import PoolDataGate from "@/components/players/PoolDataGate";

export const metadata: Metadata = pageMeta({
  path: "/deficit",
  title: "Deficit Draft — Win an NBA Draft With Less Money",
  description:
    "A coin flip decides who starts short: one GM gets $10–20, the other the full $25. Win as the underdog, or hold on as the favorite. Rated by the gap.",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <ModeGate mode="deficit">
      <PoolDataGate>{children}</PoolDataGate>
    </ModeGate>
  );
}

import type { Metadata } from "next";
import { pageMeta } from "@/app/_shared/seo";
import PoolDataGate from "@/components/players/PoolDataGate";

export const metadata: Metadata = pageMeta({
  path: "/grid",
  title: "Starting Five Grid — Daily NBA Player Grid",
  description:
    "Nine squares, nine guesses: name an NBA player who fits both the team and the honor, era or jersey number. A new grid every day.",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return <PoolDataGate>{children}</PoolDataGate>;
}

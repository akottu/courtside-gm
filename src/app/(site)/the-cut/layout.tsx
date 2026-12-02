import type { Metadata } from "next";
import { pageMeta } from "@/app/_shared/seo";
import ModeGate from "@/components/modes/ModeGate";

export const metadata: Metadata = pageMeta({
  path: "/the-cut",
  title: "The Cut — Last GM Standing NBA Draft",
  description:
    "Eight GMs draft the same pool every round and the lowest team score is cut, until one is left. Play it against seven CPU GMs, Rookie to Legend, or with friends.",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <ModeGate mode="group-gauntlet" fullScreen={false}>
      {children}
    </ModeGate>
  );
}

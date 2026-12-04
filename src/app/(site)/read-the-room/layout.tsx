import type { Metadata } from "next";
import { pageMeta } from "@/app/_shared/seo";
import ModeGate from "@/components/modes/ModeGate";

export const metadata: Metadata = pageMeta({
  path: "/read-the-room",
  title: "Read the Room — A Group NBA Draft Where the Median Bid Wins",
  description:
    "Three to eight GMs hand in a bid on every player, and each player goes to the median bid, not the highest. Then every team plays every other.",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <ModeGate mode="read-the-room" fullScreen={false}>
      {children}
    </ModeGate>
  );
}

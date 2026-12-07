import type { Metadata } from "next";
import { pageMeta } from "@/app/_shared/seo";
import ModeGate from "@/components/modes/ModeGate";

export const metadata: Metadata = pageMeta({
  path: "/read-the-room",
  title: "Read the Room — A Group NBA Draft Where the Middle Bid Wins",
  description:
    "Three to eight GMs bid blind on one player at a time, and each player goes to the middle bid, not the highest. Every bid is shown, then the next player comes up. Then every team plays every other.",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <ModeGate mode="read-the-room" fullScreen={false}>
      {children}
    </ModeGate>
  );
}

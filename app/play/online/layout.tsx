import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Play Online — Rated 1v1 NBA Draft",
  description:
    "Challenge other GMs in rated 1v1 blind-bid drafts. Climb the leaderboard with async or live matches across 100+ player pools.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

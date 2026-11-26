import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Playoff Run",
  description:
    "Eight GMs blind-bid on one 40-player pool, then every team is seeded into an 8-team bracket of best-of-seven series.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

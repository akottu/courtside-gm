import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Mystery Draft — Bid Blind on Hidden Players",
  description:
    "Players are hidden. Buy hints to reveal their position, era, team, or rating before you bid. The CPU always sees — you don't.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

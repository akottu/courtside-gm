import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Playoff Run — 4-Round NBA Bracket",
  description: "Draft your way through a 4-round playoff bracket from the First Round to the NBA Finals. Difficulty escalates each round.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

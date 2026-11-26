import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Full GM Mode — 13-Man Roster Draft",
  description:
    "Draft a full 13-man NBA roster with a $100 budget. Starters, sixth man, bench — every slot matters in this deep best-of-7 series simulation.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

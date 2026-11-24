import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sunk Cost Draft — Every Bid Counts",
  description: "An all-pay auction: $50 each, and a bid you lose is still spent. Pick your fights against the CPU.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

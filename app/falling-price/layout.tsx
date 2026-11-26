import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Falling Price",
  description:
    "A live Dutch auction: each player's price ticks down, and the first GM to grab him gets him at that price.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

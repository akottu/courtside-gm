import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Second Price",
  description:
    "A second-price auction: the top bid wins but pays the runner-up's bid, so bid what a player is really worth.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

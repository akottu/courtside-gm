import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "X-Factor",
  description:
    "A Standard draft where every player carries a trait that may swing a game. Bid on the traits as much as the ratings.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sealed List",
  description: "Hand in a bid on every player before the draft starts, then watch it play out against the CPU's list.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

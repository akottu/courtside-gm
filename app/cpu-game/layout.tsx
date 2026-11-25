import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Custom Game vs CPU",
  description: "A Custom Game against the CPU, in any mode, with X-Factor traits on.",
  robots: { index: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

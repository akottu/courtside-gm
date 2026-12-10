import type { Metadata } from "next";
import { privatePage } from "@/app/_shared/seo";

export const metadata: Metadata = privatePage("Shop", "Spend your coins on modes, pools, courts and more.");

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

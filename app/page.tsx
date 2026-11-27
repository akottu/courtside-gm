import type { Metadata } from "next";
import HomePage from "@/components/home/HomePage";

// The home page's own canonical (the root layout sets none, so other pages don't inherit it).
export const metadata: Metadata = { alternates: { canonical: "/" } };

export default function Page() {
  return <HomePage />;
}

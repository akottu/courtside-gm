import type { Metadata } from "next";
import { privatePage } from "@/app/_shared/seo";

export const metadata: Metadata = privatePage(
  "Your profile",
  "Your record, ratings, saved games, friends and collection.",
);

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

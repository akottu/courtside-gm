import type { Metadata } from "next";
import { privatePage } from "@/app/_shared/seo";

export function generateMetadata({ params }: { params: { username: string } }): Metadata {
  const name = decodeURIComponent(params.username);
  return privatePage(`@${name}`, `${name}'s Courtside GM profile: record, ratings and recent games.`);
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

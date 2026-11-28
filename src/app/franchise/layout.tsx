import type { Metadata } from "next";
import { pageMeta } from "@/app/_shared/seo";

export const metadata: Metadata = pageMeta({
  path: "/franchise",
  title: "Franchise of the Month — Build a 13-Man NBA Team",
  description:
    "Build a 13-man NBA team over a month from one live board everyone shares. Prices fall every hour, first to claim gets him, and the top 8 play for the title.",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

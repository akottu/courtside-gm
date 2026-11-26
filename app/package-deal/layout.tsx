import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Package Deal",
  description: "Players come up in pairs and one bid buys both. Draft three pairs; your weakest fit is cut at the end.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

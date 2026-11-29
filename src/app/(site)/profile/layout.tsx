import type { Metadata } from "next";
import { PRIVATE_PAGE } from "@/app/_shared/seo";

export const metadata: Metadata = PRIVATE_PAGE;

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

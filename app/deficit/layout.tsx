import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Deficit Draft",
  description:
    "A coin flip decides who starts short: one side gets $10-20, the other the full $25. Win as the underdog, or hold on as the favorite.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

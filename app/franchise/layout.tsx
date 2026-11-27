import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Franchise of the Month",
  description:
    "Build a 13-man team over the month from one live board everyone shares. Prices fall every hour; the top 8 play for the title.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

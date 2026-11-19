import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Gauntlet Mode — Win Streak Challenge",
  description: "How far can you go? Draft and win against escalating CPU difficulty. One loss and your streak is over. Fresh draft every round.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

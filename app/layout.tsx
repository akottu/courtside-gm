import type { Metadata } from "next";
import localFont from "next/font/local";
import { Analytics } from "@vercel/analytics/react";
import { GoogleAnalytics } from "@next/third-parties/google";
import "./globals.css";
import GaInternalTag from "@/components/GaInternalTag";
import { AchievementsProvider } from "@/lib/AchievementsContext";
import { AuthProvider } from "@/lib/AuthContext";
import { GameProvider } from "@/lib/GameContext";

const geistSans = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-geist-sans",
  weight: "100 900",
});
const geistMono = localFont({
  src: "./fonts/GeistMonoVF.woff",
  variable: "--font-geist-mono",
  weight: "100 900",
});

const DESCRIPTION =
  "Free NBA draft game — you get a $25 budget to blind-bid on legends, build a 5-man roster, and sim a 7-game series. Play solo, with friends, or chase the weekly challenge.";

// What link previews show (iMessage, Slack, Discord, X): this title and
// description, plus the card from app/opengraph-image.tsx (match and group
// links have their own, see app/match/[id]/opengraph-image.tsx).
export const metadata: Metadata = {
  metadataBase: new URL("https://www.courtsidegm.com"),
  title: "Courtside GM",
  description: DESCRIPTION,
  openGraph: {
    type: "website",
    url: "https://www.courtsidegm.com",
    siteName: "Courtside GM",
    title: "Courtside GM: outbid your friends for NBA legends",
    description: DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: "Courtside GM: outbid your friends for NBA legends",
    description: DESCRIPTION,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        suppressHydrationWarning
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-[#0a0a0a] text-white`}
      >
        <AuthProvider>
          <AchievementsProvider>
            <GameProvider>{children}</GameProvider>
          </AchievementsProvider>
        </AuthProvider>
        <Analytics />
        {/* GA4 — measurement ID from NEXT_PUBLIC_GA_ID env var */}
        {process.env.NEXT_PUBLIC_GA_ID && (
          <GoogleAnalytics gaId={process.env.NEXT_PUBLIC_GA_ID} />
        )}
        <GaInternalTag />
      </body>
    </html>
  );
}

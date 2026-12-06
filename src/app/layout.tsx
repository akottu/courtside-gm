import type { Metadata } from "next";
import localFont from "next/font/local";
import { Analytics } from "@vercel/analytics/react";
import { GoogleAnalytics } from "@next/third-parties/google";
import "./globals.css";
import ChooseGmName from "@/components/site/ChooseGmName";
import ErrorReporter from "@/components/site/ErrorReporter";
import GaInternalTag from "@/components/site/GaInternalTag";
import PoolDataSetup from "@/components/site/PoolDataSetup";
import AchievementToasts from "@/components/progression/AchievementToasts";
import { AchievementsProvider } from "@/hooks/AchievementsContext";
import { AuthProvider } from "@/hooks/AuthContext";
import { GameProvider } from "@/hooks/GameContext";
import { SitePresenceProvider } from "@/hooks/sitePresence";

// Geist Sans: only the player silhouettes' lettering uses it (components/ui/PlayerSilhouette),
// so it isn't preloaded; the page text is the system font (globals.css).
const geistSans = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-geist-sans",
  weight: "100 900",
  preload: false,
});
// The recap's headline face: Barlow Condensed, a broadcast-style condensed
// sans with full accented Latin (SIL Open Font License, app/fonts/BarlowCondensed-OFL.txt).
const recapFont = localFont({
  src: [
    { path: "./fonts/BarlowCondensed-SemiBold.woff2", weight: "600", style: "normal" },
    { path: "./fonts/BarlowCondensed-Bold.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-recap",
  display: "swap",
});

const DESCRIPTION =
  "Free NBA draft game: blind-bid on legends with a $25 budget, build a 5-man roster, and sim a best-of-7 series. 100+ player pools, 15+ game modes, daily drafts, and rated online play. No download required.";

const KEYWORDS = [
  "NBA draft game",
  "NBA fantasy game",
  "basketball draft simulator",
  "blind auction draft",
  "NBA GM game",
  "NBA roster builder",
  "basketball strategy game",
  "free NBA game online",
  "NBA legends game",
  "fantasy basketball draft",
  "NBA blind bid game",
  "courtside gm",
];

// What link previews show (iMessage, Slack, Discord, X): this title and
// description, plus the card from app/opengraph-image.tsx (match and group
// links have their own, see app/match/[id]/opengraph-image.tsx).
export const metadata: Metadata = {
  metadataBase: new URL("https://www.courtsidegm.com"),
  title: {
    default: "Courtside GM — Free NBA Draft Game | Blind Bid on Legends",
    template: "%s | Courtside GM",
  },
  description: DESCRIPTION,
  keywords: KEYWORDS,
  authors: [{ name: "Courtside GM" }],
  creator: "Courtside GM",
  openGraph: {
    type: "website",
    url: "https://www.courtsidegm.com",
    siteName: "Courtside GM",
    title: "Courtside GM — Free NBA Draft Game | Blind Bid on Legends",
    description: DESCRIPTION,
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: "Courtside GM — Free NBA Draft Game",
    description: DESCRIPTION,
  },
  // No canonical here: it would be inherited by every page and point them all
  // at the home page. Each indexable page sets its own (src/app/_shared/seo pageMeta).
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": ["VideoGame", "WebApplication"],
        "@id": "https://www.courtsidegm.com/#game",
        name: "Courtside GM",
        url: "https://www.courtsidegm.com",
        description: DESCRIPTION,
        applicationCategory: "GameApplication",
        genre: ["Sports", "Strategy"],
        gamePlatform: "Web browser",
        operatingSystem: "Any",
        playMode: ["SinglePlayer", "MultiPlayer"],
        isAccessibleForFree: true,
        offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
        keywords: KEYWORDS.join(", "),
      },
      {
        "@type": "WebSite",
        "@id": "https://www.courtsidegm.com/#site",
        name: "Courtside GM",
        url: "https://www.courtsidegm.com",
      },
    ],
  };

  return (
    <html lang="en">
      <body
        suppressHydrationWarning
        className={`${geistSans.variable} ${recapFont.variable} antialiased bg-background text-white`}
      >
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
        <PoolDataSetup />
        <AuthProvider>
          <AchievementsProvider>
            <AchievementToasts />
            <ChooseGmName />
            <SitePresenceProvider>
              <GameProvider>{children}</GameProvider>
            </SitePresenceProvider>
          </AchievementsProvider>
        </AuthProvider>
        <Analytics />
        {/* GA4 — measurement ID from NEXT_PUBLIC_GA_ID env var */}
        {process.env.NEXT_PUBLIC_GA_ID && <GoogleAnalytics gaId={process.env.NEXT_PUBLIC_GA_ID} />}
        <GaInternalTag />
        <ErrorReporter />
      </body>
    </html>
  );
}

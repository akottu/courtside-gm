import type { Metadata } from "next";
import { PREVIEW, PREVIEW_DESCRIPTION, PREVIEW_TITLE, SCREENSHOTS } from "@/app/_shared/seo";
import localFont from "next/font/local";
import { jerseyFontVariables } from "@/app/fonts/jerseyFonts";
import { siteFontVariables } from "@/app/fonts/siteFonts";
import { Analytics } from "@vercel/analytics/react";
import { GoogleAnalytics } from "@next/third-parties/google";
import "@/components/kit/theme.css";
import "./globals.css";
import { SITE_URL } from "@/content/site";
import ChooseGmName from "@/components/site/ChooseGmName";
import ErrorReporter from "@/components/site/ErrorReporter";
import GaInternalTag from "@/components/site/GaInternalTag";
import PoolDataSetup from "@/components/site/PoolDataSetup";
import AchievementToasts from "@/components/progression/AchievementToasts";
import { AchievementsProvider } from "@/hooks/AchievementsContext";
import { AuthProvider } from "@/hooks/AuthContext";
import { GameProvider } from "@/hooks/GameContext";
import ActiveGameGate from "@/components/play/ActiveGameGate";
import { SitePresenceProvider } from "@/hooks/sitePresence";
import { EFFECTS_BOOT } from "@/domain/progression/effects";
import { THEME_BOOT } from "@/domain/site/theme";

// Geist Sans: only the player silhouettes' lettering uses it (components/ui/PlayerSilhouette),
// so it isn't preloaded.
const geistSans = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-geist-sans",
  weight: "100 900",
  preload: false,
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

// What link previews show (iMessage, Slack, Discord, X): a plain title and line, plus the site's card of
// legends' jerseys (PREVIEW, src/app/_shared/seo). Search results use the title and description above them.
// Match, group and challenge links have their own cards (their opengraph-image.tsx).
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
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
    url: SITE_URL,
    siteName: "Courtside GM",
    title: PREVIEW_TITLE,
    description: PREVIEW_DESCRIPTION,
    locale: "en_US",
    images: PREVIEW,
  },
  twitter: {
    card: "summary_large_image",
    title: PREVIEW_TITLE,
    description: PREVIEW_DESCRIPTION,
    images: [PREVIEW[0].url],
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
        "@id": `${SITE_URL}/#game`,
        name: "Courtside GM",
        url: SITE_URL,
        description: DESCRIPTION,
        applicationCategory: "GameApplication",
        genre: ["Sports", "Strategy"],
        gamePlatform: "Web browser",
        operatingSystem: "Any",
        playMode: ["SinglePlayer", "MultiPlayer"],
        isAccessibleForFree: true,
        offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
        keywords: KEYWORDS.join(", "),
        image: `${SITE_URL}${PREVIEW[0].url}`,
        screenshot: SCREENSHOTS.map((s) => ({
          "@type": "ImageObject",
          url: `${SITE_URL}${s.url}`,
          width: s.width,
          height: s.height,
          caption: s.alt,
        })),
      },
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#site`,
        name: "Courtside GM",
        url: SITE_URL,
      },
    ],
  };

  return (
    // data-fx (the effects setting) and data-theme (light or dark) are set by the inline scripts below before the page paints.
    <html lang="en" suppressHydrationWarning>
      <body
        suppressHydrationWarning
        className={`${siteFontVariables} ${geistSans.variable} ${jerseyFontVariables} antialiased bg-background text-white`}
      >
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
        {/* The effects setting on <html data-fx> before anything paints (src/domain/progression/effects). */}
        <script dangerouslySetInnerHTML={{ __html: EFFECTS_BOOT }} />
        {/* Light or dark on <html data-theme> before anything paints (src/domain/site/theme). */}
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT }} />
        <PoolDataSetup />
        <AuthProvider>
          <AchievementsProvider>
            <AchievementToasts />
            <ChooseGmName />
            <SitePresenceProvider>
              <GameProvider>
                {children}
                <ActiveGameGate />
              </GameProvider>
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

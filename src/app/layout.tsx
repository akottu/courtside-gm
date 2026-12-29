import type { Metadata } from "next";
import { PREVIEW, PREVIEW_DESCRIPTION, PREVIEW_TITLE, SCREENSHOTS } from "@/app/_shared/seo";
import localFont from "next/font/local";
import { jerseyFontVariables } from "@/app/fonts/jerseyFonts";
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
import ActiveGameGate from "@/components/play/ActiveGameGate";
import { SitePresenceProvider } from "@/hooks/sitePresence";
import { EFFECTS_BOOT } from "@/domain/progression/effects";

// The site's type (SIL Open Font License, app/fonts/*-OFL.txt): Dosis for text (globals.css), Barlow Condensed
// for headings and the biggest text (font-display), Oxanium for numbers (font-mono). The wordmark and the result
// headline are in Courtside Varsity, the classic jersey block at full weight (font-jersey).
const dosisFont = localFont({
  src: "./fonts/Dosis-Variable.woff2",
  variable: "--font-dosis",
  weight: "200 800",
  display: "swap",
});
const oxaniumFont = localFont({
  src: "./fonts/Oxanium-Variable.woff2",
  variable: "--font-oxanium",
  weight: "200 800",
  display: "swap",
});
const varsityFont = localFont({
  src: "./fonts/CourtsideVarsity-Regular.woff2",
  variable: "--font-varsity",
  weight: "400",
});
// Geist Sans: only the player silhouettes' lettering uses it (components/ui/PlayerSilhouette),
// so it isn't preloaded.
const geistSans = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-geist-sans",
  weight: "100 900",
  preload: false,
});
// Headings (font-display) and the recap's headline: Barlow Condensed, a broadcast-style condensed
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

// What link previews show (iMessage, Slack, Discord, X): a plain title and line, plus the site's card of
// legends' jerseys (PREVIEW, src/app/_shared/seo). Search results use the title and description above them.
// Match, group and challenge links have their own cards (their opengraph-image.tsx).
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
        image: `https://www.courtsidegm.com${PREVIEW[0].url}`,
        screenshot: SCREENSHOTS.map((s) => ({
          "@type": "ImageObject",
          url: `https://www.courtsidegm.com${s.url}`,
          width: s.width,
          height: s.height,
          caption: s.alt,
        })),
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
    // data-fx (the effects setting) is set by the inline script below before the page paints.
    <html lang="en" suppressHydrationWarning>
      <body
        suppressHydrationWarning
        className={`${dosisFont.variable} ${oxaniumFont.variable} ${varsityFont.variable} ${geistSans.variable} ${recapFont.variable} ${jerseyFontVariables} antialiased bg-background text-white`}
      >
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
        {/* The effects setting on <html data-fx> before anything paints (src/domain/progression/effects). */}
        <script dangerouslySetInnerHTML={{ __html: EFFECTS_BOOT }} />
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

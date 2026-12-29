import localFont from "next/font/local";

// The site's type: one font per text style (tailwind.config.ts names the styles, font-<style>; the table there
// says which font each uses). Free Google fonts, saved here with Latin and Latin Extended letters (SIL Open Font
// License, app/fonts/<Font>-OFL.txt). Each is a CSS variable, --font-<name>, that the styles read.
// The fonts on nearly every page are preloaded; the rest load when a page first shows them.

// Body text and recap stories.
const zillaSlab = localFont({
  src: [
    { path: "./ZillaSlab-400.woff2", weight: "400", style: "normal" },
    { path: "./ZillaSlab-400Italic.woff2", weight: "400", style: "italic" },
    { path: "./ZillaSlab-600.woff2", weight: "600", style: "normal" },
    { path: "./ZillaSlab-700.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-zilla-slab",
  display: "swap",
});
// Page titles and the result headline (capitals only).
const bungee = localFont({
  src: "./Bungee-Regular.woff2",
  variable: "--font-bungee",
  weight: "400",
  display: "swap",
});
// Card and challenge titles, modes and pools.
const bungeeInline = localFont({
  src: "./BungeeInline-Regular.woff2",
  variable: "--font-bungee-inline",
  weight: "400",
  display: "swap",
  preload: false,
});
// Section labels.
const rye = localFont({
  src: "./Rye-Regular.woff2",
  variable: "--font-rye",
  weight: "400",
  display: "swap",
  preload: false,
});
// Player nicknames.
const metalMania = localFont({
  src: "./MetalMania-Regular.woff2",
  variable: "--font-metal-mania",
  weight: "400",
  display: "swap",
  preload: false,
});
// Table headers, badges and everyday numbers.
const graduate = localFont({
  src: "./Graduate-Regular.woff2",
  variable: "--font-graduate",
  weight: "400",
  display: "swap",
});
// Small print, and the wordmark's black italic.
const barlowCondensed = localFont({
  src: [
    { path: "./BarlowCondensed-Regular.woff2", weight: "400", style: "normal" },
    { path: "./BarlowCondensed-Medium.woff2", weight: "500", style: "normal" },
    { path: "./BarlowCondensed-SemiBold.woff2", weight: "600", style: "normal" },
    { path: "./BarlowCondensed-Bold.woff2", weight: "700", style: "normal" },
    // Latin subset only: the wordmark.
    { path: "./BarlowCondensed-BlackItalic.woff2", weight: "900", style: "italic" },
  ],
  variable: "--font-barlow-condensed",
  display: "swap",
});
// Player names (capitals only).
const bebasNeue = localFont({
  src: "./BebasNeue-Regular.woff2",
  variable: "--font-bebas-neue",
  weight: "400",
  display: "swap",
  preload: false,
});
// Usernames and team names.
const russoOne = localFont({
  src: "./RussoOne-Regular.woff2",
  variable: "--font-russo-one",
  weight: "400",
  display: "swap",
  preload: false,
});
// Buttons, tabs and pills.
const titilliumWeb = localFont({
  src: [
    { path: "./TitilliumWeb-400.woff2", weight: "400", style: "normal" },
    { path: "./TitilliumWeb-600.woff2", weight: "600", style: "normal" },
    { path: "./TitilliumWeb-700.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-titillium-web",
  display: "swap",
});
// Money (budgets, bids, prices, coins), the bid keypad and big numbers.
const oxanium = localFont({
  src: "./Oxanium-Variable.woff2",
  variable: "--font-oxanium",
  weight: "200 800",
  display: "swap",
});
// Recap headlines.
const bangers = localFont({
  src: "./Bangers-Regular.woff2",
  variable: "--font-bangers",
  weight: "400",
  display: "swap",
  preload: false,
});

export const siteFontVariables = [
  zillaSlab,
  bungee,
  bungeeInline,
  rye,
  metalMania,
  graduate,
  barlowCondensed,
  bebasNeue,
  russoOne,
  titilliumWeb,
  oxanium,
  bangers,
]
  .map((f) => f.variable)
  .join(" ");

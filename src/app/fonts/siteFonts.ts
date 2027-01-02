import localFont from "next/font/local";

// The site's type: one font per text style (tailwind.config.ts names the styles, font-<style>; the table there
// says which font each uses). Free Google fonts, saved here with Latin and Latin Extended letters (SIL Open Font
// License, app/fonts/<Font>-OFL.txt). Each is a CSS variable, --font-<name>, that the styles read.
// The fonts on nearly every page are preloaded; the rest load when a page first shows them.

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
// Player nicknames.
const metalMania = localFont({
  src: "./MetalMania-Regular.woff2",
  variable: "--font-metal-mania",
  weight: "400",
  display: "swap",
  preload: false,
});
// Small print and badges: Titillium Web's italic, drawn 8% smaller than its size (size-adjust) so it reads as
// fine print beside body text. Its own family, with the italic faces as its normal style, so a small line that
// takes another font (font-num, font-money) isn't slanted with it.
const titilliumSmall = localFont({
  src: [
    { path: "./TitilliumWeb-400-Italic.woff2", weight: "400", style: "normal" },
    { path: "./TitilliumWeb-600-Italic.woff2", weight: "600", style: "normal" },
    { path: "./TitilliumWeb-700-Italic.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-titillium-small",
  declarations: [{ prop: "size-adjust", value: "92%" }],
  display: "swap",
});
// Usernames, team names and section labels.
const russoOne = localFont({
  src: "./RussoOne-Regular.woff2",
  variable: "--font-russo-one",
  weight: "400",
  display: "swap",
  preload: false,
});
// Body text, recap stories, buttons, tabs and pills.
const titilliumWeb = localFont({
  src: [
    { path: "./TitilliumWeb-400.woff2", weight: "400", style: "normal" },
    { path: "./TitilliumWeb-600.woff2", weight: "600", style: "normal" },
    { path: "./TitilliumWeb-700.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-titillium-web",
  display: "swap",
});
// Money (budgets, bids, prices, the bid keypad), coins, a team's power, table headers and every other number.
const oxanium = localFont({
  src: "./Oxanium-Variable.woff2",
  variable: "--font-oxanium",
  weight: "200 800",
  display: "swap",
});
// Player names, everywhere (the draft card's too).
const teko = localFont({
  src: "./Teko-600.woff2",
  variable: "--font-teko",
  weight: "600",
  display: "swap",
  preload: false,
});
// Player ratings, big and small (thickened in globals.css: it comes in one weight).
const aladin = localFont({
  src: "./Aladin-Regular.woff2",
  variable: "--font-aladin",
  weight: "400",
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
  bungee,
  bungeeInline,
  metalMania,
  titilliumSmall,
  russoOne,
  titilliumWeb,
  oxanium,
  teko,
  aladin,
  bangers,
]
  .map((f) => f.variable)
  .join(" ");

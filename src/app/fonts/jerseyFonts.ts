import localFont from "next/font/local";
import type { JerseyFont } from "@/domain/progression/jerseyFonts";

// The jersey fonts (src/domain/progression/jerseyFonts): lightened copies of free fonts, digits and capitals only
// (scripts/fonts; SIL Open Font License, app/fonts/jersey/OFL.txt). Each is a CSS variable, --font-jersey-<name>,
// that components/ui/JerseyArt reads; none is preloaded, and a browser fetches one only when a jersey shows it.
// size-adjust makes every font's digits as tall as the classic block's (build_jersey_fonts.py prints them).

const classic = localFont({
  src: "./jersey/classic.woff2",
  variable: "--font-jersey-classic",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "size-adjust", value: "100.0%" }],
});
const rounded = localFont({
  src: "./jersey/rounded.woff2",
  variable: "--font-jersey-rounded",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "size-adjust", value: "125.0%" }],
});
const retro = localFont({
  src: "./jersey/retro.woff2",
  variable: "--font-jersey-retro",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "size-adjust", value: "118.1%" }],
});
const slant = localFont({
  src: "./jersey/slant.woff2",
  variable: "--font-jersey-slant",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "size-adjust", value: "108.1%" }],
});
const italic = localFont({
  src: "./jersey/italic.woff2",
  variable: "--font-jersey-italic",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "size-adjust", value: "122.2%" }],
});
const square = localFont({
  src: "./jersey/square.woff2",
  variable: "--font-jersey-square",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "size-adjust", value: "107.4%" }],
});
const wide = localFont({
  src: "./jersey/wide.woff2",
  variable: "--font-jersey-wide",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "size-adjust", value: "108.3%" }],
});
const angled = localFont({
  src: "./jersey/angled.woff2",
  variable: "--font-jersey-angled",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "size-adjust", value: "108.2%" }],
});
const condensed = localFont({
  src: "./jersey/condensed.woff2",
  variable: "--font-jersey-condensed",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "size-adjust", value: "105.9%" }],
});
const tall = localFont({
  src: "./jersey/tall.woff2",
  variable: "--font-jersey-tall",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "size-adjust", value: "93.3%" }],
});
const block = localFont({
  src: "./jersey/block.woff2",
  variable: "--font-jersey-block",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "size-adjust", value: "104.5%" }],
});
const rough = localFont({
  src: "./jersey/rough.woff2",
  variable: "--font-jersey-rough",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "size-adjust", value: "104.0%" }],
});
const comic = localFont({
  src: "./jersey/comic.woff2",
  variable: "--font-jersey-comic",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "size-adjust", value: "107.5%" }],
});
const brush = localFont({
  src: "./jersey/brush.woff2",
  variable: "--font-jersey-brush",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "size-adjust", value: "89.0%" }],
});
const soft = localFont({
  src: "./jersey/soft.woff2",
  variable: "--font-jersey-soft",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "size-adjust", value: "111.8%" }],
});
const deco = localFont({
  src: "./jersey/deco.woff2",
  variable: "--font-jersey-deco",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "size-adjust", value: "106.9%" }],
});
const western = localFont({
  src: "./jersey/western.woff2",
  variable: "--font-jersey-western",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "size-adjust", value: "95.7%" }],
});
const euro = localFont({
  src: "./jersey/euro.woff2",
  variable: "--font-jersey-euro",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "size-adjust", value: "109.7%" }],
});
const tight = localFont({
  src: "./jersey/tight.woff2",
  variable: "--font-jersey-tight",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "size-adjust", value: "115.1%" }],
});
const racer = localFont({
  src: "./jersey/racer.woff2",
  variable: "--font-jersey-racer",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "size-adjust", value: "95.9%" }],
});
const stencil = localFont({
  src: "./jersey/stencil.woff2",
  variable: "--font-jersey-stencil",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "size-adjust", value: "109.0%" }],
});
const fat = localFont({
  src: "./jersey/fat.woff2",
  variable: "--font-jersey-fat",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "size-adjust", value: "108.2%" }],
});

const FONTS: Record<JerseyFont, { variable: string }> = {
  classic,
  rounded,
  retro,
  slant,
  italic,
  square,
  wide,
  angled,
  condensed,
  tall,
  block,
  rough,
  comic,
  brush,
  soft,
  deco,
  western,
  euro,
  tight,
  racer,
  stencil,
  fat,
};

/** The class names that define every jersey font's variable (on the page's body). */
export const jerseyFontVariables = Object.values(FONTS)
  .map((f) => f.variable)
  .join(" ");

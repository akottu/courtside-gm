import "server-only";

/**
 * The link-preview cards' fonts (static WOFF copies of the site's: scripts/fonts/build_card_fonts.py), in the shape
 * next/og takes. Barlow Condensed for headings, Dosis for text, Oxanium for numbers, Courtside Varsity for the
 * wordmark's GM.
 */
const FILES = [
  { name: "Barlow Condensed", weight: 700, url: new URL("./fonts/barlow-condensed-700.woff", import.meta.url) },
  { name: "Dosis", weight: 500, url: new URL("./fonts/dosis-500.woff", import.meta.url) },
  { name: "Dosis", weight: 700, url: new URL("./fonts/dosis-700.woff", import.meta.url) },
  { name: "Oxanium", weight: 600, url: new URL("./fonts/oxanium-600.woff", import.meta.url) },
  { name: "Courtside Varsity", weight: 400, url: new URL("./fonts/varsity.woff", import.meta.url) },
] as const;

let loaded: Promise<{ name: string; data: ArrayBuffer; weight: 400 | 500 | 600 | 700; style: "normal" }[]> | null =
  null;
export function cardFonts() {
  loaded ??= Promise.all(
    FILES.map(async (f) => ({
      name: f.name,
      weight: f.weight,
      style: "normal" as const,
      data: await fetch(f.url).then((r) => r.arrayBuffer()),
    })),
  );
  return loaded;
}

import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

/**
 * The link-preview cards' fonts (static WOFF copies of the site's: scripts/fonts/build_card_fonts.py), in the shape
 * next/og takes, in the site's styles (tailwind.config.ts): Bungee for the headline, Rye for the label over it, Zilla Slab
 * for text, Titillium Web for the button, Oxanium for numbers (800 for the score and the wordmark's GM), Barlow
 * Condensed Black Italic for the wordmark's COURTSIDE.
 * The files are read from disk: the route runs on Node (an edge bundle with them went over Vercel's 1 MB limit),
 * and next.config.mjs traces src/server/share into it.
 */
const DIR = join(process.cwd(), "src/server/share/fonts");
const FILES = [
  { name: "Bungee", weight: 400, file: "bungee-400.woff" },
  { name: "Rye", weight: 400, file: "rye-400.woff" },
  { name: "Zilla Slab", weight: 400, file: "zilla-slab-400.woff" },
  { name: "Titillium Web", weight: 700, file: "titillium-web-700.woff" },
  { name: "Oxanium", weight: 600, file: "oxanium-600.woff" },
  { name: "Oxanium", weight: 800, file: "oxanium-800.woff" },
  { name: "Barlow Condensed", weight: 900, style: "italic", file: "barlow-condensed-900-italic.woff" },
] as const;

type CardFont = { name: string; data: ArrayBuffer; weight: 400 | 600 | 700 | 800 | 900; style: "normal" | "italic" };
let loaded: Promise<CardFont[]> | null = null;
export function cardFonts() {
  loaded ??= Promise.all(
    FILES.map(async (f) => ({
      name: f.name,
      weight: f.weight,
      style: "style" in f ? f.style : ("normal" as const),
      data: toArrayBuffer(await readFile(join(DIR, f.file))),
    })),
  );
  return loaded;
}

/** A file's bytes as the ArrayBuffer next/og and opentype take (a Buffer can be a view on a shared pool). */
export function toArrayBuffer(b: Buffer): ArrayBuffer {
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
}

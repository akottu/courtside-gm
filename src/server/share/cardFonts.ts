import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

/**
 * The link-preview cards' fonts (static WOFF copies of the site's: scripts/fonts/build_card_fonts.py), in the shape
 * next/og takes. Barlow Condensed for headings, Dosis for text, Oxanium for numbers, Courtside Varsity for the
 * wordmark's GM.
 * The files are read from disk: the route runs on Node (an edge bundle with them went over Vercel's 1 MB limit),
 * and next.config.mjs traces src/server/share into it.
 */
const DIR = join(process.cwd(), "src/server/share/fonts");
const FILES = [
  { name: "Barlow Condensed", weight: 700, file: "barlow-condensed-700.woff" },
  { name: "Dosis", weight: 500, file: "dosis-500.woff" },
  { name: "Dosis", weight: 700, file: "dosis-700.woff" },
  { name: "Oxanium", weight: 600, file: "oxanium-600.woff" },
  { name: "Courtside Varsity", weight: 400, file: "varsity.woff" },
] as const;

let loaded: Promise<{ name: string; data: ArrayBuffer; weight: 400 | 500 | 600 | 700; style: "normal" }[]> | null =
  null;
export function cardFonts() {
  loaded ??= Promise.all(
    FILES.map(async (f) => ({
      name: f.name,
      weight: f.weight,
      style: "normal" as const,
      data: toArrayBuffer(await readFile(join(DIR, f.file))),
    })),
  );
  return loaded;
}

/** A file's bytes as the ArrayBuffer next/og and opentype take (a Buffer can be a view on a shared pool). */
export function toArrayBuffer(b: Buffer): ArrayBuffer {
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
}

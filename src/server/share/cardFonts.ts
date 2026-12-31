import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

/**
 * The link-preview cards' fonts (static WOFF copies of the site's: scripts/fonts/build_card_fonts.py), in the shape
 * next/og takes, in the site's styles (tailwind.config.ts): Bungee for the headline, Russo One for the label over it, Zilla Slab
 * for text, Titillium Web for the button, Spicy Rice (the rating face) for the big score and ZCOOL QingKe HuangYou (the money
 * face) for the address. The wordmark is Bungee too.
 * The files are read from disk: the route runs on Node (an edge bundle with them went over Vercel's 1 MB limit),
 * and next.config.mjs traces src/server/share into it.
 */
const DIR = join(process.cwd(), "src/server/share/fonts");
const FILES = [
  { name: "Bungee", weight: 400, file: "bungee-400.woff" },
  { name: "Russo One", weight: 400, file: "russo-one-400.woff" },
  { name: "Zilla Slab", weight: 400, file: "zilla-slab-400.woff" },
  { name: "Titillium Web", weight: 700, file: "titillium-web-700.woff" },
  { name: "Spicy Rice", weight: 400, file: "spicy-rice-400.woff" },
  { name: "ZCOOL QingKe HuangYou", weight: 400, file: "zcool-400.woff" },
] as const;

type CardFont = { name: string; data: ArrayBuffer; weight: 400 | 600 | 700 | 800; style: "normal" };
let loaded: Promise<CardFont[]> | null = null;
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

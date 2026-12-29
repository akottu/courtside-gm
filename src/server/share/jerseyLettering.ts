import "server-only";
import opentype from "opentype.js";
import type { JerseyFont } from "@/domain/progression/jerseyFonts";
import { arcLayout, pointOnArc, type JerseyText, type LetteringOutliner } from "@/domain/progression/jerseyText";

/**
 * Jersey lettering for the link-preview cards: Satori (next/og) can't set an SVG's text in the page's fonts, so the
 * cards trace each letter into an outline from the jersey fonts (WOFF copies in ./jersey, scripts/fonts), placed as
 * a browser places the text (components/ui/JerseySvg): the number centered with its middle on the line, the word
 * along its arc, letter-spaced, squeezed when it's long.
 */

// Each font is its own file next to this one, bundled with the route that draws the card.
const FONT_URLS: Record<JerseyFont, URL> = {
  classic: new URL("./jersey/classic.woff", import.meta.url),
  rounded: new URL("./jersey/rounded.woff", import.meta.url),
  retro: new URL("./jersey/retro.woff", import.meta.url),
  slant: new URL("./jersey/slant.woff", import.meta.url),
  italic: new URL("./jersey/italic.woff", import.meta.url),
  square: new URL("./jersey/square.woff", import.meta.url),
  wide: new URL("./jersey/wide.woff", import.meta.url),
  angled: new URL("./jersey/angled.woff", import.meta.url),
  condensed: new URL("./jersey/condensed.woff", import.meta.url),
  tall: new URL("./jersey/tall.woff", import.meta.url),
  block: new URL("./jersey/block.woff", import.meta.url),
  rough: new URL("./jersey/rough.woff", import.meta.url),
  comic: new URL("./jersey/comic.woff", import.meta.url),
  brush: new URL("./jersey/brush.woff", import.meta.url),
  soft: new URL("./jersey/soft.woff", import.meta.url),
  deco: new URL("./jersey/deco.woff", import.meta.url),
  western: new URL("./jersey/western.woff", import.meta.url),
  euro: new URL("./jersey/euro.woff", import.meta.url),
  tight: new URL("./jersey/tight.woff", import.meta.url),
  racer: new URL("./jersey/racer.woff", import.meta.url),
  stencil: new URL("./jersey/stencil.woff", import.meta.url),
  fat: new URL("./jersey/fat.woff", import.meta.url),
};

const loaded = new Map<JerseyFont, Promise<opentype.Font>>();
function load(font: JerseyFont): Promise<opentype.Font> {
  let f = loaded.get(font);
  if (!f) {
    f = fetch(FONT_URLS[font])
      .then((r) => r.arrayBuffer())
      .then((b) => opentype.parse(b));
    loaded.set(font, f);
  }
  return f;
}

type Cmd = opentype.PathCommand;
const num = (v: number) => (Math.round(v * 100) / 100).toString();

/** A path's commands as SVG path data, each point moved by `move`. */
function pathData(commands: readonly Cmd[], move: (x: number, y: number) => [number, number]): string {
  let d = "";
  for (const c of commands) {
    if (c.type === "Z") {
      d += "Z";
      continue;
    }
    const [x, y] = move(c.x, c.y);
    if (c.type === "M" || c.type === "L") d += `${c.type}${num(x)} ${num(y)}`;
    else if (c.type === "Q") {
      const [x1, y1] = move(c.x1, c.y1);
      d += `Q${num(x1)} ${num(y1)} ${num(x)} ${num(y)}`;
    } else if (c.type === "C") {
      const [x1, y1] = move(c.x1, c.y1);
      const [x2, y2] = move(c.x2, c.y2);
      d += `C${num(x1)} ${num(y1)} ${num(x2)} ${num(y2)} ${num(x)} ${num(y)}`;
    }
  }
  return d;
}

/** Each letter's glyph and width at the size, its kerning with the next folded in. */
function letters(font: opentype.Font, text: string, size: number) {
  const scale = size / font.unitsPerEm;
  const glyphs = font.stringToGlyphs(text);
  return glyphs.map((g, i) => {
    const kern = i + 1 < glyphs.length ? font.getKerningValue(g, glyphs[i + 1]) : 0;
    return { glyph: g, advance: ((g.advanceWidth ?? 0) + kern) * scale };
  });
}

function trace(font: opentype.Font, text: JerseyText): string {
  const ls = letters(font, text.text, text.size);
  if (text.kind === "line") {
    // dominant-baseline: middle puts the baseline half the x-height below the line.
    const xHeight = (font.tables.os2?.sxHeight ?? font.unitsPerEm / 2) / font.unitsPerEm;
    const baseline = text.y + (xHeight * text.size) / 2;
    let x = text.x - ls.reduce((s, l) => s + l.advance, 0) / 2;
    return ls
      .map((l) => {
        const d = l.glyph.getPath(x, baseline, text.size).toPathData(2);
        x += l.advance;
        return d;
      })
      .join("");
  }
  const layout = arcLayout(
    text,
    ls.map((l) => l.advance),
  );
  return ls
    .map((l, i) => {
      const { center, squeeze } = layout[i];
      const at = pointOnArc(text.arc, center);
      const cos = Math.cos(at.angle);
      const sin = Math.sin(at.angle);
      // The glyph drawn around its own center on the baseline, squeezed, then turned to the arc and set on it.
      const glyph = l.glyph.getPath(-l.advance / 2, 0, text.size).commands;
      return pathData(glyph, (x, y) => {
        const sx = x * squeeze;
        return [at.x + sx * cos - y * sin, at.y + sx * sin + y * cos];
      });
    })
    .join("");
}

/** An outliner for jerseys in these fonts (load every font a card's jerseys use first). */
export async function jerseyOutliner(fonts: readonly JerseyFont[]): Promise<LetteringOutliner> {
  const ready = new Map<JerseyFont, opentype.Font>();
  await Promise.all(Array.from(new Set(fonts)).map(async (f) => ready.set(f, await load(f))));
  return (text) => {
    const font = ready.get(text.font);
    return font ? trace(font, text) : "";
  };
}

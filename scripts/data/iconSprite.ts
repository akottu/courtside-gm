/** The icon sprite's content and file name, from src/components/ui/iconPaths.ts. */
import { createHash } from "node:crypto";
import { ICON_PATHS } from "@/components/ui/iconPaths";

export function iconSprite(): { svg: string; file: string } {
  const symbols = Object.entries(ICON_PATHS)
    .map(([name, d]) => `<symbol id="${name}" viewBox="0 -960 960 960"><path d="${d}"/></symbol>`)
    .join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg">${symbols}</svg>\n`;
  const hash = createHash("sha256").update(svg).digest("hex").slice(0, 10);
  return { svg, file: `sprite-${hash}.svg` };
}

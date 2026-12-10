// The gameplay screenshots the site shares (SCREENSHOTS, src/app/_shared/seo.ts): each is in public/ as a
// PNG of the size it's declared at, so link previews and the structured data never point at a missing or
// mis-sized image. Retake them with scripts/share/capture-screenshots.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PREVIEW, SCREENSHOTS } from "@/app/_shared/seo";

/** A PNG's width and height, from its header. */
function pngSize(file: string): { width: number; height: number } {
  const b = readFileSync(file);
  assert.equal(b.subarray(1, 4).toString("ascii"), "PNG", `${file} isn't a PNG`);
  return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
}

test("every shared screenshot is in public/ at the size it's declared", () => {
  for (const s of SCREENSHOTS) {
    const file = join(process.cwd(), "public", s.url);
    assert.ok(existsSync(file), `${s.url} is missing from public/`);
    assert.deepEqual(pngSize(file), { width: s.width, height: s.height }, s.url);
  }
});

test("the link preview is one of the screenshots, at the size previews expect", () => {
  assert.ok(SCREENSHOTS.includes(PREVIEW[0]));
  assert.deepEqual([PREVIEW[0].width, PREVIEW[0].height], [1200, 630]);
});

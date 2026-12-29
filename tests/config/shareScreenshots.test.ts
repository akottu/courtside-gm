// The gameplay screenshots the site shares (SCREENSHOTS, src/app/_shared/seo.ts): each is in public/ as a
// PNG of the size it's declared at, so the structured data never points at a missing or mis-sized image.
// Retake them with scripts/share/capture-screenshots.mjs. And the link preview, the site's card.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PREVIEW, previewFor, SCREENSHOTS } from "@/app/_shared/seo";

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

test("the link preview is the site's card (app/og/home), at the size previews expect; a dated one for a day", () => {
  assert.equal(PREVIEW[0].url, "/og/home");
  assert.ok(existsSync(join(process.cwd(), "src/app/og/home/route.tsx")));
  assert.deepEqual([PREVIEW[0].width, PREVIEW[0].height], [1200, 630]);
  assert.deepEqual(previewFor("2027-01-05"), [{ ...PREVIEW[0], url: "/og/home?d=2027-01-05" }]);
});

/**
 * Configuration: every puzzle on the home page (src/domain/modes/puzzles.ts)
 * names an icon that exists and links to a page that exists.
 */
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { ICON_PATHS } from "@/components/ui/iconPaths";
import { PUZZLES } from "@/domain/modes/puzzles";

test("every puzzle's icon is a real icon and its page exists", () => {
  for (const p of PUZZLES) {
    assert.ok(p.icon in ICON_PATHS, `${p.id}: no icon "${p.icon}"`);
    // A page may sit in a route group, (site) here, which isn't part of its URL.
    const page = ["", "(site)"].some((g) => existsSync(join(process.cwd(), "src/app", g, p.href, "page.tsx")));
    assert.ok(page, `${p.id}: no page at ${p.href}`);
  }
  assert.equal(new Set(PUZZLES.map((p) => p.id)).size, PUZZLES.length);
});

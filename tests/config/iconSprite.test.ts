/** Configuration: the icon sprite <Icon> points at holds every icon in iconPaths.ts, as built. */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { ICON_PATHS } from "@/components/ui/iconPaths";
import { ICON_SPRITE } from "@/components/ui/iconSprite";
import { iconSprite } from "../../scripts/data/iconSprite";

test("config: the sprite <Icon> uses is built from today's iconPaths.ts (run scripts/data/build-icon-sprite.ts if not)", () => {
  const { svg, file } = iconSprite();
  assert.equal(ICON_SPRITE, `/icons/${file}`, "iconSprite.ts names an older sprite");
  const path = join(process.cwd(), "public", ICON_SPRITE);
  assert.ok(existsSync(path), `${ICON_SPRITE} is missing from public/`);
  assert.equal(readFileSync(path, "utf8"), svg);
});

test("config: every icon is a symbol in the sprite, by its name", () => {
  const svg = readFileSync(join(process.cwd(), "public", ICON_SPRITE), "utf8");
  const ids = Array.from(svg.matchAll(/<symbol id="([a-z0-9_]+)"/g), (m) => m[1]);
  assert.deepEqual(ids.sort(), Object.keys(ICON_PATHS).sort());
});

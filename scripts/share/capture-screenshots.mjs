// Takes the gameplay screenshots the site shares (public/screenshots/): the
// link-preview image and the ones listed in the structured data, so search
// engines and AI answers show the real game rather than whatever image search
// finds. Plays a CPU draft in a headless browser against a running build:
//
//   npm run build && npx next start -p 3130
//   BASE_URL=http://localhost:3130 node scripts/share/capture-screenshots.mjs
//
// Needs no sign-in or Supabase (CPU games run in the browser). 1200x630 is the
// size link previews expect.
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";

const BASE_URL = (process.env.BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");
const OUT = "public/screenshots";
const POOL = process.env.POOL ?? "modern-day";
const BIDS = ["6", "5", "7", "3", "2", "1"];

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });

async function dismissTutorial() {
  const dialog = page.getByRole("dialog", { name: "How to Play" });
  try {
    await dialog.waitFor({ state: "visible", timeout: 5_000 });
    await dialog.getByRole("button", { name: /Got it/ }).click();
    await dialog.waitFor({ state: "hidden", timeout: 5_000 });
  } catch {
    // Not shown in this browser: nothing to dismiss.
  }
}

await page.goto(`${BASE_URL}/draft?category=${POOL}`);
await dismissTutorial();
const bidButton = page.getByRole("button", { name: /^Bid \$\d+$/ });
const place = page.getByRole("button", { name: /Place here/ }).first();
const result = page.getByRole("heading", { level: 1, name: /YOU (WIN|LOSE)\b/ });
let rounds = 0;
const deadline = Date.now() + 180_000;
while (Date.now() < deadline) {
  await bidButton.or(place).or(result).first().waitFor({ state: "visible", timeout: 20_000 });
  if (await result.isVisible()) break;
  if (await place.isVisible()) {
    await place.click();
    continue;
  }
  await page.getByRole("button", { name: BIDS[Math.min(rounds, BIDS.length - 1)], exact: true }).click();
  // The draft board a couple of players in: a player up for bid, a bid typed in, rosters filling.
  if (rounds === 2) {
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${OUT}/draft.png` });
  }
  await bidButton.click();
  rounds++;
  await page.waitForTimeout(1_900);
}
await result.waitFor({ timeout: 20_000 });
await page.waitForTimeout(1_500);
await page.evaluate(() => window.scrollTo(0, 0));
await page.screenshot({ path: `${OUT}/result.png` });
await browser.close();
console.log(`${rounds} bids; wrote ${OUT}/draft.png and ${OUT}/result.png`);

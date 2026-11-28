import { chromium } from "playwright";

// The running app to test. Start it first (npm run dev), or point this at a preview URL.
const BASE_URL = process.env.BASE_URL ?? "http://localhost:3000";

const browser = await chromium.launch();
const page = await browser.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
page.on("console", (msg) => {
  if (msg.type() === "error") errors.push(`console: ${msg.text()}`);
});

await page.goto(`${BASE_URL}/draft?category=all-decades`, { waitUntil: "networkidle" });

let rounds = 0;
let sawAutoAdvanceMessage = false;
let userRosterFilledAt = null;

while (true) {
  rounds++;
  if (rounds > 60) throw new Error("Exceeded max rounds without reaching results — something is stuck");

  // If we've navigated to results, we're done.
  if (page.url().includes("/results")) break;

  const autoText = await page
    .locator("text=/drafting the rest automatically/")
    .first()
    .isVisible()
    .catch(() => false);
  if (autoText) {
    sawAutoAdvanceMessage = true;
    // No interaction needed — just wait for it to progress on its own.
    await page.waitForTimeout(500);
    continue;
  }

  const lockInVisible = await page
    .locator("text=Lock In Bid")
    .first()
    .isVisible()
    .catch(() => false);
  if (lockInVisible) {
    // Bid aggressively to fill the user's roster quickly.
    const input = page.locator('input[type="text"]');
    await input.fill("");
    await input.type("20");
    await page.keyboard.press("Enter");
    await page.waitForTimeout(1900); // reveal pause
    continue;
  }

  const placeHereVisible = await page
    .locator("text=Place here")
    .first()
    .isVisible()
    .catch(() => false);
  if (placeHereVisible) {
    await page.locator("text=Place here").first().click();
    await page.waitForTimeout(300);
    continue;
  }

  // Otherwise we're probably mid-reveal or mid-transition; just wait a bit.
  await page.waitForTimeout(400);
}

console.log(`Reached /results after ${rounds} polling rounds.`);
console.log("Saw auto-advance ('drafting the rest automatically') message:", sawAutoAdvanceMessage);
console.log("Final URL:", page.url());

const resultsVisible = await page
  .locator("text=Final Lineups")
  .first()
  .isVisible()
  .catch(() => false);
console.log("Results page rendered ('Final Lineups' visible):", resultsVisible);

console.log("\nConsole/page errors:", errors.length ? errors : "none");

let failures = 0;
if (!page.url().includes("/results")) {
  console.error("FAIL: never navigated to /results");
  failures++;
}
if (!resultsVisible) {
  console.error("FAIL: results page didn't render properly");
  failures++;
}
if (errors.length > 0) {
  console.error("FAIL: console/page errors occurred");
  failures++;
}

await browser.close();
process.exit(failures > 0 ? 1 : 0);

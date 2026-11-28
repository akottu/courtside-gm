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

// --- Test 1: auto-focus + Enter submits ---
await page.goto(`${BASE_URL}/draft?category=all-decades`, { waitUntil: "networkidle" });
try {
  await page.waitForSelector("text=Lock In Bid", { timeout: 8000 });
} catch (e) {
  console.log("DEBUG page content:", (await page.content()).slice(0, 2000));
  console.log("DEBUG console/page errors:", errors);
  throw e;
}

const activeElTag = await page.evaluate(() => {
  const el = document.activeElement;
  return el ? { tag: el.tagName, type: el.getAttribute("type") } : null;
});
console.log("Active element on player load:", activeElTag);
if (!activeElTag || activeElTag.tag !== "INPUT") {
  console.error("FAIL: bid text input is not auto-focused on new player");
}

// Type a number and press Enter (no click needed). Bid $0 (pass) so the
// user never wins this round — that would branch into the "placing" phase,
// which has no bid input to refocus and isn't what we're testing here.
await page.keyboard.type("0");
const valueAfterType = await page.locator('input[type="text"]').inputValue();
console.log("Input value after typing '0' without clicking:", valueAfterType);
await page.keyboard.press("Enter");

// Should transition to reveal phase
await page.waitForSelector("text=/wins the bid|Both passed|win the bid/", { timeout: 4000 }).catch(() => null);
const revealVisible = await page
  .locator("text=/wins the bid|Both passed|win the bid/")
  .first()
  .isVisible()
  .catch(() => false);
console.log("Reveal panel appeared after Enter key (no click):", revealVisible);
if (!revealVisible) console.error("FAIL: Enter key did not submit the bid");

// Wait for next round and check refocus
await page.waitForTimeout(2200);
const activeElTag2 = await page.evaluate(() => {
  const el = document.activeElement;
  return el ? { tag: el.tagName, type: el.getAttribute("type") } : null;
});
console.log("Active element on next player round:", activeElTag2);
if (!activeElTag2 || activeElTag2.tag !== "INPUT") {
  console.error("FAIL: bid input not re-focused after reveal advances to next player");
}

console.log("\nConsole/page errors so far:", errors.length ? errors : "none");
await browser.close();
process.exit(errors.length > 0 ? 1 : 0);

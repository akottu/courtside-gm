// Browser smoke test: plays a standard draft and one alternative mode through
// the real UI to their result screens, and checks a few static pages load.
//
//   npm run build && npx next start -p 3130
//   BASE_URL=http://localhost:3130 npm run test:e2e
//
// Needs no sign-in and no Supabase: CPU games run in the browser and simply
// aren't saved. Exits 1 on any uncaught page error or a game that never
// reaches its result.
import { chromium } from "playwright";

const BASE_URL = (process.env.BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");
// One draft, from first bid to result screen. Reveals take ~1.7s each (3.2s
// for a coin flip) and free end-of-draft transfers 1.6s each, so a standard
// draft is typically 20-40s.
const GAME_TIMEOUT_MS = 120_000;
// Longest the draft may sit with nothing for us to do before we call it stuck.
const STUCK_MS = 15_000;
// What we tap on the pad each round (the last one repeats): big early bids to
// win a few players (and get asked for a roster slot), small ones after.
// A digit above the remaining budget is ignored by the pad, leaving $0.
const BIDS = ["9", "7", "5", "3", "2", "1"];

class SmokeFailure extends Error {}

const started = Date.now();
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await context.newPage();

const pageErrors = [];
page.on("pageerror", (e) => pageErrors.push(`${page.url()}: ${e.message}`));
const consoleErrors = [];
page.on("console", (msg) => {
  if (msg.type() === "error") consoleErrors.push(`${page.url()}: ${msg.text()}`);
});

function fail(message) {
  throw new SmokeFailure(message);
}

function assertNoPageErrors(step) {
  if (pageErrors.length > 0) fail(`${step}: uncaught page error(s):\n  ${pageErrors.join("\n  ")}`);
}

/** The headline every result screen shows: "YOU WIN THE SERIES 4-2", "YOU LOSE 18-21". */
const resultHeading = () => page.getByRole("heading", { level: 1, name: /YOU (WIN|LOSE)\b/ });

/** Closes the first-visit "How to Play" dialog if it's up. */
async function dismissTutorial() {
  const dialog = page.getByRole("dialog", { name: "How to Play" });
  try {
    await dialog.waitFor({ state: "visible", timeout: 5_000 });
  } catch {
    return; // Already seen in this browser context: nothing to dismiss.
  }
  await dialog.getByRole("button", { name: /Got it/ }).click();
  await dialog.waitFor({ state: "hidden", timeout: 5_000 });
}

/**
 * Plays the draft on the current page until a result heading shows: bids from
 * BIDS on each player and takes the first offered roster slot on a win.
 * Returns the bids placed, bids won, slot picks and the result headline.
 */
async function playDraft(label) {
  const bidButton = page.getByRole("button", { name: /^Bid \$\d+$/ });
  const placeButton = page.getByRole("button", { name: /Place here/ }).first();
  const result = resultHeading();

  const deadline = Date.now() + GAME_TIMEOUT_MS;
  let rounds = 0;
  let wins = 0;
  let placements = 0;
  while (Date.now() < deadline) {
    const next = bidButton.or(placeButton).or(result).first();
    try {
      await next.waitFor({ state: "visible", timeout: STUCK_MS });
    } catch {
      const body = (
        await page
          .locator("main")
          .first()
          .innerText()
          .catch(() => "")
      ).slice(0, 800);
      fail(
        `${label}: draft stuck after ${rounds} bids (nothing to click for ${STUCK_MS / 1000}s).\n--- page ---\n${body}`,
      );
    }
    assertNoPageErrors(label);

    if (await result.isVisible()) {
      return { rounds, wins, placements, headline: (await result.innerText()).trim() };
    }

    if (await placeButton.isVisible()) {
      await placeButton.click();
      placements++;
      await placeButton.waitFor({ state: "hidden", timeout: 5_000 }).catch(() => {
        fail(`${label}: clicked "Place here" but the slot prompt stayed up.`);
      });
      continue;
    }

    if (await bidButton.isVisible()) {
      const digit = BIDS[Math.min(rounds, BIDS.length - 1)];
      await page.getByRole("button", { name: digit, exact: true }).click();
      const text = (await bidButton.innerText()).trim();
      if (text !== `Bid $${digit}` && text !== "Bid $0")
        fail(`${label}: bid pad shows "${text}" after tapping ${digit}.`);
      await bidButton.click();
      rounds++;
      // The bid resolves into a reveal naming the winner, a tie, or (on equal
      // bids in some modes) a coin flip that lands after ~1.6s. The reveal is
      // only up for ~1.7s, so grab a handle to it rather than re-querying.
      const reveal = await page
        .getByText(/^(You win the (bid|coin flip)!|CPU wins the (bid\.|coin flip!)|.* back in the pool\.)/)
        .first()
        .elementHandle({ timeout: 5_000 })
        .catch(() => fail(`${label}: clicked "${text}" but no bid result appeared (round ${rounds}).`));
      if ((await reveal.textContent())?.startsWith("You win")) wins++;
    }
  }
  fail(`${label}: no result screen within ${GAME_TIMEOUT_MS / 1000}s (${rounds} bids placed).`);
}

const summary = [];

async function standardDraft() {
  const t0 = Date.now();
  await page.goto(`${BASE_URL}/draft?category=modern-day`);
  await dismissTutorial();
  const { rounds, wins, placements, headline } = await playDraft("Standard draft");
  await page.waitForURL(/\/results(\b|$)|\/game\//, { timeout: 10_000 }).catch(() => {
    fail(`Standard draft: result shown but the URL is ${page.url()}, not /results.`);
  });
  const score = headline.match(/\b(\d)-(\d)\b/);
  if (!score || Math.max(Number(score[1]), Number(score[2])) !== 4) {
    fail(`Standard draft: expected a best-of-7 series score like "4-2" in "${headline}".`);
  }
  assertNoPageErrors("Standard draft results");
  summary.push(
    `Standard draft (modern-day): ${rounds} bids, ${wins} won, ${placements} slot picks -> "${headline}" in ${secs(t0)}`,
  );
}

async function blacktop() {
  const t0 = Date.now();
  await page.goto(`${BASE_URL}/blacktop?category=modern-day`);
  await dismissTutorial();
  const { rounds, wins, placements, headline } = await playDraft("Blacktop");
  // A single game to 21: "YOU WIN 21-17" / "YOU LOSE 19-21".
  const score = headline.match(/\b(\d+)-(\d+)\b/);
  if (!score || Math.max(Number(score[1]), Number(score[2])) < 21) {
    fail(`Blacktop: expected a game-to-21 score in "${headline}".`);
  }
  await page.getByText("Game to 21").first().waitFor({ timeout: 5_000 });
  assertNoPageErrors("Blacktop results");
  summary.push(
    `Blacktop 3v3 (modern-day): ${rounds} bids, ${wins} won, ${placements} slot picks -> "${headline}" in ${secs(t0)}`,
  );
}

async function staticPages() {
  for (const path of ["/", "/play/cpu", "/pools", "/how-to-play"]) {
    const res = await page.goto(`${BASE_URL}${path}`);
    if (!res || res.status() !== 200) fail(`${path}: HTTP ${res?.status() ?? "no response"}`);
    const h1 = page.locator("h1").first();
    await h1.waitFor({ timeout: 10_000 }).catch(() => fail(`${path}: no <h1> on the page.`));
    await page.waitForLoadState("networkidle").catch(() => {
      // Long-lived connections can keep the network busy; the h1 check above already passed.
    });
    assertNoPageErrors(path);
    summary.push(`${path}: "${(await h1.innerText()).trim().replace(/\s+/g, " ")}"`);
  }
  const res = await page.goto(`${BASE_URL}/no-such-page`);
  if (res?.status() !== 404) fail(`/no-such-page: expected HTTP 404, got ${res?.status()}`);
  await page
    .getByRole("heading", { level: 1, name: "That page doesn't exist" })
    .waitFor({ timeout: 10_000 })
    .catch(() => fail(`/no-such-page: "That page doesn't exist" not shown.`));
  assertNoPageErrors("/no-such-page");
  summary.push(`/no-such-page: 404 "That page doesn't exist"`);
}

function secs(t0) {
  return `${((Date.now() - t0) / 1000).toFixed(1)}s`;
}

let exitCode = 0;
try {
  await standardDraft();
  await blacktop();
  await staticPages();
  console.log(`Smoke test passed against ${BASE_URL} in ${secs(started)}`);
  for (const line of summary) console.log(`  ${line}`);
  if (consoleErrors.length > 0) {
    // Not a failure (e.g. Supabase isn't configured locally), but worth seeing.
    console.log(`  (${consoleErrors.length} console error(s); first: ${consoleErrors[0]})`);
  }
} catch (e) {
  exitCode = 1;
  console.error(`Smoke test FAILED against ${BASE_URL} after ${secs(started)}`);
  console.error(e instanceof SmokeFailure ? e.message : e);
  if (summary.length > 0) console.error(`Passed before the failure:\n  ${summary.join("\n  ")}`);
} finally {
  await browser.close();
}
process.exit(exitCode);

/**
 * Browser journeys that play a game against the CPU (tests/e2e/journeys/play/):
 * one driver that plays any draft screen to its result, and the checks shared by
 * the "play and save" journeys.
 *
 * The driver plays like a person would, through the real controls: the bid pad
 * (a third of what it may spend each time), "Place here" when a won player needs
 * a slot, the Falling Price "Grab" button, the Nomination picker, one Mystery
 * hint, and the Sealed List form. It stops at the result headline.
 */
import assert from "node:assert/strict";
import type { Browser, Locator } from "playwright";
import { allPoolIds, poolName } from "@/domain/players/pools";
import { assertNoPageErrors, signedInPage, visitorPage, waitSkippingPauses, type JourneyPage } from "./journey";
import { uniqueTag, useLocalStack } from "./localSupabase";
import { openModes } from "./modes";

/** Longest one game may take, first screen to result (Full GM drafts 26 players at ~2 s each). */
const GAME_TIMEOUT_MS = 240_000;
/** Longest the screen may offer nothing to do (reveals, CPU turns, free transfers) before the game is called stuck. */
const STUCK_MS = 30_000;

/** Every result headline the CPU games show, win or lose (src/app/<mode>/page.tsx, SeriesResult). */
const WIN_HEADLINE = /^(YOU WIN|UNDERDOG WINS|HELD ON)\b/;
const LOSE_HEADLINE = /^(YOU LOSE|CPU WINS|DEFICIT TOO DEEP|UPSET BY THE CPU)\b/;
const RESULT_HEADLINE =
  /^(YOU WIN|YOU LOSE|CPU WINS|UNDERDOG WINS|DEFICIT TOO DEEP|HELD ON|UPSET BY THE CPU)\b.*\d+-\d+/;

export interface PlayedGame {
  /** The result headline as shown, e.g. "YOU WIN THE SERIES 4-2" or "CPU WINS 4-1". */
  headline: string;
  won: boolean;
  /** The two numbers in the headline, in the order shown. */
  score: [number, number];
  bids: number;
  placements: number;
  grabs: number;
  nominations: number;
  /** Snake Draft: players picked. */
  picks: number;
  hints: number;
  sealedListLockedIn: boolean;
  /** Steal: players taken off the CPU. */
  steals: number;
  /** Mulligan: mulligans called. */
  mulligans: number;
  /** Franchise Tag: players tagged. */
  tags: number;
  /** You Cut, I Choose: splits locked in and teams taken. */
  cuts: number;
  chosen: number;
  /** Bidding War: dollars raised, and what the first few raise buttons said (to explain a run with none). */
  raises: number;
  raiseLabels: string[];
}

/** The number a pad bid should be: a third of what may be spent ($1 at least, $0 when nothing is left). */
const bidFor = (max: number) => (max <= 0 ? 0 : Math.max(1, Math.round(max / 3)));

async function visible(l: Locator): Promise<boolean> {
  // A screen can change mid-check (the element detaches): that counts as not visible, and the loop looks again.
  return l.isVisible().catch(() => false);
}

/**
 * Plays the draft on the current page until a result headline shows, and
 * returns what was done and the result. Fails on an uncaught page error, a
 * screen with nothing to do for STUCK_MS, or no result within GAME_TIMEOUT_MS.
 */
export async function playToResult(jp: JourneyPage, label: string): Promise<PlayedGame> {
  const { page } = jp;
  const result = page.getByRole("heading", { level: 1, name: RESULT_HEADLINE });
  const bidButton = page.getByRole("button", { name: /^Bid \$\d+$/ });
  const placeButton = page.getByRole("button", { name: /^Place here/ }).first();
  const grabButton = page.getByRole("button", { name: /^Grab him for \$\d+$/ });
  const nominationHelp = page.getByText("Pick who goes up for bid next", { exact: false });
  const snakeHelp = page.getByText(/^Tap a player and he.s yours/);
  const snakeBoard = page.getByRole("group", { name: "Players on the board" });
  const tagHelp = page.getByText("Tag one player, in secret");
  const pickHelp = page.getByText(/You won the pick for \$\d+: tap a player/);
  const lockIn = page.getByRole("button", { name: "Lock in my list" });
  const skip = page.getByRole("button", { name: "Skip to the result" });
  const positionHint = page.getByRole("button", { name: /^position/i });
  const stealButton = page.getByRole("button", { name: /^Steal (him|for \$\d+)$/ });
  const mulliganButton = page.getByRole("button", { name: "Mulligan", exact: true });
  const cutButton = page.getByRole("button", { name: /^(Lock in the split|Put \d+ more in Team A)$/ });
  const takeTeam = page.getByRole("button", { name: "Take Team A" });
  const raiseButton = page.getByRole("button", { name: /^Raise to \$\d+$/ });
  const dropButton = page.getByRole("button", { name: "Drop out" });

  const played: PlayedGame = {
    headline: "",
    won: false,
    score: [0, 0],
    bids: 0,
    placements: 0,
    grabs: 0,
    nominations: 0,
    picks: 0,
    hints: 0,
    sealedListLockedIn: false,
    steals: 0,
    mulligans: 0,
    tags: 0,
    cuts: 0,
    chosen: 0,
    raises: 0,
    raiseLabels: [],
  };
  const deadline = Date.now() + GAME_TIMEOUT_MS;
  const anything = result
    .or(bidButton)
    .or(placeButton)
    .or(grabButton)
    .or(nominationHelp)
    .or(snakeHelp)
    .or(tagHelp)
    .or(pickHelp)
    .or(lockIn)
    .or(skip)
    .or(stealButton)
    .or(mulliganButton)
    .or(cutButton)
    .or(takeTeam)
    .or(dropButton);
  while (Date.now() < deadline) {
    if (!(await waitSkippingPauses(page, anything, STUCK_MS))) {
      const body = (
        await page
          .locator("body")
          .innerText()
          .catch(() => "")
      ).slice(0, 800);
      throw new Error(
        `${label}: nothing to do for ${STUCK_MS / 1000}s after ${played.bids} bids.\n--- page ---\n${body}` +
          (jp.pageErrors.length > 0 ? `\n--- page errors ---\n${jp.pageErrors.join("\n")}` : ""),
      );
    }
    assertNoPageErrors(jp, label);

    if (await visible(result)) {
      played.headline = (await result.innerText()).trim();
      const nums = played.headline.match(/(\d+)-(\d+)/);
      assert.ok(nums, `${label}: no score in "${played.headline}"`);
      played.score = [Number(nums[1]), Number(nums[2])];
      if (WIN_HEADLINE.test(played.headline)) played.won = true;
      else assert.match(played.headline, LOSE_HEADLINE, `${label}: neither a win nor a loss: "${played.headline}"`);
      return played;
    }

    if (await visible(lockIn)) {
      // Sealed List: $5 on each of the first five players, $0 on the rest, then lock it in.
      const inputs = page.getByRole("textbox", { name: /^Bid on / });
      const n = await inputs.count();
      assert.ok(n >= 5, `${label}: the sealed list has ${n} players`);
      for (let i = 0; i < 5; i++) await inputs.nth(i).fill("5");
      await page.getByText(/^Listed \$25 across/).waitFor();
      await lockIn.click();
      await page.getByRole("button", { name: "Yes, lock it in" }).click();
      played.sealedListLockedIn = true;
      continue;
    }

    if (await visible(skip)) {
      await skip.click();
      await skip.waitFor({ state: "hidden" });
      continue;
    }

    if (await visible(nominationHelp)) {
      // Nomination: put up the best player on offer (the picker lists them best first).
      const picker = nominationHelp.locator("xpath=../..");
      await picker.getByRole("button").first().click();
      await nominationHelp.waitFor({ state: "hidden", timeout: 10_000 });
      played.nominations++;
      continue;
    }

    if (await visible(tagHelp)) {
      // Franchise Tag: tag the best player on the board (listed best first).
      await snakeBoard.getByRole("button").first().click();
      played.tags++;
      await tagHelp.waitFor({ state: "hidden", timeout: 10_000 });
      continue;
    }

    if (await visible(pickHelp)) {
      // Pick Auction: a won round's pick: take the best player on the board (listed best first).
      const options = snakeBoard.getByRole("button");
      await options.first().click();
      await pickHelp.waitFor({ state: "hidden", timeout: 10_000 });
      played.picks++;
      continue;
    }

    if (await visible(snakeHelp)) {
      // Snake Draft: take the best player on the board (listed best first), then wait for him to leave it.
      const options = snakeBoard.getByRole("button");
      const before = await options.count();
      await options.first().click();
      const until = Date.now() + 10_000;
      while (Date.now() < until && (await options.count()) >= before && (await visible(snakeHelp))) {
        await page.waitForTimeout(100);
      }
      played.picks++;
      continue;
    }

    if (await visible(dropButton)) {
      // Bidding War: raise up to $4 on each player, then drop out. The CPU can
      // answer between our check and the click; the loop reads the new state.
      const label = (await raiseButton.innerText().catch((e: Error) => `(${e.message.split("\n")[0]})`)) || "";
      if (played.raiseLabels.length < 3) played.raiseLabels.push(label);
      const next = Number(label.match(/\$(\d+)/)?.[1] ?? 0);
      const raise = next > 0 && next <= 4 && (await raiseButton.isEnabled().catch(() => false));
      await (raise ? raiseButton : dropButton).click({ timeout: 2_000 }).catch(() => {
        // The turn passed to the CPU (or the auction ended) before the click; nothing to do.
      });
      if (raise) played.raises++;
      continue;
    }

    if (await visible(stealButton)) {
      // Steal: take every player on offer (the draft stops offering once the steals are used).
      await stealButton.click();
      played.steals++;
      await stealButton.waitFor({ state: "hidden", timeout: 10_000 });
      continue;
    }

    if (await visible(cutButton)) {
      // You Cut, I Choose: move players from Team B into Team A until it has five, then lock it in.
      const teamB = page.getByRole("region", { name: "Team B" });
      for (let i = 0; i < 10 && !(await cutButton.innerText()).startsWith("Lock in"); i++) {
        await teamB.getByRole("button").first().click();
      }
      await cutButton.click();
      played.cuts++;
      await cutButton.waitFor({ state: "hidden", timeout: 10_000 });
      continue;
    }

    if (await visible(takeTeam)) {
      await takeTeam.click();
      played.chosen++;
      await takeTeam.waitFor({ state: "hidden", timeout: 10_000 });
      continue;
    }

    if (await visible(mulliganButton)) {
      // Mulligan: call it the first time it's offered (it's offered only while you have one).
      await mulliganButton.click();
      played.mulligans++;
      await mulliganButton.waitFor({ state: "hidden", timeout: 10_000 });
      continue;
    }

    if (await visible(placeButton)) {
      await placeButton.click();
      played.placements++;
      await placeButton.waitFor({ state: "hidden", timeout: 10_000 });
      continue;
    }

    if (await visible(grabButton)) {
      // Falling Price: grab as soon as he's affordable.
      await grabButton.click().catch(() => {
        // The CPU can grab him between our check and the click; the loop goes on either way.
      });
      played.grabs++;
      await grabButton.waitFor({ state: "hidden", timeout: 10_000 }).catch(() => {
        // Still up means the click landed after the round settled; the next pass sees the new state.
      });
      continue;
    }

    if (await visible(bidButton)) {
      // Mystery: buy the $1 position hint on the first player, and see it charged.
      const padBudget = async () =>
        Number(((await page.getByText(/^Budget \$\d+ · Max/).textContent()) ?? "").match(/\$(\d+)/)?.[1] ?? -1);
      if (played.hints === 0 && (await visible(positionHint)) && (await positionHint.isEnabled())) {
        const before = await padBudget();
        await positionHint.click();
        await page.getByText(/spent \$1$/).waitFor({ timeout: 10_000 });
        // The pad re-renders with the dollar taken off.
        await page.getByText(`Budget $${before - 1} · Max`, { exact: false }).waitFor({ timeout: 10_000 });
        played.hints++;
      }
      const max = await padBudget();
      const amount = bidFor(max);
      for (const d of String(amount)) await page.getByRole("button", { name: d, exact: true }).click();
      const text = (await bidButton.innerText()).trim();
      assert.equal(text, `Bid $${amount}`, `${label}: the pad shows "${text}" after typing ${amount} (budget $${max})`);
      await bidButton.click();
      played.bids++;
      await bidButton.waitFor({ state: "hidden", timeout: 10_000 });
    }
  }
  throw new Error(`${label}: no result within ${GAME_TIMEOUT_MS / 1000}s (${played.bids} bids).`);
}

/** The saved `series_result` for a headline's score: winner's count first ("4-2"). */
export const savedSeriesResult = ([a, b]: [number, number]) => `${Math.max(a, b)}-${Math.min(a, b)}`;

/** The names a pool can be shown under: what a fallback pool's label must be one of. */
export const POOL_NAMES: readonly string[] = ["Legends", ...allPoolIds().map((id) => poolName(id))];

export interface SavedGameRow {
  id: string;
  mode: string;
  category: string;
  series_result: string;
  user_won: boolean;
  user_roster: { name: string; bid_amount: number }[];
  series_log: { user_score: number; cpu_score: number }[];
  start_budget: number | null;
}

export interface SignedInGame {
  jp: JourneyPage;
  player: { id: string; email: string };
  coinsBefore: number;
  played: PlayedGame;
  /** The coins the result screen says were earned ("+N"). */
  coinsShown: number;
  /** Every game row the player has after the game. */
  games: SavedGameRow[];
  coinsAfter: number;
}

async function coinsOf(id: string): Promise<number> {
  const { data, error } = await useLocalStack().admin.from("profiles").select("coins").eq("id", id).single();
  if (error || !data) throw new Error(`profile ${id}: ${error?.message}`);
  return data.coins as number;
}

/**
 * Starting state: a new signed-in player (and their coins), with `openMode`
 * open as buying it leaves it (every mode but Standard is locked for a new
 * account: tests/e2e/journeys/play/modeGate.test.ts). Action: opens `url` and
 * plays the game to its result. Then waits for the save indicator to say the
 * game is saved (`savedText`) and reads the coins it shows, the player's games
 * and their coins from the database.
 */
export async function playSignedIn(
  browser: Browser,
  url: string,
  label: string,
  savedText: RegExp,
  openMode?: string,
): Promise<SignedInGame> {
  const jp = await signedInPage(browser, `${uniqueTag()} ${label} GM`);
  const player = jp.player!;
  if (openMode) await openModes(player.id, openMode);
  const coinsBefore = await coinsOf(player.id);

  // What the rewards route answered, to say why when the coins don't show.
  const rewards: string[] = [];
  jp.page.on("response", (r) => {
    if (r.url().includes("/api/games/rewards")) {
      void r.text().then(
        (body) => rewards.push(`${r.status()} ${body.slice(0, 300)}`),
        () => rewards.push(`${r.status()} (no body)`),
      );
    }
  });
  await jp.page.goto(url);
  const played = await playToResult(jp, label);

  const saved = jp.page.getByText(savedText);
  await saved.waitFor({ timeout: 30_000 });
  // The coins line sits under the "saved" line, in the indicator's own box (ModeSaveIndicator, GameSaveIndicator).
  const indicator = saved.locator("xpath=ancestor::div[2]");
  const coinsText = await indicator
    // The Coins mark: "+", the coin icon, the amount, and " coins" for screen readers.
    .getByText(/^\+[\d,]+( coins)?$/)
    .innerText({ timeout: 10_000 })
    .catch((e: Error) => {
      throw new Error(
        `${label}: no coins shown after "saved". /api/games/rewards answered: ${rewards.join(" | ") || "nothing"}\n${e.message}`,
      );
    });
  assertNoPageErrors(jp, `${label} saved`);

  const { data, error } = await useLocalStack()
    .admin.from("games")
    .select("id, mode, category, series_result, user_won, user_roster, series_log, start_budget")
    .eq("user_id", player.id);
  if (error) throw new Error(`games: ${error.message}`);
  return {
    jp,
    player,
    coinsBefore,
    played,
    coinsShown: Number(coinsText.replace(/[^\d]/g, "")),
    games: (data ?? []) as SavedGameRow[],
    coinsAfter: await coinsOf(player.id),
  };
}

/**
 * Ending-state checks for a signed-in game: exactly one game saved for the
 * player, in this mode and pool, with the result the screen showed and the
 * roster the screen listed, and the coins the screen showed added to the balance.
 */
export async function assertSavedAsShown(
  g: SignedInGame,
  expected: { mode: string; category: string; seriesResult?: string },
): Promise<SavedGameRow> {
  assert.equal(g.games.length, 1, `expected exactly one saved game, found ${g.games.length}`);
  const [game] = g.games;
  assert.equal(game.mode, expected.mode);
  assert.equal(game.category, expected.category);
  assert.equal(game.user_won, g.played.won, `screen said "${g.played.headline}"`);
  assert.equal(game.series_result, expected.seriesResult ?? savedSeriesResult(g.played.score));
  // Whitespace as one space: a seat card puts the first name and the rest on two lines.
  const screen = (await g.jp.page.locator("main").first().innerText()).replace(/\s+/g, " ");
  assert.ok(game.user_roster.length > 0, "the saved roster is empty");
  for (const slot of game.user_roster) assert.ok(screen.includes(slot.name), `${slot.name} is saved but not on screen`);
  assert.ok(g.coinsShown > 0, "the result screen shows no coins earned");
  assert.equal(g.coinsAfter, g.coinsBefore + g.coinsShown, "the balance didn't go up by the coins shown");
  return game;
}

/**
 * Invalid input on a mode page: an unknown pool in the URL. The page starts a
 * game on a real pool instead (`requested && isValidPoolId(requested) ? … :
 * pickRandomPool()`), staying on the same URL. Returns the pool name shown.
 */
export async function startsOnRealPool(browser: Browser, url: string, modeLabel: string): Promise<string> {
  const jp = await visitorPage(browser);
  await jp.page.goto(url);
  // The draft header reads "<emoji> <Mode> · <Pool name>".
  const header = jp.page.getByText(new RegExp(`${modeLabel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} · \\S`)).first();
  await header.waitFor();
  // After the dot: the pool's mark (it can hold text, e.g. a jersey number) then its name.
  const label = ((await header.textContent()) ?? "").split(" · ").pop()!.trim();
  const shown = POOL_NAMES.filter((n) => label.endsWith(n)).sort((a, b) => b.length - a.length)[0];
  assert.ok(shown, `"${label}" doesn't end in a pool name`);
  assert.equal(jp.page.url(), url, "the page moved away");
  assertNoPageErrors(jp, `${modeLabel} with an unknown pool`);
  await jp.context.close();
  return shown;
}

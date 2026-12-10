/**
 * Browser journeys where real players play each other
 * (tests/e2e/journeys/headToHead/, tests/e2e/journeys/group/): each player is
 * a new account signed in in their own browser context, and every move goes
 * through the real screens (New game's "A friend", /match/<id>, /group/<id>).
 *
 * The drivers play like people would: on a round-by-round board, the bid pad
 * (a third of what's left, or a pass, by turns, so the players don't keep
 * tying), "Place here" when a won player needs a slot; on a sealed list, a few
 * dollars on five players and "Lock in my list"; in The Cut, every round they
 * are still in, until the game is over.
 */
import assert from "node:assert/strict";
import type { Browser, Locator, Page } from "playwright";
import { assertNoPageErrors, signedInPage, visitorPage, appUrl, waitSkippingPauses, type JourneyPage } from "./journey";
import { settledName, uniqueAccountName } from "./journeyPages";
import { useLocalStack } from "./localSupabase";
import { MODE_CATALOG } from "@/domain/modes/catalog";

/** Longest a 1v1 draft may take, both players moving, first screen to result. */
const MATCH_TIMEOUT_MS = 240_000;
/** Longest a screen may offer nothing to do (the other player's move, a server write) before the game is called stuck. */
const STUCK_MS = 45_000;

/** One person in a head-to-head journey: their page, account id and the GM name others see. */
export interface Gm {
  jp: JourneyPage;
  id: string;
  name: string;
}

/** Starting state: a new player signed in in their own browser context, their GM name settled. */
export async function newGm(browser: Browser): Promise<Gm> {
  const jp = await signedInPage(browser, uniqueAccountName());
  const id = jp.player!.id;
  return { jp, id, name: await settledName(id) };
}

async function visible(l: Locator): Promise<boolean> {
  // A screen can change mid-check (the element detaches): that counts as not visible.
  return l.isVisible().catch(() => false);
}

const bodyText = async (page: Page) =>
  (
    await page
      .locator("body")
      .innerText()
      .catch(() => "")
  ).replace(/\s+/g, " ");

/** The id at the end of a /match/<id> or /group/<id> URL the page is on. */
export function idInUrl(page: Page, kind: "match" | "group"): string {
  const m = new URL(page.url()).pathname.match(new RegExp(`^/${kind}/([0-9a-f-]{36})$`));
  assert.ok(m, `not on a /${kind}/<id> page: ${page.url()}`);
  return m[1];
}

// ── New game, "A friend" (/play/new?vs=friend) ─────────────────────────

export type Bidding = "Round by round" | "Sealed list";

/** New game's address with "A friend" and this mode (by its name) picked. */
export const friendSetupUrl = (mode: string) =>
  appUrl(`/play/new?vs=friend&mode=${MODE_CATALOG.find((m) => m.name === mode)!.id}`);

/** New game's start button for a friend game nobody is invited to. */
export const CREATE_WITH_LINK = "Create & get a link";

/**
 * Action: on New game with "A friend", the host sets up a game of `mode`
 * (Standard unless named) with nobody invited (a link to send) and this
 * bidding style (random pool) and creates it. Resolves on the match page the
 * app moved them to; returns the match id. A mode other than Standard must be
 * open for the host (`openModes` in tests/helpers/modes.ts) or the server
 * refuses it.
 */
export async function createFriendMatch(host: Gm, bidding: Bidding, mode = "Standard"): Promise<string> {
  const { page } = host.jp;
  await page.goto(friendSetupUrl(mode));
  await page.getByRole("button", { name: new RegExp(`^${bidding}`) }).click();
  await page.getByRole("button", { name: CREATE_WITH_LINK }).click();
  await page.waitForURL(/\/match\/[0-9a-f-]{36}$/);
  await page.getByRole("heading", { level: 1, name: "Waiting for an opponent" }).waitFor();
  return idInUrl(page, "match");
}

/** Friend group games: Sealed List (sealed lists, then a round robin) and The Cut (a CPU ladder, lowest score cut). */
export type GroupMode = "Sealed List" | "The Cut";

/**
 * Action: on New game with "A friend", the host sets up a group game of `mode`
 * for `size` GMs in the pool named `poolName`, nobody invited, and creates it.
 * Resolves on the lobby; returns the group id. The mode must be open for the
 * host (`openModes(id, "sealed-list" | "group-gauntlet")`) or the server
 * refuses it.
 */
export async function createFriendGroup(host: Gm, size: number, mode: GroupMode, poolName: string): Promise<string> {
  const { page } = host.jp;
  await page.goto(friendSetupUrl(mode));
  await page.getByRole("button", { name: String(size), exact: true }).click();
  await pickPool(page, poolName);
  await page.getByRole("button", { name: CREATE_WITH_LINK }).click();
  await page.waitForURL(/\/group\/[0-9a-f-]{36}$/);
  await page.getByRole("heading", { level: 1, name: /GMs in$/ }).waitFor();
  return idInUrl(page, "group");
}

/** Opens the pool picker and picks the pool shown under `name`. */
export async function pickPool(page: Page, name: string): Promise<void> {
  await page.getByRole("button", { name: /Random Pool$/ }).click();
  await page.getByRole("textbox", { name: "Search pools" }).fill(name);
  await page.getByRole("button", { name: new RegExp(`${name}$`) }).click();
  // The picker closes and its button now shows the pool.
  await page.getByRole("textbox", { name: "Search pools" }).waitFor({ state: "hidden" });
}

// ── 1v1 match: round by round ──────────────────────────────────────────

/** The result headline of a finished match (src/app/match/[id]/page.tsx FinishedMatch). */
const MATCH_RESULT = /^YOU (WIN|LOSE) (\d+)-(\d+)$/;

export interface MatchResultSeen {
  headline: string;
  won: boolean;
  /** Winner's games first, as shown ("4-2"). */
  score: string;
  bids: number;
  passes: number;
  placements: number;
}

/**
 * Plays one side of a round-by-round match on the match page until the
 * result shows. `firstMove` is what this player does on their first bid
 * ("bid" or "pass"); after that they alternate, so two players started on
 * opposite moves rarely tie. Fails on an uncaught page error, a screen with
 * nothing to do for STUCK_MS, or no result within MATCH_TIMEOUT_MS.
 */
export async function playMatchSide(gm: Gm, firstMove: "bid" | "pass", label: string): Promise<MatchResultSeen> {
  const seen = await playRounds(
    gm,
    firstMove,
    label,
    gm.jp.page.getByRole("heading", { level: 1, name: MATCH_RESULT }),
  );
  const m = seen.headline.match(MATCH_RESULT)!;
  return { ...seen, won: m[1] === "WIN", score: `${m[2]}-${m[3]}` };
}

/**
 * The bidding loop under `playMatchSide`: bids or passes by turns on the pad,
 * places won players, until `result` shows; returns its text and the moves
 * made. Also plays the CPU draft boards of The Cut, /gauntlet and /playoff-run.
 * `vsCpu`: nobody else moves on this board, so its pauses are skipped
 * (waitSkippingPauses); never on a head-to-head board, whose countdowns would run out.
 */
export async function playRounds(
  gm: { jp: JourneyPage },
  firstMove: "bid" | "pass",
  label: string,
  result: Locator,
  { vsCpu = false }: { vsCpu?: boolean } = {},
): Promise<MatchResultSeen> {
  const { page } = gm.jp;
  const bidButton = page.getByRole("button", { name: /^Bid \$\d+$/ });
  const passButton = page.getByRole("button", { name: "Pass", exact: true });
  const placeButton = page.getByRole("button", { name: /Place here/ }).first();
  const seen: MatchResultSeen = { headline: "", won: false, score: "", bids: 0, passes: 0, placements: 0 };
  let next = firstMove;
  const deadline = Date.now() + MATCH_TIMEOUT_MS;
  const anything = result.or(bidButton).or(placeButton);

  while (Date.now() < deadline) {
    const shown = vsCpu
      ? await waitSkippingPauses(page, anything, STUCK_MS)
      : await anything
          .first()
          .waitFor({ state: "visible", timeout: STUCK_MS })
          .then(() => true)
          .catch(() => false);
    if (!shown) {
      throw new Error(
        `${label}: nothing to do for ${STUCK_MS / 1000}s after ${seen.bids} bids and ${seen.passes} passes.\n--- page ---\n${(await bodyText(page)).slice(0, 900)}`,
      );
    }
    assertNoPageErrors(gm.jp, label);

    if (await visible(result)) {
      seen.headline = (await result.innerText()).trim();
      return seen;
    }
    if (await visible(placeButton)) {
      await placeButton.click();
      seen.placements++;
      await placeButton.waitFor({ state: "hidden", timeout: 15_000 }).catch(() => {
        // Another slot may still be offered (the next placement): the loop looks again.
      });
      continue;
    }
    if (await visible(bidButton)) {
      if (next === "pass") {
        await passButton.click();
        seen.passes++;
      } else {
        const budget = Number(
          ((await page.getByText(/^Budget \$\d+ · Max/).textContent()) ?? "").match(/\$(\d+)/)?.[1] ?? -1,
        );
        const amount = Math.max(1, Math.round(budget / 3));
        for (const d of String(amount)) await page.getByRole("button", { name: d, exact: true }).click();
        assert.equal(
          (await bidButton.innerText()).trim(),
          `Bid $${amount}`,
          `${label}: the pad didn't take $${amount}`,
        );
        await bidButton.click();
        seen.bids++;
      }
      next = next === "bid" ? "pass" : "bid";
      // The pad goes once the move is sent ("Locked in", or the next player once the round resolves).
      await bidButton.waitFor({ state: "hidden", timeout: 15_000 }).catch(() => {
        // The round resolved and a new pad is already up for the next player: the loop goes on.
      });
    }
  }
  throw new Error(`${label}: no result within ${MATCH_TIMEOUT_MS / 1000}s (${seen.bids} bids, ${seen.passes} passes).`);
}

// ── Sealed lists (1v1 match and group) ─────────────────────────────────

/**
 * Fills in a sealed list on the page: $`amount` on five players starting at
 * row `from` (wrapping), nothing on the rest, then locks it in. Returns the
 * names bid on.
 */
export async function lockInSealedList(who: { jp: JourneyPage }, from: number, amount = 5): Promise<string[]> {
  const { page } = who.jp;
  const inputs = page.getByRole("textbox", { name: /^Bid on / });
  await inputs.first().waitFor();
  const n = await inputs.count();
  assert.ok(n >= 5, `the sealed list has ${n} players`);
  const names: string[] = [];
  for (let k = 0; k < 5; k++) {
    const input = inputs.nth((from + k) % n);
    await input.fill(String(amount));
    names.push(((await input.getAttribute("aria-label")) ?? "").replace(/^Bid on /, ""));
  }
  await page.getByText(new RegExp(`^Listed \\$${5 * amount} across`)).waitFor();
  await page.getByRole("button", { name: "Lock in my list" }).click();
  await page.getByRole("button", { name: "Yes, lock it in" }).click();
  return names;
}

/** Waits for a 1v1 match's result headline on this player's screen and reads it. */
export async function matchResultOn(
  gm: Gm,
  timeout = 60_000,
): Promise<{ headline: string; won: boolean; score: string }> {
  const h = gm.jp.page.getByRole("heading", { level: 1, name: MATCH_RESULT });
  await h.waitFor({ timeout });
  const headline = (await h.innerText()).trim();
  const m = headline.match(MATCH_RESULT)!;
  return { headline, won: m[1] === "WIN", score: `${m[2]}-${m[3]}` };
}

/** The rating change a finished match shows this player ("(+16)" → 16, "(−16)" → -16). */
export async function ratingChangeShown(gm: Gm, modeName: string): Promise<number> {
  const line = gm.jp.page.getByText(`${modeName} rating`, { exact: true }).locator("xpath=..");
  const text = (await line.innerText({ timeout: 30_000 })).replace(/\s+/g, " ");
  const m = text.match(/\(([+−±])(\d+)\)/);
  assert.ok(m, `no rating change in "${text}"`);
  return m[1] === "−" ? -Number(m[2]) : Number(m[2]);
}

// ── Database reads (ending state) ──────────────────────────────────────

export interface StoredMatch {
  id: string;
  status: string;
  format: string;
  host_id: string;
  guest_id: string | null;
  winner_id: string | null;
  series: { userWins: number; cpuWins: number; winner: "user" | "cpu" } | null;
  host_rating_change: number | null;
  guest_rating_change: number | null;
  host_rating_after: number | null;
  guest_rating_after: number | null;
}

export async function storedMatch(id: string): Promise<StoredMatch> {
  const { data, error } = await useLocalStack()
    .admin.from("matches")
    .select(
      "id, status, format, host_id, guest_id, winner_id, series, host_rating_change, guest_rating_change, host_rating_after, guest_rating_after",
    )
    .eq("id", id)
    .single();
  if (error) throw new Error(`matches ${id}: ${error.message}`);
  return data as StoredMatch;
}

/** Polls the match row until `done(row)` (the server writes the ratings just after the result). */
export async function matchWhen(id: string, done: (m: StoredMatch) => boolean, what: string): Promise<StoredMatch> {
  for (let i = 0; i < 100; i++) {
    const m = await storedMatch(id);
    if (done(m)) return m;
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`match ${id}: never ${what}`);
}

export async function ratingRow(userId: string, format: string) {
  const { data, error } = await useLocalStack()
    .admin.from("ratings")
    .select("rating, wins, losses")
    .eq("user_id", userId)
    .eq("format", format)
    .maybeSingle();
  if (error) throw new Error(`ratings: ${error.message}`);
  return data as { rating: number; wins: number; losses: number } | null;
}

export async function gamesOf(userId: string) {
  const { data, error } = await useLocalStack()
    .admin.from("games")
    .select("id, mode, user_won, series_result")
    .eq("user_id", userId);
  if (error) throw new Error(`games: ${error.message}`);
  return (data ?? []) as { id: string; mode: string; user_won: boolean; series_result: string }[];
}

/** The player's own browser reads `path` (GET), signed with their session as the app signs it. */
export async function getFromPage(jp: JourneyPage, path: string): Promise<{ status: number; json: unknown }> {
  return jp.page.evaluate(async (path) => {
    const key = Object.keys(localStorage).find((k) => /^sb-.*-auth-token$/.test(k));
    const token = key ? (JSON.parse(localStorage.getItem(key)!) as { access_token: string }).access_token : "";
    const res = await fetch(path, { headers: { authorization: `Bearer ${token}` } });
    return { status: res.status, json: (await res.json()) as unknown };
  }, path);
}

/**
 * A request the player's own browser sends, signed with their session as the
 * app signs it (the Supabase session in localStorage): for a move the screen
 * doesn't offer them, to check the server refuses it too.
 */
export async function postFromPage(
  jp: JourneyPage,
  path: string,
  body: unknown,
): Promise<{ status: number; json: unknown }> {
  return jp.page.evaluate(
    async ({ path, body }) => {
      const key = Object.keys(localStorage).find((k) => /^sb-.*-auth-token$/.test(k));
      const token = key ? (JSON.parse(localStorage.getItem(key)!) as { access_token: string }).access_token : "";
      const res = await fetch(path, {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
        body: JSON.stringify(body),
      });
      return { status: res.status, json: (await res.json()) as unknown };
    },
    { path, body },
  );
}

// ── Group lobby ────────────────────────────────────────────────────────

/** Action: a signed-in player opens the group link and takes a seat. Resolves once the lobby marks them. */
export async function takeSeat(gm: Gm, groupId: string): Promise<void> {
  const { page } = gm.jp;
  await page.goto(appUrl(`/group/${groupId}`));
  await page.getByRole("button", { name: "Take a seat" }).click();
  await page.getByRole("button", { name: "Leave" }).waitFor();
}

/** A visitor who joins a group from its link by name, through the guest form. */
export async function guestJoins(browser: Browser, groupId: string, name: string): Promise<JourneyPage> {
  const jp = await visitorPage(browser);
  await jp.page.goto(appUrl(`/group/${groupId}`));
  await jp.page.getByRole("textbox", { name: "Your name" }).fill(name);
  await jp.page.getByRole("button", { name: "Join as Guest" }).click();
  await jp.page.getByRole("heading", { level: 1, name: /GMs in$/ }).waitFor();
  return jp;
}

export interface GroupMemberStored {
  user_id: string;
  name: string;
  cpu: boolean;
  submitted: boolean;
  place: number | null;
}

export async function groupMembers(id: string): Promise<GroupMemberStored[]> {
  const { data, error } = await useLocalStack()
    .admin.from("group_members")
    .select("user_id, name, cpu, submitted, place")
    .eq("match_id", id);
  if (error) throw new Error(`group_members: ${error.message}`);
  return (data ?? []) as GroupMemberStored[];
}

export async function groupStatus(id: string): Promise<string> {
  const { data, error } = await useLocalStack().admin.from("group_matches").select("status").eq("id", id).single();
  if (error) throw new Error(`group_matches: ${error.message}`);
  return (data as { status: string }).status;
}

/**
 * The finished group's standings as this page shows them: "1st <name>" per
 * row, best first (src/app/group/[id]/page.tsx GroupResultsView).
 */
export async function standingsShown(jp: JourneyPage, label: string): Promise<string[]> {
  const heading = jp.page.getByRole("heading", { name: "Standings" });
  await heading.waitFor({ timeout: 60_000 }).catch(async (e: Error) => {
    throw new Error(`${label}: no standings.\n--- page ---\n${(await bodyText(jp.page)).slice(0, 900)}\n${e.message}`);
  });
  const rows = heading
    .locator("xpath=..")
    .locator("ol > li")
    .filter({ has: jp.page.getByRole("link") });
  const out: string[] = [];
  for (let i = 0; i < (await rows.count()); i++) {
    const place = (await rows.nth(i).locator("span").first().innerText()).trim();
    const name = (await rows.nth(i).getByRole("link").innerText()).trim();
    out.push(`${place} ${name}`);
  }
  return out;
}

/** The champion line on a finished group's page ("You!" for the champion themself). */
export async function championShown(jp: JourneyPage): Promise<string> {
  // The banner's "Champion" label is a <p>; the same word on a player card is a trait chip.
  const name = jp.page.locator("xpath=//p[normalize-space()='Champion']/following-sibling::p[1]").first();
  await name.waitFor({ timeout: 60_000 });
  return (await name.innerText()).trim();
}

// ── The Cut between people (/group/<id>, mode "gauntlet") ───────────────

/** More rounds than a small game of The Cut needs: past this, the seats are tying every round. */
const CUT_MAX_ROUNDS = 8;

/** The heading over a finished game of The Cut: "Last one standing", then the winner ("You!" for the winner themself). */
const cutWinner = (page: Page) =>
  page.locator("xpath=//p[normalize-space()='Last one standing']/following-sibling::h1[1]");

/**
 * Plays one seat of The Cut on the group page: each round they're still in,
 * "Play round N", the draft against that round's CPU to "Round N locked in",
 * then back to the standings; until they're cut or the game is over. Returns
 * the rounds they played. Every GM in a round drafts the same pool against
 * the same CPU, so two seats making the same moves tie every round and nobody
 * is ever cut: give each seat a different `firstMove` (bids and passes
 * alternate from it, as in `playMatchSide`). Fails on a page error, a screen with nothing to do
 * for STUCK_MS in a draft, or no next round or result within MATCH_TIMEOUT_MS.
 */
export async function playCutSeat(gm: Gm, firstMove: "bid" | "pass", label: string): Promise<{ rounds: number }> {
  const { page } = gm.jp;
  const play = page.getByRole("button", { name: /(Play|Resume) round \d+$/ });
  const cut = page.getByRole("heading", { level: 1, name: /^You were cut · / });
  const over = cutWinner(page);
  let rounds = 0;
  for (;;) {
    try {
      // Between rounds the others may still be drafting: as long as a whole round may take.
      await play.or(cut).or(over).first().waitFor({ timeout: MATCH_TIMEOUT_MS });
    } catch {
      throw new Error(
        `${label}: no round to play and no result after ${rounds} rounds.\n--- page ---\n${(await bodyText(page)).slice(0, 900)}`,
      );
    }
    assertNoPageErrors(gm.jp, label);
    if ((await visible(over)) || (await visible(cut))) return { rounds };
    if (rounds >= CUT_MAX_ROUNDS)
      throw new Error(`${label}: still playing after ${rounds} rounds (every round a tie?).`);
    const round = Number(((await play.innerText()).match(/(\d+)$/) ?? [])[1]);
    await play.click();
    await playRounds(
      gm,
      firstMove,
      `${label} round ${round}`,
      page.getByText(`Round ${round} locked in`, { exact: true }),
      { vsCpu: true },
    );
    rounds++;
    await page.getByRole("button", { name: "Standings", exact: true }).click();
  }
}

/** The winner a finished game of The Cut shows on this page ("You!" for the winner themself). */
export async function cutWinnerShown(jp: JourneyPage, label: string): Promise<string> {
  const h = cutWinner(jp.page);
  await h.waitFor({ timeout: 120_000 }).catch(async (e: Error) => {
    throw new Error(
      `${label}: The Cut never finished.\n--- page ---\n${(await bodyText(jp.page)).slice(0, 900)}\n${e.message}`,
    );
  });
  return (await h.innerText()).trim();
}

/**
 * The Cut's standings as this page shows them, best first: "<place> <name>"
 * per row, with the viewer's own row ("You") under `ownName` and a CPU seat's
 * "CPU" tag dropped (src/components/group/GroupGauntlet.tsx Hub).
 */
export async function cutStandingsShown(jp: JourneyPage, ownName: string | null): Promise<string[]> {
  const rows = jp.page.getByRole("listitem").filter({ has: jp.page.getByLabel("Team score by round") });
  await rows.first().waitFor();
  const out: string[] = [];
  for (let i = 0; i < (await rows.count()); i++) {
    const spans = rows.nth(i).locator("div").first().locator(":scope > span");
    const place = (await spans.nth(0).innerText()).trim();
    // The name is the span's own text; a CPU seat's "CPU" tag is a nested span.
    const name = (
      await spans.nth(1).evaluate((el) =>
        Array.from(el.childNodes)
          .filter((n) => n.nodeType === Node.TEXT_NODE)
          .map((n) => n.textContent)
          .join(""),
      )
    ).trim();
    out.push(`${place} ${name === "You" && ownName ? ownName : name}`);
  }
  return out;
}

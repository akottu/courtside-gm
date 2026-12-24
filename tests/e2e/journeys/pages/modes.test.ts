/**
 * Journey: the game-mode pages load for a visitor, set up for that mode:
 * the CPU draft modes (/draft, /blacktop, /deficit, /downhill, /one-man-show, /snake-draft, /locker-room, /pick-auction, /stock-market, /falling-price,
 * /bidding-war, /full-gm, /luxury-tax, /mystery, /nomination, /give-and-take, /package-deal, /second-price, /steal, /sunk-cost,
 * /x-factor) with the pool asked for, the runs (/gauntlet,
 * /playoff-run) at their start, and /sealed-list, /read-the-room and /tag-team, group games only, which
 * explains itself and sends the player to set one up.
 *
 * Playing each mode to a result: see the play-and-save journeys.
 * Paths here: the page loads set up for its mode (happy); /draft refuses a
 * locked or unknown pool (sad, invalid); the other modes start with a real
 * pool when ?category= isn't one (invalid). /gauntlet, /playoff-run and
 * /sealed-list read no input. Every page here is a visitor's: a signed-in
 * player needs the mode open first (play/modeGate.test.ts).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { isPoolUnlocked, POOL_CONDITIONS } from "@/domain/progression/poolUnlocks";
import { allPoolIds } from "@/domain/players/pools";
import { categoryName } from "@/domain/simulation/stats";
import { modeRules } from "@/domain/modes/modeRules";
import { assertNoPageErrors, useBrowser } from "../../../helpers/journey";
import { textOf, visitorOn } from "../../../helpers/journeyPages";

const browser = useBrowser();
const POOL = "modern-day";
const POOL_NAME = categoryName(POOL);

/**
 * Each CPU draft mode: its path, the label its board shows before the pool, and its id
 * (its Rules button explains it: no description strip on the board).
 */
const DRAFT_MODES: { path: string; label: string; id: string }[] = [
  { path: "/blacktop", label: "Blacktop 3v3", id: "blacktop" },
  { path: "/deficit", label: "Deficit", id: "deficit" },
  { path: "/downhill", label: "Downhill", id: "downhill" },
  { path: "/one-man-show", label: "One-Man Show", id: "one-man-show" },
  { path: "/snake-draft", label: "Snake Draft", id: "snake-draft" },
  { path: "/locker-room", label: "Locker Room", id: "locker-room" },
  { path: "/pick-auction", label: "Pick Auction", id: "pick-auction" },
  { path: "/stock-market", label: "Stock Market", id: "stock-market" },
  { path: "/falling-price", label: "Falling Price", id: "falling-price" },
  { path: "/full-gm", label: "Full GM", id: "full-gm" },
  { path: "/luxury-tax", label: "Luxury Tax", id: "luxury-tax" },
  { path: "/steal", label: "Steal", id: "steal" },
  { path: "/bidding-war", label: "Bidding War", id: "bidding-war" },
  { path: "/mystery", label: "Mystery", id: "mystery" },
  { path: "/nomination", label: "Nomination", id: "nomination" },
  { path: "/give-and-take", label: "Give and Take", id: "give-and-take" },
  { path: "/package-deal", label: "Package Deal", id: "package-deal" },
  { path: "/second-price", label: "Second Price", id: "second-price" },
  { path: "/sunk-cost", label: "Sunk Cost", id: "sunk-cost" },
  { path: "/x-factor", label: "X-Factor", id: "xfactor" },
];

for (const { path, label, id } of DRAFT_MODES) {
  test(`${path}?category=<pool> starts a ${label} draft of that pool, its rules a tap away`, async () => {
    const jp = await visitorOn(browser(), `${path}?category=${POOL}`);
    await jp.page.getByRole("heading", { name: "Your roster" }).waitFor();
    const text = await textOf(jp);
    assert.match(text, new RegExp(`${label} · ${POOL_NAME}`));
    // The mode's rules are behind its Rules button.
    const first = modeRules(id)?.[0];
    assert.ok(first, `${id} has rules`);
    await jp.page.getByRole("button", { name: "Rules", exact: true }).click();
    const dialog = jp.page.getByRole("dialog");
    await dialog.getByText(first.title, { exact: true }).waitFor();
    await dialog.getByRole("button", { name: "Got it" }).click();
    assertNoPageErrors(jp, path);
    await jp.context.close();
  });
}

test("/draft?category=<free pool> starts a standard draft of that pool with the bid pad", async () => {
  const jp = await visitorOn(browser(), `/draft?category=${POOL}`);
  await jp.page.getByRole("heading", { name: "Your roster" }).waitFor();
  assert.match(await textOf(jp), new RegExp(`Player 1 of 10 ${POOL_NAME}`));
  await jp.page
    .getByRole("button", { name: /^Bid \$\d+$|^Pass/ })
    .first()
    .waitFor();
  assertNoPageErrors(jp, "/draft");
  await jp.context.close();
});

test("/draft?category=<locked pool> sends a visitor to pick a pool on /play/cpu", async () => {
  const locked = POOL_CONDITIONS.find((c) => !isPoolUnlocked(c.poolId, 0, [], []))!.poolId;
  const jp = await visitorOn(browser(), `/draft?category=${locked}`);
  await jp.page.waitForURL((u) => u.pathname === "/play/cpu");
  await jp.page.getByRole("heading", { level: 1, name: "vs CPU" }).waitFor();
  assertNoPageErrors(jp, "/draft locked");
  await jp.context.close();
});

test("/draft?category=<unknown pool> goes back to the home page", async () => {
  const jp = await visitorOn(browser(), "/draft?category=no-such-pool");
  await jp.page.waitForURL((u) => u.pathname === "/");
  await jp.page.getByRole("heading", { level: 1, name: /Draft your squad/ }).waitFor();
  assertNoPageErrors(jp, "/draft unknown");
  await jp.context.close();
});

test("/sealed-list explains the group game and links to setting one up with friends", async () => {
  const jp = await visitorOn(browser(), `/sealed-list?category=${POOL}`);
  await jp.page.getByRole("heading", { level: 1, name: "Sealed List" }).waitFor();
  const text = await textOf(jp, "main");
  assert.match(text, /Group game · \d+–\d+ GMs/i);
  assert.match(text, /Hand in your list/);
  const setUp = jp.page.getByRole("link", { name: "Set up with friends" });
  assert.equal(await setUp.getAttribute("href"), "/play/new?vs=friend&mode=sealed-list");
  // A game against seven CPU GMs is saved, so a visitor is asked to sign in first.
  await jp.page.getByRole("button", { name: "Sign in to play" }).waitFor();
  // No CPU game is dealt: no bid list, no draft board.
  assert.equal(await jp.page.getByRole("textbox", { name: /^Bid on / }).count(), 0);
  assert.equal(await jp.page.getByRole("heading", { name: "Your roster" }).count(), 0);
  assertNoPageErrors(jp, "/sealed-list");
  await jp.context.close();
});

test("/read-the-room explains that the middle bid wins, one player at a time, and links to setting one up with friends", async () => {
  const jp = await visitorOn(browser(), `/read-the-room?category=${POOL}`);
  await jp.page.getByRole("heading", { level: 1, name: "Read the Room" }).waitFor();
  const text = await textOf(jp, "main");
  assert.match(text, /Group game · \d+–\d+ GMs/i);
  assert.match(text, /One player at a time/);
  assert.match(text, /The middle bid wins/);
  const setUp = jp.page.getByRole("link", { name: "Set up with friends" });
  assert.equal(await setUp.getAttribute("href"), "/play/new?vs=friend&mode=read-the-room");
  // A game against seven CPU GMs is saved, so a visitor is asked to sign in first.
  await jp.page.getByRole("button", { name: "Sign in to play" }).waitFor();
  // No CPU game is dealt: no bid list, no draft board.
  assert.equal(await jp.page.getByRole("textbox", { name: /^Bid on / }).count(), 0);
  assert.equal(await jp.page.getByRole("heading", { name: "Your roster" }).count(), 0);
  assertNoPageErrors(jp, "/read-the-room");
  await jp.context.close();
});

test("/tag-team explains that teammates' bids add up and links to setting one up with friends", async () => {
  const jp = await visitorOn(browser(), `/tag-team?category=${POOL}`);
  await jp.page.getByRole("heading", { level: 1, name: "Tag Team" }).waitFor();
  const text = await textOf(jp, "main");
  assert.match(text, /Group game · \d+–\d+ GMs/i);
  assert.match(text, /Your bids add up/);
  const setUp = jp.page.getByRole("link", { name: "Set up with friends" });
  assert.equal(await setUp.getAttribute("href"), "/play/new?vs=friend&mode=tag-team");
  // A game against seven CPU GMs is saved, so a visitor is asked to sign in first.
  await jp.page.getByRole("button", { name: "Sign in to play" }).waitFor();
  // No CPU game is dealt: no bid list, no draft board.
  assert.equal(await jp.page.getByRole("textbox", { name: /^Bid on / }).count(), 0);
  assert.equal(await jp.page.getByRole("heading", { name: "Your roster" }).count(), 0);
  assertNoPageErrors(jp, "/tag-team");
  await jp.context.close();
});

test("/gauntlet shows the climb and a button to start a run", async () => {
  const jp = await visitorOn(browser(), "/gauntlet");
  await jp.page.getByRole("heading", { level: 1, name: "How far can you go?" }).waitFor();
  await jp.page.getByRole("heading", { name: /The climb/i }).waitFor();
  await jp.page.getByRole("button", { name: /Start a run/ }).waitFor();
  assertNoPageErrors(jp, "/gauntlet");
  await jp.context.close();
});

test("/playoff-run starts the sixteen-GM draft: your roster against fifteen CPU GMs", async () => {
  const jp = await visitorOn(browser(), "/playoff-run");
  // Your roster on a court and the field, one at a time, switched with tabs.
  await jp.page.getByRole("tab", { name: /Your Roster/ }).waitFor();
  await jp.page.getByRole("tab", { name: /The Field/ }).waitFor();
  assert.match(await textOf(jp), /Playoff Run · .+ 15 CPU GMs/);
  assertNoPageErrors(jp, "/playoff-run");
  await jp.context.close();
});

// An unknown ?category= falls back to a real pool rather than failing.
const POOL_NAMES = allPoolIds().map(categoryName);
/** A pool's label is its name, sometimes after its badge (a jersey number, a position). */
const isPoolLabel = (label: string) => POOL_NAMES.some((n) => label === n || label.endsWith(` ${n}`));
for (const [path, label] of DRAFT_MODES.map((m) => [m.path, m.label] as const)) {
  test(`${path}?category=<unknown pool> starts with a real pool instead`, async () => {
    const jp = await visitorOn(browser(), `${path}?category=no-such-pool`);
    await jp.page.getByRole("heading", { name: "Your roster" }).waitFor();
    const text = await textOf(jp);
    // The board's header reads "<mode> · <pool> CPU $<budget>" (no money: Snake Draft's "CPU <picks>/5").
    const shown = text.match(new RegExp(`${label} · (.+?) CPU (\\$|\\d+/)`));
    assert.ok(shown, `the board names its pool (${text.slice(0, 200)})`);
    assert.ok(isPoolLabel(shown[1]), `"${shown[1]}" is a real pool`);
    assert.doesNotMatch(text, /no-such-pool/);
    assertNoPageErrors(jp, `${path} unknown pool`);
    await jp.context.close();
  });
}

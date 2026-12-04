/**
 * Journey: the game-mode pages load for a visitor, set up for that mode:
 * the CPU draft modes (/draft, /blacktop, /deficit, /downhill, /falling-price,
 * /bidding-war, /full-gm, /luxury-tax, /mystery, /nomination, /open-book, /package-deal, /second-price, /steal, /sunk-cost,
 * /x-factor, /career) with the pool asked for, the runs (/gauntlet,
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
import { assertNoPageErrors, useBrowser } from "../../../helpers/journey";
import { textOf, visitorOn } from "../../../helpers/journeyPages";

const browser = useBrowser();
const POOL = "modern-day";
const POOL_NAME = categoryName(POOL);

/** Each CPU draft mode: its path, the label its board shows before the pool, and a line of its rules. */
const DRAFT_MODES: { path: string; label: string; rule: RegExp }[] = [
  { path: "/blacktop", label: "Blacktop 3v3", rule: /Guard · Wing · Big/ },
  { path: "/deficit", label: "Deficit", rule: /You start with \$\d+ vs the CPU’s \$\d+/ },
  { path: "/downhill", label: "Downhill", rule: /Every bid must be lower than your last one/ },
  { path: "/falling-price", label: "Falling Price", rule: /The price drops \$1 at a time/ },
  { path: "/full-gm", label: "Full GM", rule: /13 players, \$100 each/ },
  { path: "/luxury-tax", label: "Luxury Tax", rule: /every dollar over costs team score/ },
  { path: "/steal", label: "Steal", rule: /you can take him for their price/ },
  { path: "/bidding-war", label: "Bidding War", rule: /Bidding war/i },
  { path: "/mystery", label: "Mystery", rule: /Mystery Player/ },
  { path: "/nomination", label: "Nomination", rule: /take turns picking who goes up for bid/ },
  { path: "/open-book", label: "Open Book", rule: /every player still to come/ },
  { path: "/package-deal", label: "Package Deal", rule: /Players come up in pairs/ },
  { path: "/second-price", label: "Second Price", rule: /pays the runner-up’s bid/ },
  { path: "/sunk-cost", label: "Sunk Cost", rule: /a bid you lose is still spent/ },
  { path: "/x-factor", label: "X-Factor", rule: /Every player has a trait/ },
];

for (const { path, label, rule } of DRAFT_MODES) {
  test(`${path}?category=<pool> starts a ${label} draft of that pool`, async () => {
    const jp = await visitorOn(browser(), `${path}?category=${POOL}`);
    await jp.page.getByRole("heading", { name: "Your roster" }).waitFor();
    const text = await textOf(jp);
    assert.match(text, new RegExp(`${label} · ${POOL_NAME}`));
    assert.match(text, rule);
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
  assert.equal(await setUp.getAttribute("href"), "/play/friends?mode=sealed-list");
  // A game against seven CPU GMs is saved, so a visitor is asked to sign in first.
  await jp.page.getByRole("button", { name: "Sign in to play" }).waitFor();
  // No CPU game is dealt: no bid list, no draft board.
  assert.equal(await jp.page.getByRole("textbox", { name: /^Bid on / }).count(), 0);
  assert.equal(await jp.page.getByRole("heading", { name: "Your roster" }).count(), 0);
  assertNoPageErrors(jp, "/sealed-list");
  await jp.context.close();
});

test("/read-the-room explains the median rule and links to setting one up with friends", async () => {
  const jp = await visitorOn(browser(), `/read-the-room?category=${POOL}`);
  await jp.page.getByRole("heading", { level: 1, name: "Read the Room" }).waitFor();
  const text = await textOf(jp, "main");
  assert.match(text, /Group game · \d+–\d+ GMs/i);
  assert.match(text, /The median bid wins/);
  const setUp = jp.page.getByRole("link", { name: "Set up with friends" });
  assert.equal(await setUp.getAttribute("href"), "/play/friends?mode=read-the-room");
  // A game against seven CPU GMs is saved, so a visitor is asked to sign in first.
  await jp.page.getByRole("button", { name: "Sign in to play" }).waitFor();
  // No CPU game is dealt: no bid list, no draft board.
  assert.equal(await jp.page.getByRole("textbox", { name: /^Bid on / }).count(), 0);
  assert.equal(await jp.page.getByRole("heading", { name: "Your roster" }).count(), 0);
  assertNoPageErrors(jp, "/read-the-room");
  await jp.context.close();
});

test("/tag-team explains the shared budget and links to setting one up with friends", async () => {
  const jp = await visitorOn(browser(), `/tag-team?category=${POOL}`);
  await jp.page.getByRole("heading", { level: 1, name: "Tag Team" }).waitFor();
  const text = await textOf(jp, "main");
  assert.match(text, /Group game · \d+–\d+ GMs/i);
  assert.match(text, /Bid together/);
  const setUp = jp.page.getByRole("link", { name: "Set up with friends" });
  assert.equal(await setUp.getAttribute("href"), "/play/friends?mode=tag-team");
  // A game against seven CPU GMs is saved, so a visitor is asked to sign in first.
  await jp.page.getByRole("button", { name: "Sign in to play" }).waitFor();
  // No CPU game is dealt: no bid list, no draft board.
  assert.equal(await jp.page.getByRole("textbox", { name: /^Bid on / }).count(), 0);
  assert.equal(await jp.page.getByRole("heading", { name: "Your roster" }).count(), 0);
  assertNoPageErrors(jp, "/tag-team");
  await jp.context.close();
});

test("/career?category=<pool> starts Story Mode's season draft of that pool", async () => {
  const jp = await visitorOn(browser(), `/career?category=${POOL}`);
  await jp.page.getByRole("heading", { name: "Your roster" }).waitFor();
  const text = await textOf(jp);
  assert.match(text, new RegExp(`Story Mode · ${POOL_NAME}`));
  assert.match(text, /Draft your roster for the season/);
  assertNoPageErrors(jp, "/career");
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

test("/playoff-run starts the eight-GM draft: your roster against seven CPU GMs", async () => {
  const jp = await visitorOn(browser(), "/playoff-run");
  await jp.page.getByRole("heading", { name: "Your Roster" }).waitFor();
  await jp.page.getByRole("heading", { name: "The Field" }).waitFor();
  assert.match(await textOf(jp), /Playoff Run · .+ 7 CPU GMs/);
  assertNoPageErrors(jp, "/playoff-run");
  await jp.context.close();
});

// An unknown ?category= falls back to a real pool rather than failing.
const POOL_NAMES = allPoolIds().map(categoryName);
/** A pool's label is its name, sometimes after its badge (a jersey number, a position). */
const isPoolLabel = (label: string) => POOL_NAMES.some((n) => label === n || label.endsWith(` ${n}`));
for (const [path, label] of [
  ...DRAFT_MODES.map((m) => [m.path, m.label] as const),
  ["/career", "Story Mode"] as const,
]) {
  test(`${path}?category=<unknown pool> starts with a real pool instead`, async () => {
    const jp = await visitorOn(browser(), `${path}?category=no-such-pool`);
    await jp.page.getByRole("heading", { name: "Your roster" }).waitFor();
    const text = await textOf(jp);
    // The board's header reads "<mode> · <pool> CPU $<budget>".
    const shown = text.match(new RegExp(`${label} · (.+?) CPU \\$`));
    assert.ok(shown, `the board names its pool (${text.slice(0, 200)})`);
    assert.ok(isPoolLabel(shown[1]), `"${shown[1]}" is a real pool`);
    assert.doesNotMatch(text, /no-such-pool/);
    assertNoPageErrors(jp, `${path} unknown pool`);
    await jp.context.close();
  });
}

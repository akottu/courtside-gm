/**
 * Builders for the page-sweep journeys (tests/e2e/journeys/pages/): starting
 * states set with the local stack's `admin` client, and small reads of what a
 * page shows. Every row made here belongs to the test that asked for it.
 */
import { randomUUID } from "node:crypto";
import type { Browser } from "playwright";
import { uniqueTag, useLocalStack } from "./localSupabase";
import { baseRow, LIVE } from "./savedGame";
import { appUrl, visitorPage, type JourneyPage } from "./journey";

const admin = () => useLocalStack().admin;

function must<T>(res: { data: T | null; error: { message: string } | null }, what: string): T {
  if (res.error) throw new Error(`${what}: ${res.error.message}`);
  return res.data as T;
}

/** A visitor's page, opened on `path`. */
export async function visitorOn(browser: Browser, path: string): Promise<JourneyPage> {
  const jp = await visitorPage(browser);
  await jp.page.goto(appUrl(path));
  return jp;
}

/** The signed-in player's id (throws for a visitor's page). */
export function playerId(jp: JourneyPage): string {
  if (!jp.player) throw new Error("this page has no signed-in player");
  return jp.player.id;
}

/** A name unique to this test, so the page can only be showing this test's rows. */
export const uniqueName = (prefix: string) => `${prefix} ${randomUUID().slice(0, 6)}`;

/** Starting state: these columns of a profile (display_name, username, coins, …). */
export async function setProfile(id: string, columns: Record<string, unknown>): Promise<void> {
  must(await admin().from("profiles").update(columns).eq("id", id).select("id"), "profile");
}

/**
 * An account name whose GM name is unique: the GM name is the first word plus
 * the last initial (src/domain/account/gmName.ts shortName), and usernames are
 * unique, so a repeated first word would make the GM-name write fail.
 */
export const uniqueAccountName = () => `${uniqueTag()} GM`;

/**
 * A new player's first page load sets their GM name (src/hooks/AuthContext.tsx
 * backfills display_name and username from the account's name). Waits for that
 * write, so a test's own profile changes can't be overwritten by it, and
 * returns the display name it set. Sign the player in with `uniqueAccountName()`.
 */
export async function settledName(id: string): Promise<string> {
  for (let i = 0; i < 100; i++) {
    const row = must(
      await admin().from("profiles").select("display_name, username").eq("id", id).single(),
      "profile",
    ) as { display_name: string; username: string | null };
    if (row.username) return row.display_name;
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error("the player's GM name was never set");
}

/** Starting state: the player is an admin. Call `removeAdmin` in `finally`. */
export async function makeAdmin(id: string): Promise<void> {
  must(await admin().from("admins").insert({ user_id: id }).select("user_id"), "admins");
}

export async function removeAdmin(id: string): Promise<void> {
  must(await admin().from("admins").delete().eq("user_id", id).select("user_id"), "remove admin");
}

type Slot = { player_id: number; name: string };
/** baseRow's rosters, with each player's real name (baseRow names them "P<id>"). */
const named = (slots: unknown) => (slots as Slot[]).map((s) => ({ ...s, name: LIVE.get(s.player_id)!.name }));

/**
 * Starting state: one saved game of `userId` (a standard 4-2 win in Hall of
 * Fame against the CPU, tests/helpers/savedGame.ts baseRow, with real player
 * names), any column overridden. Returns its id.
 */
export async function savedGameOf(userId: string, over: Record<string, unknown> = {}): Promise<string> {
  const id = randomUUID();
  const base = baseRow();
  const { id: _fake, ...row } = baseRow({
    played_at: new Date().toISOString(),
    user_roster: named(base.user_roster),
    cpu_roster: named(base.cpu_roster),
    ...over,
  });
  void _fake;
  must(
    await admin()
      .from("games")
      .insert({ ...row, id, user_id: userId })
      .select("id"),
    "games",
  );
  return id;
}

/** The names on the user roster of a game from `savedGameOf`. */
export const savedRosterNames = (): string[] => named(baseRow().user_roster).map((s) => s.name);

/**
 * Starting state: a "beat my lineup" challenge made by `creatorId`, not yet
 * taken (a 4-1 win with a 71.5 team rating). Returns its id.
 */
export async function challengeBy(creatorId: string, creatorName: string): Promise<string> {
  const row = baseRow();
  const data = must(
    await admin()
      .from("challenges")
      .insert({
        creator_id: creatorId,
        creator_name: creatorName,
        category: "hall-of-fame",
        pool: [],
        creator_roster: row.user_roster,
        creator_series: { winner: "user", userWins: 4, cpuWins: 1, games: [] },
        creator_team_rating: 71.5,
      })
      .select("id")
      .single(),
    "challenges",
  ) as { id: string };
  return data.id;
}

/** The text of the page's main content, whitespace collapsed. */
export async function textOf(jp: JourneyPage, selector = "body"): Promise<string> {
  return (await jp.page.locator(selector).first().innerText()).replace(/\s+/g, " ");
}

/** The not-found page (src/app/not-found.tsx). */
export async function waitForNotFound(jp: JourneyPage): Promise<void> {
  await jp.page.getByRole("heading", { name: "That page doesn't exist" }).waitFor();
}

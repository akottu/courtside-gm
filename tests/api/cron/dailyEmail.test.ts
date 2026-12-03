/**
 * Action: the daily email job (GET /api/cron/daily-email, Vercel Cron with the
 * cron secret). Every active player (played in the last 7 days, or signed up
 * in the last 3) gets an in-app notification about today's Daily Draft; those
 * with email on also get the daily email through Resend, with a signed
 * one-click unsubscribe header.
 *
 * The job looks at every player and other API files run at the same time, so
 * each test lets it see only its own players (withView scopes `games`,
 * `profiles` and `notifiable_users` to them; the database still answers):
 * nobody else gets a notification. Resend is faked
 * (tests/helpers/outsideServices.ts) and records each email. Wrong or missing
 * secrets are tested in tests/api/guards/cron.test.ts.
 */
import { before, test } from "node:test";
import assert from "node:assert/strict";
import { dailyTheme } from "@/domain/progression/dailyThemes";
import { currentChallenge } from "@/domain/progression/weeklyChallenge";
import { errorOf, uniqueTag, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import { notificationsOf, settle, withCronSecret } from "../../helpers/guardsApi";
import { addGames, cronRequest, emailOf, msBefore, newPlayer, viewStack, withView } from "../../helpers/adminCronApi";
import {
  FAKE_FROM,
  FAKE_RESEND_KEY,
  FAKE_SITE,
  withEnv,
  withFakeResend,
  type SentEmail,
} from "../../helpers/outsideServices";

useLocalStack();
viewStack();
let GET: (request: Request) => Promise<Response>;
before(async () => {
  ({ GET } = await import("@/app/api/cron/daily-email/route"));
});

const SECRET = "daily-email-test-secret";
const DAY = 86_400_000;

/** Starting state: a player who signed up `signedUpDaysAgo` ago, played `playedDaysAgo` ago (if given), email on or off. */
async function gm(
  name: string,
  {
    signedUpDaysAgo,
    playedDaysAgo,
    email = true,
  }: { signedUpDaysAgo: number; playedDaysAgo?: number; email?: boolean },
): Promise<TestPlayer> {
  const now = Date.now();
  const player = await newPlayer(name, {
    created_at: msBefore(now, signedUpDaysAgo * DAY),
    email_notifications: email,
  });
  if (playedDaysAgo !== undefined)
    await addGames([{ user_id: player.id, played_at: msBefore(now, playedDaysAgo * DAY) }]);
  return player;
}

/** The job, with the cron secret, seeing only `players`. */
const runJob = (players: TestPlayer[]) => {
  const ids = players.map((p) => p.id);
  return withCronSecret(SECRET, () =>
    withView({ scope: { games: ["user_id", ids], profiles: ["id", ids], notifiable_users: ["id", ids] } }, () =>
      GET(cronRequest("/api/cron/daily-email", SECRET)),
    ),
  ).then((v) => v.result);
};

/**
 * Ending state: the player's "today's Daily Draft" notifications. The job
 * inserts them without waiting, so this waits (up to a second) for `expect` of them.
 */
async function dailyDraftNotes(player: TestPlayer, expect = 1) {
  for (let i = 0; ; i++) {
    await settle();
    const notes = (await notificationsOf(player.id))
      .filter((n) => n.type === "challenge_available")
      .map((n) => ({ title: n.title, body: n.body, link: n.link }));
    if (notes.length >= expect || i >= 20) return notes;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}

const byRecipient = (a: SentEmail, b: SentEmail) => a.to.localeCompare(b.to);

test("active players get today's Daily Draft notification and, with email on, the daily email; inactive players get nothing", async () => {
  const tag = uniqueTag();
  const regular = await gm(`Regular ${tag}`, { signedUpDaysAgo: 30, playedDaysAgo: 2 });
  const newcomer = await gm(`Newcomer ${tag}`, { signedUpDaysAgo: 1 });
  const quiet = await gm(`Quiet ${tag}`, { signedUpDaysAgo: 30, playedDaysAgo: 2, email: false });
  const gone = await gm(`Gone ${tag}`, { signedUpDaysAgo: 30, playedDaysAgo: 10 });
  const { theme } = dailyTheme();

  const { result: res, emails } = await withFakeResend(() => runJob([regular, newcomer, quiet, gone]));

  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), {
    sent: 2,
    total: 2,
    theme: theme.name,
    challenge: currentChallenge().categoryName,
  });
  const expected = await Promise.all([regular, newcomer].map(async (p) => ({ id: p.id, to: await emailOf(p.id) })));
  const sorted = emails.slice().sort(byRecipient);
  assert.deepEqual(
    sorted.map((e) => [e.to, e.from, e.subject, e.apiKey]),
    expected
      .sort((a, b) => a.to.localeCompare(b.to))
      .map((p) => [p.to, FAKE_FROM, `${theme.emoji} ${theme.description}`, FAKE_RESEND_KEY]),
  );
  sorted.forEach((e, i) => {
    const id = expected[i].id;
    assert.match(
      e.headers["List-Unsubscribe"],
      new RegExp(`^<${FAKE_SITE}/api/unsubscribe\\?uid=${id}&sig=[\\w-]+>$`),
      "a signed one-click unsubscribe link for that player",
    );
    assert.equal(e.headers["List-Unsubscribe-Post"], "List-Unsubscribe=One-Click");
  });
  assert.ok(sorted.some((e) => e.html.includes(`Hey Regular ${tag}`)));
  const note = { title: `Today's Daily Draft: ${theme.emoji} ${theme.name}`, body: theme.description, link: "/" };
  assert.deepEqual(await dailyDraftNotes(regular), [note]);
  assert.deepEqual(await dailyDraftNotes(newcomer), [note]);
  assert.deepEqual(await dailyDraftNotes(quiet), [note]);
  assert.deepEqual(await dailyDraftNotes(gone, 0), []);
});

test("an address Resend refuses is reported and the other emails still go out", async () => {
  const tag = uniqueTag();
  const fine = await gm(`Fine ${tag}`, { signedUpDaysAgo: 1 });
  const bounced = await gm(`Bounced ${tag}`, { signedUpDaysAgo: 1 });
  const bouncedEmail = await emailOf(bounced.id);

  const { result: res, emails } = await withFakeResend(
    () => runJob([fine, bounced]),
    (e) => (e.to === bouncedEmail ? "Invalid `to` field." : null),
  );

  const body = (await res.json()) as Record<string, unknown>;
  assert.deepEqual([body.sent, body.total, body.errors], [1, 2, [`${bouncedEmail}: Invalid \`to\` field.`]]);
  assert.deepEqual(emails.map((e) => e.to).sort(), [await emailOf(fine.id), bouncedEmail].sort());
});

test("without a Resend key the job fails (500): no email, no notification", async () => {
  const player = await gm(`Newcomer ${uniqueTag()}`, { signedUpDaysAgo: 1 });

  const { result: res, emails } = await withFakeResend(() =>
    withEnv({ RESEND_API_KEY: undefined }, () => runJob([player])),
  );

  assert.deepEqual(await errorOf(res), { status: 500, error: "RESEND_API_KEY not set" });
  assert.deepEqual(emails, []);
  assert.deepEqual(await dailyDraftNotes(player, 0), []);
});

test(
  "an active player with email off still gets the in-app notification when nobody is emailed",
  { todo: "violations.md: daily-email skips in-app notifications when nobody has email on" },
  async () => {
    const quiet = await gm(`Quiet ${uniqueTag()}`, { signedUpDaysAgo: 30, playedDaysAgo: 2, email: false });

    const { result: res, emails } = await withFakeResend(() => runJob([quiet]));

    assert.equal(res.status, 200);
    assert.deepEqual(emails, []);
    assert.equal((await dailyDraftNotes(quiet)).length, 1);
  },
);

/**
 * Action: the evening streak reminder (GET /api/cron/streak-reminder, Vercel
 * Cron with the cron secret). Every player with a streak of 2 or more who last
 * played yesterday (Eastern) and hasn't played today gets a "your streak ends
 * tonight" email through Resend, if they have email on.
 *
 * The job looks at every player and other API files run at the same time, so
 * each test lets it see only its own players (withView scopes `profiles` and
 * `notifiable_users` to them; the database still answers). Resend is faked
 * (tests/helpers/outsideServices.ts) and records each email. Wrong or missing
 * secrets are tested in tests/api/guards/cron.test.ts.
 */
import { before, test } from "node:test";
import assert from "node:assert/strict";
import { currentDay } from "@/domain/progression/missions";
import { dayRange } from "@/domain/site/analyticsReport";
import { errorOf, uniqueTag, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import { withCronSecret } from "../../helpers/guardsApi";
import { cronRequest, emailOf, newPlayer, viewStack, withView } from "../../helpers/adminCronApi";
import { FAKE_FROM, FAKE_RESEND_KEY, FAKE_SITE, withEnv, withFakeResend } from "../../helpers/outsideServices";

useLocalStack();
viewStack();
let GET: (request: Request) => Promise<Response>;
before(async () => {
  ({ GET } = await import("@/app/api/cron/streak-reminder/route"));
});

const SECRET = "streak-reminder-test-secret";
const today = () => currentDay();
const yesterday = () => dayRange(currentDay(), 2)[0];

/** Starting state: a player with a streak of `streak` last extended on `last`, email on or off. */
const gm = (name: string, streak: number, last: string, email = true) =>
  newPlayer(name, { streak_count: streak, streak_last_date: last, email_notifications: email });

/** The job, with the cron secret, seeing only `players`. */
const runJob = (players: TestPlayer[]) => {
  const ids = players.map((p) => p.id);
  return withCronSecret(SECRET, () =>
    withView({ scope: { profiles: ["id", ids], notifiable_users: ["id", ids] } }, () =>
      GET(cronRequest("/api/cron/streak-reminder", SECRET)),
    ),
  ).then((v) => v.result);
};

test("a player with a streak of 2+ who last played yesterday gets the reminder; short, safe and email-off streaks don't", async () => {
  const tag = uniqueTag();
  const atRisk = await gm(`AtRisk ${tag}`, 3, yesterday());
  const short = await gm(`Short ${tag}`, 1, yesterday());
  const safe = await gm(`Safe ${tag}`, 5, today());
  const muted = await gm(`Muted ${tag}`, 4, yesterday(), false);

  const { result: res, emails } = await withFakeResend(() => runJob([atRisk, short, safe, muted]));

  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { sent: 1, atRisk: 2 });
  assert.deepEqual(
    emails.map((e) => [e.to, e.from, e.subject, e.apiKey]),
    [[await emailOf(atRisk.id), FAKE_FROM, "🔥 Your 3-day streak ends tonight", FAKE_RESEND_KEY]],
  );
  assert.ok(emails[0].html.includes(`AtRisk ${tag}`), "the email greets the player by name");
  assert.match(
    emails[0].headers["List-Unsubscribe"],
    new RegExp(`^<${FAKE_SITE}/api/unsubscribe\\?uid=${atRisk.id}&sig=[\\w-]+>$`),
  );
});

test("with no streak at risk, nothing is sent", async () => {
  const tag = uniqueTag();
  const safe = await gm(`Safe ${tag}`, 5, today());
  const lapsed = await gm(`Lapsed ${tag}`, 6, dayRange(currentDay(), 3)[0]);

  const { result: res, emails } = await withFakeResend(() => runJob([safe, lapsed]));

  assert.deepEqual(await res.json(), { sent: 0, message: "No at-risk streaks." });
  assert.deepEqual(emails, []);
});

test("an address Resend refuses is reported, not counted as sent", async () => {
  const atRisk = await gm(`AtRisk ${uniqueTag()}`, 2, yesterday());
  const address = await emailOf(atRisk.id);

  const { result: res } = await withFakeResend(
    () => runJob([atRisk]),
    () => "Invalid `to` field.",
  );

  assert.deepEqual(await res.json(), { sent: 0, atRisk: 1, errors: [`${address}: Invalid \`to\` field.`] });
});

test("without a Resend key the job fails (500) and sends nothing", async () => {
  const atRisk = await gm(`AtRisk ${uniqueTag()}`, 3, yesterday());

  const { result: res, emails } = await withFakeResend(() =>
    withEnv({ RESEND_API_KEY: undefined }, () => runJob([atRisk])),
  );

  assert.deepEqual(await errorOf(res), { status: 500, error: "RESEND_API_KEY not set" });
  assert.deepEqual(emails, []);
});

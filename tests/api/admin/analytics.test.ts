/**
 * Action: an admin opens Analytics (GET /api/admin/analytics?days=&day=): per
 * Eastern day, who visited and what accounts did, and hour by hour for `day`.
 * The admins' own play is left out.
 *
 * The report counts everything in the database and other API files run at the
 * same time, so the test puts its visits (removed afterwards), games and sign-up in one random
 * Eastern hour 20 to 85 days ago (no other test writes there) and reads that
 * hour, plus the referrer and draft place it named with its own tag.
 * Refusing non-admins is tested in tests/api/guards/admin.test.ts.
 */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { currentDay } from "@/domain/progression/missions";
import { dayRange, easternDayHour, type AnalyticsReport } from "@/domain/site/analyticsReport";
import { errorOf, uniqueTag, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import { addGames, getAs, newAdmin, newPlayer, removeAdmins, setProfile } from "../../helpers/adminCronApi";

const { admin: db } = useLocalStack();
let GET: (request: Request) => Promise<Response>;
before(async () => {
  ({ GET } = await import("@/app/api/admin/analytics/route"));
});
const tags: string[] = [];
after(async () => {
  for (const tag of tags) await db.from("funnel_events").delete().like("vid", `${tag}%`);
  await removeAdmins();
});

const analytics = (admin: TestPlayer, query: string) => GET(getAs(`/api/admin/analytics?${query}`, admin));
/** The Eastern day `back` days before today. */
const daysAgo = (back: number) => dayRange(currentDay(), back + 1)[0];

/** The instant `minute` minutes into `hour` of the Eastern day `day` (EST or EDT). */
function easternInstant(day: string, hour: number, minute: number): Date {
  const [y, m, d] = day.split("-").map(Number);
  for (const offset of [5, 4]) {
    const t = new Date(Date.UTC(y, m - 1, d, hour + offset, minute));
    const e = easternDayHour(t);
    if (e.day === day && e.hour === hour) return t;
  }
  throw new Error(`no instant for ${day} ${hour}:00 Eastern`);
}

test("an admin gets the chosen day's hour with its visitors, drafts, people's games and sign-ups, leaving out the admin's own game", async () => {
  const tag = uniqueTag();
  tags.push(tag);
  const admin = await newAdmin();
  const person = await newPlayer(`Person ${tag}`);
  const day = daysAgo(20 + Math.floor(Math.random() * 66));
  const hour = Math.floor(Math.random() * 24);
  const at = (minute: number) => easternInstant(day, hour, minute).toISOString();
  const [first, second] = [`${tag}-a`, `${tag}-b`];
  const referrer = `${tag}.example.test`;
  const place = `place-${tag}`;
  const { error } = await db.from("funnel_events").insert([
    {
      at: at(1),
      vid: first,
      event: "visit",
      props: { new_visitor: true, referrer, signed_in: true },
      device: "phone",
    },
    { at: at(2), vid: first, event: "draft_started", props: { place, signed_in: true }, device: "phone" },
    { at: at(3), vid: second, event: "visit", props: {}, device: "desktop" },
    { at: at(4), vid: second, event: "draft_started", props: { place }, device: "desktop" },
  ]);
  if (error) throw new Error(error.message);
  await addGames([
    { user_id: person.id, played_at: at(5) },
    { user_id: person.id, played_at: at(6) },
    { user_id: admin.id, played_at: at(7) },
  ]);
  await setProfile(person.id, { created_at: at(0) });

  const res = await analytics(admin, `days=90&day=${day}`);

  assert.equal(res.status, 200);
  const report = (await res.json()) as AnalyticsReport;
  assert.equal(report.day, day);
  assert.deepEqual(report.hours[hour], {
    hour,
    visitors: 2,
    signedIn: 1,
    draftsStarted: 2,
    games: 2,
    signups: 1,
    players: 1,
    aiPlayers: 0,
    aiGames: 0,
  });
  assert.deepEqual(
    report.places.find((p) => p.place === place),
    { place, drafts: 2 },
  );
  const row = report.days.find((d) => d.day === day)!;
  assert.deepEqual(
    row.referrers.find((r) => r.host === referrer),
    { host: referrer, visits: 1 },
  );
});

test("days over 90 is read as 90: the report has 90 days ending today and a day 89 days ago can be picked", async () => {
  const admin = await newAdmin();
  const day = daysAgo(89);

  const res = await analytics(admin, `days=500&day=${day}`);

  assert.equal(res.status, 200);
  const report = (await res.json()) as AnalyticsReport;
  assert.equal(report.days.length, 90);
  assert.deepEqual([report.days[0].day, report.days[89].day], [day, currentDay()]);
});

test("a day before the range is refused (400): 20 days ago with the default 14 days", async () => {
  const admin = await newAdmin();
  assert.deepEqual(await errorOf(await analytics(admin, `day=${daysAgo(20)}`)), {
    status: 400,
    error: "Pick a day in the range.",
  });
});

test("a day after today is refused (400)", async () => {
  const admin = await newAdmin();
  const tomorrow = new Date(Date.parse(`${currentDay()}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
  assert.deepEqual(await errorOf(await analytics(admin, `day=${tomorrow}`)), {
    status: 400,
    error: "Pick a day in the range.",
  });
});

test("a day that isn't YYYY-MM-DD is refused (400)", async () => {
  const admin = await newAdmin();
  const [y, m, d] = currentDay().split("-").map(Number);
  assert.deepEqual(await errorOf(await analytics(admin, `day=${m}/${d}/${y}`)), {
    status: 400,
    error: "Pick a day in the range.",
  });
});

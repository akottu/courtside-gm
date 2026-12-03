/**
 * Action: an admin opens the Funnel (GET /api/admin/funnel?days=): what new
 * visitors went on to do, where drafts started, what was shared, where
 * visitors came from, and the daily poll's results, over the last `days`
 * days (1 to 90, default 14).
 *
 * The report counts every visitor in the database, so each test names its
 * visitors, draft place, share and referrer with its own tag, votes in polls
 * 3 to 13 days old under its own voter ids, reads only those entries, and
 * removes its rows afterwards. Refusing non-admins is tested in
 * tests/api/guards/admin.test.ts.
 */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { pollFor } from "@/domain/progression/dailyPoll";
import type { FunnelReport } from "@/domain/site/funnelReport";
import { uniqueTag, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import { getAs, msBefore, newAdmin, removeAdmins } from "../../helpers/adminCronApi";

const { admin: db } = useLocalStack();
let GET: (request: Request) => Promise<Response>;
before(async () => {
  ({ GET } = await import("@/app/api/admin/funnel/route"));
});

const tags: string[] = [];
after(async () => {
  for (const tag of tags) {
    await db.from("funnel_events").delete().like("vid", `${tag}%`);
    await db.from("poll_votes").delete().like("voter", `${tag}%`);
  }
  await removeAdmins();
});
const newTag = () => {
  const tag = uniqueTag();
  tags.push(tag);
  return tag;
};

const DAY = 86_400_000;
type Report = FunnelReport & { polls: { day: string; options: string[]; people: [number, number] }[] };

const funnel = async (admin: TestPlayer, query = "") => {
  const res = await GET(getAs(`/api/admin/funnel${query}`, admin));
  assert.equal(res.status, 200);
  return (await res.json()) as Report;
};

async function addEvents(rows: { at: string; vid: string; event: string; props?: object; device?: string }[]) {
  const { error } = await db.from("funnel_events").insert(rows.map((r) => ({ props: {}, device: null, ...r })));
  if (error) throw new Error(error.message);
}

test("an admin gets the tagged visitors' draft place, share, referrer and poll votes in the report", async () => {
  const tag = newTag();
  const admin = await newAdmin();
  const now = Date.now();
  const at = (hoursAgo: number) => msBefore(now, hoursAgo * 3_600_000);
  const [newcomer, regular] = [`${tag}-new`, `${tag}-old`];
  const [place, what, referrer] = [`place-${tag}`, `what-${tag}`, `${tag}.example.test`];
  await addEvents([
    { at: at(50), vid: newcomer, event: "visit", props: { new_visitor: true, referrer }, device: "phone" },
    { at: at(49), vid: newcomer, event: "draft_started", props: { place } },
    { at: at(48), vid: newcomer, event: "draft_finished", props: { place } },
    { at: at(47), vid: newcomer, event: "shared", props: { what } },
    { at: at(30), vid: regular, event: "visit", props: { new_visitor: false } },
    { at: at(29), vid: regular, event: "draft_started", props: { place } },
  ]);
  const poll = new Date(now - (3 + Math.floor(Math.random() * 11)) * DAY).toLocaleDateString("en-CA", {
    timeZone: "America/New_York",
  });
  const { error } = await db.from("poll_votes").insert([
    { poll, voter: `${tag}-1`, choice: 0 },
    { poll, voter: `${tag}-2`, choice: 0 },
    { poll, voter: `${tag}-3`, choice: 1 },
  ]);
  if (error) throw new Error(error.message);

  const report = await funnel(admin);

  assert.equal(report.days, 14);
  assert.deepEqual(
    report.places.find((p) => p.place === place),
    { place, started: 2, finished: 1 },
  );
  assert.deepEqual(
    report.shares.find((s) => s.what === what),
    { what, count: 1 },
  );
  assert.deepEqual(
    report.referrers.find((r) => r.host === referrer),
    { host: referrer, visitors: 1 },
  );
  assert.deepEqual(
    report.polls.find((p) => p.day === poll),
    { day: poll, options: pollFor(poll).options, people: [2, 1] },
  );
});

test("a share older than the window isn't counted: 20 days ago with the default 14 days", async () => {
  const tag = newTag();
  const admin = await newAdmin();
  const what = `what-${tag}`;
  await addEvents([{ at: msBefore(Date.now(), 20 * DAY), vid: `${tag}-v`, event: "shared", props: { what } }]);

  const report = await funnel(admin);

  assert.equal(
    report.shares.find((s) => s.what === what),
    undefined,
  );
});

test("days=30 counts a share from 20 days ago", async () => {
  const tag = newTag();
  const admin = await newAdmin();
  const what = `what-${tag}`;
  await addEvents([{ at: msBefore(Date.now(), 20 * DAY), vid: `${tag}-v`, event: "shared", props: { what } }]);

  const report = await funnel(admin, "?days=30");

  assert.equal(report.days, 30);
  assert.deepEqual(
    report.shares.find((s) => s.what === what),
    { what, count: 1 },
  );
});

test("days over 90 is read as 90", async () => {
  const admin = await newAdmin();
  assert.equal((await funnel(admin, "?days=365")).days, 90);
});

test("days that isn't a number is read as the default 14", async () => {
  const admin = await newAdmin();
  assert.equal((await funnel(admin, "?days=lots")).days, 14);
});

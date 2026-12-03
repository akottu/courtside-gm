/**
 * Action: a visitor's browser records a funnel event (POST /api/track,
 * { vid, event, path, props }). Anonymous; stored with the service role in
 * funnel_events. Answers have no body: 204 stored (or skipped), 400 refused,
 * 413 too big. Runs against the local Supabase stack.
 *
 * Each test uses browser ids of its own (`newVid`) and reads back only their rows.
 */
import { before, test } from "node:test";
import assert from "node:assert/strict";
import { useLocalStack } from "../../helpers/localSupabase";
import { funnelEvents, newVid, postReq } from "../../helpers/siteApi";

useLocalStack();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/track/route"));
});

const DESKTOP = "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 Safari/605.1.15";
const PHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile/15E148";

const track = (body: unknown, ua = DESKTOP) => POST(postReq("/api/track", body, { headers: { "user-agent": ua } }));

// ── Happy path ────────────────────────────────────────────────────────────────

test("an event from a phone is stored with its browser id, page and device", async () => {
  const vid = newVid();
  const res = await track({ vid, event: "draft_started", path: "/draft", props: { mode: "standard" } }, PHONE);
  assert.equal(res.status, 204);
  assert.deepEqual(await funnelEvents(vid), [
    { vid, event: "draft_started", path: "/draft", props: { mode: "standard" }, device: "phone" },
  ]);
});

test("only flat, small properties are kept: long text cut to 80, the page to 120, at most 12 keys", async () => {
  const vid = newVid();
  const props: Record<string, unknown> = {
    pool: "x".repeat(200),
    wins: 3,
    won: true,
    gone: null,
    nested: { a: 1 },
    list: [1, 2],
    huge: "INFINITY",
    "Bad-Key": "dropped",
  };
  for (let i = 0; i < 10; i++) props[`extra_${"abcdefghij"[i]}`] = i;
  // JSON has no Infinity; a number too big for a double (1e999) parses as one.
  const body = JSON.stringify({ vid, event: "visit", path: "/" + "p".repeat(300), props }).replace(
    '"INFINITY"',
    "1e999",
  );
  assert.equal((await track(body)).status, 204);
  const [row] = await funnelEvents(vid);
  assert.equal(row.path, "/" + "p".repeat(119));
  assert.equal(row.device, "desktop");
  // The first 12 keys are looked at; of those, nested values, lists, Infinity and a bad key name are dropped.
  assert.deepEqual(row.props, {
    pool: "x".repeat(80),
    wins: 3,
    won: true,
    gone: null,
    extra_a: 0,
    extra_b: 1,
    extra_c: 2,
    extra_d: 3,
  });
});

// ── Sad path: valid request, not stored ───────────────────────────────────────

test("an event from a bot or crawler is skipped (204) and nothing is stored", async () => {
  for (const ua of ["Googlebot/2.1", "Mozilla/5.0 (compatible; bingbot/2.0)", "Yahoo! Slurp", "HeadlessChrome/120"]) {
    const vid = newVid();
    assert.equal((await track({ vid, event: "visit" }, ua)).status, 204, ua);
    assert.deepEqual(await funnelEvents(vid), [], ua);
  }
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("a body over 2000 characters is refused (413) and nothing is stored", async () => {
  const vid = newVid();
  const body = JSON.stringify({ vid, event: "visit", path: "/", props: { note: "x".repeat(2000) } });
  assert.equal((await track(body)).status, 413);
  assert.deepEqual(await funnelEvents(vid), []);
});

test("a body of exactly 2000 characters is accepted", async () => {
  const vid = newVid();
  const base = JSON.stringify({ vid, event: "visit", path: "" });
  const body = JSON.stringify({ vid, event: "visit", path: "p".repeat(2000 - base.length) });
  assert.equal(body.length, 2000);
  assert.equal((await track(body)).status, 204);
  assert.equal((await funnelEvents(vid)).length, 1);
});

test("a bad browser id, an unknown event or a body that isn't JSON is refused (400) and nothing is stored", async () => {
  const vid = newVid();
  // Bad ids of this test's own (unique per run), so a row under one would be this run's.
  const short = newVid().slice(-7);
  const spaced = `has space ${newVid()}`;
  const cases: [string, unknown][] = [
    ["not json", "{vid:"],
    ["unknown event", { vid, event: "bought_coins" }],
    ["no event", { vid }],
    ["event not text", { vid, event: 1 }],
    ["short id", { vid: short, event: "visit" }],
    ["id with a space", { vid: spaced, event: "visit" }],
    ["id not text", { vid: 12345678, event: "visit" }],
  ];
  for (const [what, body] of cases) assert.equal((await track(body)).status, 400, what);
  for (const v of [vid, short, spaced]) assert.deepEqual(await funnelEvents(v), [], v);
});

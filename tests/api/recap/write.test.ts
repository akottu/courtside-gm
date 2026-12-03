/**
 * Action: the results screen asks for an AI recap of a CPU series
 * (POST /api/recap, { category, userRoster, cpuRoster, games, userWins,
 * cpuWins, userAvg, cpuAvg, box? }). Public; the payload is checked to a fixed
 * shape (400, { recap: null }) before anything else, and each caller (by
 * x-forwarded-for) gets at most 4 a minute and 40 a day, kept in the server's
 * memory. With no ANTHROPIC_API_KEY, or past the limit, the answer is
 * { recap: null } and the browser keeps its template recap.
 *
 * The Anthropic API is faked: requests to api.anthropic.com are answered in
 * the test (`withFakeService`) and recorded; nothing leaves the machine. Each
 * test uses a caller address of its own, so the in-memory limit is per test.
 * The clock (Date only) is frozen while a test counts against the limit, so
 * every call falls in the same minute.
 */
import { before, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { useLocalStack } from "../../helpers/localSupabase";
import {
  anthropicReply,
  farOffInstant,
  frozenAt,
  postReq,
  withFakeService,
  type FakeCall,
} from "../../helpers/siteApi";

useLocalStack();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/recap/route"));
});

const AI_HOST = "api.anthropic.com";
const KEY = { ANTHROPIC_API_KEY: "test-key-not-real" };

const player = (name: string, i: number) => ({
  name,
  positionAssigned: ["PG", "SG", "SF", "PF", "C"][i % 5],
  positions: "PG/SG",
  rating: 90,
  effectiveRating: 88,
  paid: 5,
});
const roster = (prefix: string, size = 5) => Array.from({ length: size }, (_, i) => player(`${prefix} ${i + 1}`, i));

/** A well-formed request: a 4-1 series in a Standard game. */
const series = (over: Record<string, unknown> = {}) => ({
  category: "modern-day",
  userRoster: roster("Mine"),
  cpuRoster: roster("Theirs"),
  games: [1, 2, 3, 4, 5].map((game) => ({ game, userScore: 100 + game, cpuScore: game === 3 ? 120 : 90 })),
  userWins: 4,
  cpuWins: 1,
  userAvg: 88.4,
  cpuAvg: 85.2,
  ...over,
});

const ask = (body: unknown, caller: string) =>
  POST(postReq("/api/recap", body, { headers: { "x-forwarded-for": `${caller}, 10.0.0.1` } }));

/** Runs `action` with the AI faked to answer `text` and a key set; passes the recorded calls. */
const withAi = <T>(action: (calls: FakeCall[]) => Promise<T>, text = "Upset in Five\nYou won it.") =>
  withFakeService(AI_HOST, () => anthropicReply(text), KEY, action);

/** The prompt text the AI was sent. */
const promptOf = (call: FakeCall) => (call.body.messages as { content: string }[])[0].content;

// ── Happy path ────────────────────────────────────────────────────────────────

test("with the AI set up, a valid series gets the AI's recap, written from the series sent", async () => {
  await withAi(async (calls) => {
    const res = await ask(series(), randomUUID());
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { recap: "Upset in Five\nYou won it." });
    assert.equal(calls.length, 1);
    const prompt = promptOf(calls[0]);
    for (const bit of ["Mine 1", "Theirs 5", "- Game 3: user 103, CPU 120", "user won the series 4-1"]) {
      assert.ok(prompt.includes(bit), `the prompt has "${bit}"`);
    }
  });
});

test("a single-game Blacktop request with its box score is accepted and the box score reaches the AI", async () => {
  await withAi(async (calls) => {
    const box = {
      user: [{ name: "Mine 1", pts: 12, reb: 3, ast: 2 }],
      cpu: [{ name: "Theirs 1", pts: 9, reb: 4, ast: 1 }],
    };
    const body = series({
      userRoster: roster("Mine", 3),
      cpuRoster: roster("Theirs", 3),
      games: [{ game: 1, userScore: 21, cpuScore: 17 }],
      userWins: 1,
      cpuWins: 0,
      box,
    });
    const res = await ask(body, randomUUID());
    assert.equal(res.status, 200);
    assert.equal(calls.length, 1);
    assert.ok(promptOf(calls[0]).includes("- Mine 1: 12 pts, 3 reb, 2 ast"));
  });
});

test("with no AI key the answer is { recap: null } (the browser keeps its template) and the AI isn't asked", async () => {
  await withFakeService(
    AI_HOST,
    () => anthropicReply("never"),
    {},
    async (calls) => {
      const res = await ask(series(), randomUUID());
      assert.equal(res.status, 200);
      assert.deepEqual(await res.json(), { recap: null });
      assert.equal(calls.length, 0);
    },
  );
});

// ── Sad path: valid request, not allowed ──────────────────────────────────────

test("a caller's fifth request within a minute gets no recap and doesn't reach the AI; another caller still does", async () => {
  const caller = randomUUID();
  await frozenAt(farOffInstant(), () =>
    withAi(async (calls) => {
      for (let i = 0; i < 4; i++)
        assert.notEqual((await (await ask(series(), caller)).json()).recap, null, `call ${i + 1}`);
      const fifth = await ask(series(), caller);
      assert.equal(fifth.status, 200);
      assert.deepEqual(await fifth.json(), { recap: null });
      assert.equal(calls.length, 4);
      assert.notEqual((await (await ask(series(), randomUUID())).json()).recap, null, "a different caller");
      assert.equal(calls.length, 5);
    }),
  );
});

test("a caller's 41st request in a day gets no recap, even spread a minute apart", async () => {
  const caller = randomUUID();
  const start = farOffInstant();
  await withAi(async (calls) => {
    for (let i = 0; i < 40; i++) {
      await frozenAt(new Date(start.getTime() + i * 61_000), () => ask(series(), caller));
    }
    assert.equal(calls.length, 40);
    const res = await frozenAt(new Date(start.getTime() + 40 * 61_000), () => ask(series(), caller));
    assert.deepEqual(await res.json(), { recap: null });
    assert.equal(calls.length, 40);
  });
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("a malformed series is refused (400, no recap) and the AI isn't asked", async () => {
  const caller = randomUUID();
  const cases: [string, unknown][] = [
    ["not JSON", "{category:"],
    ["no category", series({ category: undefined })],
    ["blank category", series({ category: "   " })],
    ["category over 40", series({ category: "c".repeat(41) })],
    ["roster of 4", series({ userRoster: roster("Mine", 4), cpuRoster: roster("Theirs", 4) })],
    ["rosters of different sizes", series({ cpuRoster: roster("Theirs", 3) })],
    ["rating over 100", series({ userRoster: [{ ...player("X", 0), rating: 101 }, ...roster("Mine").slice(1)] })],
    ["rating as text", series({ userRoster: [{ ...player("X", 0), rating: "90" }, ...roster("Mine").slice(1)] })],
    ["name over 60", series({ userRoster: [player("n".repeat(61), 0), ...roster("Mine").slice(1)] })],
    ["no games", series({ games: [] })],
    ["eight games", series({ games: Array.from({ length: 8 }, () => ({ game: 1, userScore: 1, cpuScore: 2 })) })],
    ["game 8", series({ games: [{ game: 8, userScore: 1, cpuScore: 2 }] })],
    ["score over 300", series({ games: [{ game: 1, userScore: 301, cpuScore: 2 }] })],
    ["five wins", series({ userWins: 5 })],
    ["average as text", series({ userAvg: "88" })],
    ["a list, not an object", [series()]],
  ];
  await withAi(async (calls) => {
    for (const [what, body] of cases) {
      const res = await ask(body, caller);
      assert.equal(res.status, 400, what);
      assert.equal((await res.json()).recap, null, what);
    }
    assert.equal(calls.length, 0);
  });
});

test("a malformed box score is dropped, not fatal: the Blacktop recap is still written, without it", async () => {
  const blacktop = (box: unknown) =>
    series({
      userRoster: roster("Mine", 3),
      cpuRoster: roster("Theirs", 3),
      games: [{ game: 1, userScore: 21, cpuScore: 17 }],
      userWins: 1,
      cpuWins: 0,
      box,
    });
  const good = [{ name: "Mine 1", pts: 12, reb: 3, ast: 2 }];
  const bad: [string, unknown][] = [
    ["points as text", { user: [{ name: "Mine 1", pts: "lots", reb: 1, ast: 1 }], cpu: good }],
    ["more lines than players", { user: good, cpu: [...good, ...good, ...good, ...good] }],
    ["no CPU side", { user: good }],
  ];
  await withAi(async (calls) => {
    for (const [what, box] of bad) {
      const res = await ask(blacktop(box), randomUUID());
      assert.equal(res.status, 200, what);
      assert.ok(!promptOf(calls[calls.length - 1]).includes("BOX SCORE"), what);
    }
    assert.equal(calls.length, bad.length);
  });
});

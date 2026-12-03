/**
 * Action: a player's browser reports a crash (POST /api/client-error,
 * { message, path, where, ua, stack }). The report goes to the server log
 * (what Vercel's Logs show), nothing is stored. Answers have no body.
 *
 * Sad path: n/a, public crash reports; any caller may send one (approved
 * public list), and nothing is refused for a well-formed report.
 *
 * The ending state is the server log: console.error is watched (mock.method)
 * for each test and restored afterwards.
 */
import { before, mock, test } from "node:test";
import assert from "node:assert/strict";
import { useLocalStack } from "../../helpers/localSupabase";
import { postReq } from "../../helpers/siteApi";

useLocalStack();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/client-error/route"));
});

/** Sends `body` and returns the answer and the lines the server logged. */
async function report(body: unknown): Promise<{ status: number; text: string; logged: string[] }> {
  const log = mock.method(console, "error", () => {});
  try {
    const res = await POST(postReq("/api/client-error", body));
    return { status: res.status, text: await res.text(), logged: log.mock.calls.map((c) => c.arguments.join(" ")) };
  } finally {
    log.mock.restore();
  }
}

// ── Happy path ────────────────────────────────────────────────────────────────

test("a crash report is written to the server log with its message, page, place, browser and stack (204)", async () => {
  const res = await report({
    message: "Cannot read properties of undefined",
    path: "/draft",
    where: "boundary",
    ua: "Mozilla/5.0 Test",
    stack: "at Draft (draft.tsx:10)",
  });
  assert.deepEqual([res.status, res.text], [204, ""]);
  assert.deepEqual(res.logged, [
    "[client error] Cannot read properties of undefined\n  page: /draft (boundary)\n  browser: Mozilla/5.0 Test\nat Draft (draft.tsx:10)",
  ]);
});

test("long fields are cut (message 300, page 200, place 40, stack 1500) and non-text fields left blank", async () => {
  const res = await report({
    message: "m".repeat(400),
    path: "p".repeat(250),
    where: "w".repeat(50),
    ua: 5,
    stack: "s".repeat(1600),
  });
  assert.equal(res.status, 204);
  assert.deepEqual(res.logged, [
    `[client error] ${"m".repeat(300)}\n  page: ${"p".repeat(200)} (${"w".repeat(40)})\n  browser: \n${"s".repeat(1500)}`,
  ]);
});

test("a report of exactly 4000 characters is accepted and logged", async () => {
  const base = JSON.stringify({ message: "" });
  const body = JSON.stringify({ message: "m".repeat(4000 - base.length) });
  assert.equal(body.length, 4000);
  const res = await report(body);
  assert.equal(res.status, 204);
  assert.equal(res.logged.length, 1);
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("a report over 4000 characters is refused (413) and nothing is logged", async () => {
  const res = await report({ message: "m".repeat(4000) });
  assert.deepEqual([res.status, res.logged], [413, []]);
});

test("a body that isn't JSON is refused (400) and nothing is logged", async () => {
  for (const body of ["not json", "{message:", ""]) {
    const res = await report(body);
    assert.deepEqual([res.status, res.logged], [400, []], JSON.stringify(body));
  }
});

/**
 * Action: on /admin/analytics the admin picks whose activity to show (real
 * users, AI GMs or both), and accountsFor gives a day's account totals for it.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { accountsFor } from "@/domain/site/analyticsReport";
import { emptyAnalyticsDay } from "../../helpers/site";

const day = emptyAnalyticsDay("2026-11-30", {
  players: 3,
  games: 5,
  online: 1,
  groups: 2,
  chats: 7,
  visitors: 40,
  aiGms: { players: 2, games: 11, online: 4, groups: 0, chats: 1 },
});

// ── Happy path ────────────────────────────────────────────────────────────────

test("'people' shows only real users' accounts", () => {
  assert.deepEqual(accountsFor(day, "people"), { players: 3, games: 5, online: 1, groups: 2, chats: 7 });
});

test("'ai' shows only the AI GMs' accounts", () => {
  assert.deepEqual(accountsFor(day, "ai"), { players: 2, games: 11, online: 4, groups: 0, chats: 1 });
});

test("'all' adds real users and AI GMs, column by column", () => {
  assert.deepEqual(accountsFor(day, "all"), { players: 5, games: 16, online: 5, groups: 2, chats: 8 });
});

// Sad path: doesn't apply. Every audience is allowed and every day has both
// sets of totals; a quiet day is just the happy path with zeros.
//
// Invalid input: the audience is a closed type; /api/admin/activity and the
// analytics page only pass "people", "ai" or "all" (the route refuses others).

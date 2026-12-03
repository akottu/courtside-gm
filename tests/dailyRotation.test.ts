import assert from "node:assert/strict";
import { test } from "node:test";
import { dailyTheme } from "@/domain/progression/dailyThemes";

// Pools that shipped on Dec 2, 2026 join the rotation on Dec 3.
const JOINED_DEC_3 = ["hawks-legends", "thunder-legends", "celtics-vs-pistons", "heat-vs-celtics"];

test("Daily draft: adding pools mid-day leaves that day's draft as it was", () => {
  // c-only was the Dec 2 draft before the 24 new pools shipped that afternoon.
  assert.equal(dailyTheme(new Date("2026-12-02T20:00:00Z")).theme.id, "c-only");
});

test("Daily draft: a new pool never comes up before the day it joins the rotation", () => {
  const before = Array.from({ length: 200 }, (_, i) => new Date(Date.UTC(2026, 11, 2, 17) - i * 86_400_000));
  const picks = new Set(before.map((d) => dailyTheme(d).theme.id));
  for (const id of JOINED_DEC_3) assert.ok(!picks.has(id), `${id} came up before Dec 3`);
});

test("Daily draft: from the day it joins, a new pool is in the rotation", () => {
  const after = Array.from({ length: 400 }, (_, i) => new Date(Date.UTC(2026, 11, 3, 17) + i * 86_400_000));
  const picks = new Set(after.map((d) => dailyTheme(d).theme.id));
  for (const id of JOINED_DEC_3) assert.ok(picks.has(id), `${id} never came up`);
});

// The site link preview's five jerseys (src/domain/site/previewJerseys.ts): a starting five of household names,
// new each day, five teams, five color families, at most one white.
import { test } from "node:test";
import assert from "node:assert/strict";
import { colorFamily, PREVIEW_JERSEY_COUNT, previewJerseys } from "@/domain/site/previewJerseys";
import { JERSEYS } from "@/domain/players/jerseyIndex.generated";
import { GRADIENT } from "@/domain/progression/jerseyKits";

const DAYS = Array.from({ length: 60 }, (_, i) => new Date(Date.UTC(2026, 11, 1 + i)).toISOString().slice(0, 10));
const variant = (key: string) => JERSEYS.find((j) => j.key === key)!;
const body = (k: { body: string; gradient?: readonly string[] }) => (k.body === GRADIENT ? k.gradient![0] : k.body);

// ── Happy ────────────────────────────────────────────────────────────

test("every day has five jerseys from five players on five teams, each a real locker jersey", () => {
  for (const day of DAYS) {
    const five = previewJerseys(day);
    assert.equal(five.length, PREVIEW_JERSEY_COUNT, day);
    assert.equal(new Set(five.map((j) => variant(j.key).playerId)).size, PREVIEW_JERSEY_COUNT, `${day}: players`);
    assert.equal(new Set(five.map((j) => variant(j.key).team)).size, PREVIEW_JERSEY_COUNT, `${day}: teams`);
    for (const j of five) assert.equal(j.number, variant(j.key).doubleZero ? "00" : String(variant(j.key).number));
  }
});

test("no two of a day's five share a color family, so at most one is white", () => {
  for (const day of DAYS) {
    const families = previewJerseys(day).map((j) => colorFamily(body(j.kit)));
    assert.equal(new Set(families).size, families.length, `${day}: ${families.join(" ")}`);
    assert.ok(families.filter((f) => f === "white").length <= 1, day);
  }
});

test("the same day always draws the same five, and the five change from day to day", () => {
  assert.deepEqual(
    previewJerseys("2027-01-05").map((j) => j.key),
    previewJerseys("2027-01-05").map((j) => j.key),
  );
  assert.ok(
    new Set(
      DAYS.map((d) =>
        previewJerseys(d)
          .map((j) => j.key)
          .join(),
      ),
    ).size > 50,
  );
});

test("color families: white, black and gray for the colorless; hues for the rest", () => {
  assert.equal(colorFamily("#FFFFFF"), "white");
  assert.equal(colorFamily("#F4F1E8"), "white");
  assert.equal(colorFamily("#111111"), "black");
  assert.equal(colorFamily("#C4CED4"), "gray");
  assert.equal(colorFamily("#552583"), "purple");
  assert.equal(colorFamily("#FDB927"), "gold");
  assert.equal(colorFamily("#CE1141"), "red");
  assert.equal(colorFamily("#007A33"), "green");
  assert.equal(colorFamily("#1D428A"), "blue");
});

// ── Sad ──────────────────────────────────────────────────────────────

test("two blues are one family: the five never hold both", () => {
  assert.equal(colorFamily("#0077C0"), colorFamily("#002B5E"));
});

// ── Invalid input ────────────────────────────────────────────────────

test("a day string that isn't a date still draws a full, steady five", () => {
  const five = previewJerseys("not a day");
  assert.equal(five.length, PREVIEW_JERSEY_COUNT);
  assert.deepEqual(
    five.map((j) => j.key),
    previewJerseys("not a day").map((j) => j.key),
  );
});

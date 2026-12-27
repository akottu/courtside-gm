/**
 * Action: the home page picks the trailer to show (latestTrailer in src/domain/site/trailers.ts): the newest one
 * already posted, or none before the first.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { latestTrailer, type Trailer } from "@/domain/site/trailers";

const t = (mode: string, postedAt: string, youtubeId = `id-${mode}`): Trailer => ({ mode, youtubeId, postedAt });
const LIST = [
  t("Standard", "2026-12-25T16:00:00-05:00"),
  t("Mystery", "2026-12-26T16:00:00-05:00"),
  t("Blacktop", "2026-12-27T16:00:00-05:00"),
];

// ── Happy path ────────────────────────────────────────────────────────────────

test("between two posting times, the slot shows the newer trailer already up, not the one scheduled next", () => {
  assert.equal(latestTrailer(LIST, new Date("2026-12-26T18:00:00-05:00"))?.mode, "Mystery");
});

test("a trailer shows from the minute it goes public", () => {
  assert.equal(latestTrailer(LIST, new Date("2026-12-27T16:00:00-05:00"))?.mode, "Blacktop");
});

test("the list's order doesn't matter: the newest posted wins", () => {
  assert.equal(latestTrailer([...LIST].reverse(), new Date("2027-01-05T00:00:00Z"))?.mode, "Blacktop");
});

// ── Sad path ──────────────────────────────────────────────────────────────────

test("before the first trailer goes up, there's none to show", () => {
  assert.equal(latestTrailer(LIST, new Date("2026-12-25T15:59:00-05:00")), null);
  assert.equal(latestTrailer([], new Date("2026-12-30T00:00:00Z")), null);
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("an entry with no video id or an unreadable time is skipped, not shown", () => {
  const list = [
    t("Standard", "2026-12-25T16:00:00-05:00"),
    t("Mystery", "2026-12-26T16:00:00-05:00", ""),
    t("Blacktop", "soon"),
  ];
  assert.equal(latestTrailer(list, new Date("2027-01-05T00:00:00Z"))?.mode, "Standard");
});

// ── The batch goes on the site at the Short's 9 PM ───────────────────────────

const batch = (mode: string, day: string): Trailer => ({
  mode,
  youtubeId: `id-${mode}`,
  postedAt: `${day}T15:00:00-05:00`,
  shortId: `short-${mode}`,
  shortPostedAt: `${day}T21:00:00-05:00`,
});
const BATCHES = [batch("Mystery", "2026-12-26"), batch("Blacktop", "2026-12-27")];

test("between the trailer's 3 PM and its Short's 9 PM, the slot keeps the day before's batch", () => {
  assert.equal(latestTrailer(BATCHES, new Date("2026-12-27T16:45:00-05:00"))?.mode, "Mystery");
});

test("at the Short's 9 PM the slot moves to the new batch, trailer and Short together", () => {
  assert.equal(latestTrailer(BATCHES, new Date("2026-12-27T21:00:00-05:00"))?.mode, "Blacktop");
});

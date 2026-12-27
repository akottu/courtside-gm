/**
 * Action: a mode's rules link to its trailer (modeTrailer in src/domain/site/trailers.ts): the mode's own trailer,
 * once it's public.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { modeTrailer, type Trailer } from "@/domain/site/trailers";

const t = (mode: string, postedAt: string, youtubeId = `id-${mode}`): Trailer => ({ mode, youtubeId, postedAt });
const LIST = [
  t("Standard", "2026-12-25T15:00:00-05:00"),
  t("Mystery", "2026-12-26T15:00:00-05:00"),
  t("Full GM", "2026-12-28T15:00:00-05:00"),
];
const NOW = new Date("2026-12-27T12:00:00-05:00");

// ── Happy path ────────────────────────────────────────────────────────────────

test("a mode's rules get its own trailer once it's up, by the mode's name", () => {
  assert.equal(modeTrailer(LIST, "Mystery", NOW)?.youtubeId, "id-Mystery");
  assert.equal(modeTrailer(LIST, "full gm", new Date("2026-12-28T15:00:00-05:00"))?.youtubeId, "id-Full GM");
});

// ── Sad path ──────────────────────────────────────────────────────────────────

test("a trailer scheduled for later isn't linked yet, and a mode with no trailer gets none", () => {
  assert.equal(modeTrailer(LIST, "Full GM", NOW), null);
  assert.equal(modeTrailer(LIST, "Blacktop", NOW), null);
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("a trailer with no video id or an unreadable posting time is never linked", () => {
  assert.equal(modeTrailer([t("Mystery", "2026-12-26T15:00:00-05:00", "")], "Mystery", NOW), null);
  assert.equal(modeTrailer([t("Mystery", "someday")], "Mystery", NOW), null);
  assert.equal(modeTrailer(LIST, "", NOW), null);
});

test("a mode's rules link its trailer only once its Short is up too (the Short's 9 PM)", () => {
  const blacktop: Trailer = {
    mode: "Blacktop",
    youtubeId: "id-Blacktop",
    postedAt: "2026-12-27T15:00:00-05:00",
    shortId: "short-Blacktop",
    shortPostedAt: "2026-12-27T21:00:00-05:00",
  };
  assert.equal(modeTrailer([blacktop], "Blacktop", new Date("2026-12-27T16:45:00-05:00")), null);
  assert.equal(modeTrailer([blacktop], "Blacktop", new Date("2026-12-27T21:00:00-05:00"))?.youtubeId, "id-Blacktop");
});

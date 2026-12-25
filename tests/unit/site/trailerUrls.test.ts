/**
 * Actions: the trailer slot's links (trailerEmbed, trailerLink in src/domain/site/trailers.ts): the video's
 * privacy-enhanced player and the video on YouTube.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { shortLink, trailerEmbed, trailerLink, type Trailer } from "@/domain/site/trailers";

const T: Trailer = { mode: "Standard", youtubeId: "dQw4w9WgXcQ", postedAt: "2026-12-25T16:00:00-05:00" };

// ── Happy path ────────────────────────────────────────────────────────────────

test("the player is YouTube's no-cookie one, waiting for its own play button, with no other channels' videos after", () => {
  assert.equal(trailerEmbed(T), "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0");
});

test("the YouTube link opens the video's watch page", () => {
  assert.equal(trailerLink(T), "https://www.youtube.com/watch?v=dQw4w9WgXcQ");
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("an id with characters that don't belong in a link is escaped, so it can't change where the link goes", () => {
  const bad = { ...T, youtubeId: "x/../y?z=1&a" };
  assert.equal(trailerEmbed(bad), "https://www.youtube-nocookie.com/embed/x%2F..%2Fy%3Fz%3D1%26a?rel=0");
  assert.equal(trailerLink(bad), "https://www.youtube.com/watch?v=x%2F..%2Fy%3Fz%3D1%26a");
});

// ── The Short's link (shortLink) ─────────────────────────────────────────────

test("once the Short is public, the link opens it in YouTube's Shorts player", () => {
  const t = { ...T, shortId: "s1", shortPostedAt: "2026-12-26T12:00:00-05:00" };
  assert.equal(shortLink(t, new Date("2026-12-26T12:00:00-05:00")), "https://www.youtube.com/shorts/s1");
});

test("before the Short goes up, or when the trailer has none, there's no link", () => {
  const t = { ...T, shortId: "s1", shortPostedAt: "2026-12-26T12:00:00-05:00" };
  assert.equal(shortLink(t, new Date("2026-12-26T11:59:00-05:00")), null);
  assert.equal(shortLink(T, new Date("2027-01-01T00:00:00Z")), null);
});

test("a Short with no post time of its own goes up with the trailer; an unreadable time shows no link", () => {
  assert.equal(
    shortLink({ ...T, shortId: "s1" }, new Date("2026-12-25T16:00:00-05:00")),
    "https://www.youtube.com/shorts/s1",
  );
  assert.equal(shortLink({ ...T, shortId: "s1", shortPostedAt: "tomorrow" }, new Date("2027-01-01T00:00:00Z")), null);
  assert.equal(
    shortLink({ ...T, shortId: "a/b?c" }, new Date("2027-01-01T00:00:00Z")),
    "https://www.youtube.com/shorts/a%2Fb%3Fc",
  );
});

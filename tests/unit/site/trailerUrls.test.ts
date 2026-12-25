/**
 * Actions: the trailer slot's links (trailerThumb, trailerEmbed, trailerLink in src/domain/site/trailers.ts): the
 * video's picture, its privacy-enhanced player, and the video on YouTube.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { trailerEmbed, trailerLink, trailerThumb, type Trailer } from "@/domain/site/trailers";

const T: Trailer = { mode: "Standard", youtubeId: "dQw4w9WgXcQ", postedAt: "2026-12-25T16:00:00-05:00" };

// ── Happy path ────────────────────────────────────────────────────────────────

test("the picture is the video's own YouTube thumbnail", () => {
  assert.equal(trailerThumb(T), "https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg");
});

test("the player is YouTube's no-cookie one, starting at once, with no other channels' videos after", () => {
  assert.equal(trailerEmbed(T), "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1&rel=0");
});

test("the YouTube link opens the video's watch page", () => {
  assert.equal(trailerLink(T), "https://www.youtube.com/watch?v=dQw4w9WgXcQ");
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("an id with characters that don't belong in a link is escaped, so it can't change where the link goes", () => {
  const bad = { ...T, youtubeId: "x/../y?z=1&a" };
  assert.equal(trailerThumb(bad), "https://i.ytimg.com/vi/x%2F..%2Fy%3Fz%3D1%26a/hqdefault.jpg");
  assert.equal(trailerEmbed(bad), "https://www.youtube-nocookie.com/embed/x%2F..%2Fy%3Fz%3D1%26a?autoplay=1&rel=0");
  assert.equal(trailerLink(bad), "https://www.youtube.com/watch?v=x%2F..%2Fy%3Fz%3D1%26a");
});

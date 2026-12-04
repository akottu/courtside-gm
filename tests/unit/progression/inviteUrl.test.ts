/**
 * Action: a player's invite link (inviteUrl, src/domain/progression/referrals.ts),
 * shown on their profile (src/components/profile/InviteFriends): the site with
 * ?ref=<username>, or their profile id when they have no username. Whoever
 * follows it is credited to that code (src/data/referral reads ?ref, and
 * /api/account/referral records it).
 *
 * Sad path: n/a, every code makes a link (whether it names anyone is decided
 * when it's claimed, tests/api/account/referral.test.ts).
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { inviteUrl } from "@/domain/progression/referrals";

const ORIGIN = "https://courtsidegm.com";
/** What a browser following the link reads back as the code. */
const codeIn = (url: string) => new URL(url).searchParams.get("ref");

// ── Happy path ────────────────────────────────────────────────────────────────

test("a username makes the site's home page with ?ref=<username>", () => {
  assert.equal(inviteUrl(ORIGIN, "jordan23"), "https://courtsidegm.com/?ref=jordan23");
});

test("a profile id works as the code too, and reads back unchanged", () => {
  const id = randomUUID();
  assert.equal(codeIn(inviteUrl(ORIGIN, id)), id);
});

test("the link is on whatever origin it's given (a preview or local site)", () => {
  assert.equal(inviteUrl("http://localhost:3000", "bob"), "http://localhost:3000/?ref=bob");
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("characters that would break the link are escaped, and the code reads back exactly", () => {
  for (const code of ["a&ref=evil", "x#frag", "two words", "50%", "a/b?c", "jokić", "+plus"]) {
    const url = inviteUrl(ORIGIN, code);
    assert.equal(codeIn(url), code, url);
    assert.equal(new URL(url).hash, "", url);
    assert.equal(new URL(url).pathname, "/", url);
  }
});

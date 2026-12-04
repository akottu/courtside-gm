/**
 * Action: a player types into a player search (<PlayerSearch>, useProfileSearch)
 * and searchProfiles (src/data/profiles.ts) asks PostgREST for profiles whose
 * display name or username contains the text, using profileSearchFilter.
 *
 * These pin the filter text the app sends. What PostgREST and Postgres make of
 * it: tests/api/data/searchProfiles.test.ts (real PostgREST, local stack) and
 * tests/db/profiles/searchProfiles.test.ts (the LIKE patterns in Postgres).
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import type { SupabaseClient } from "@supabase/supabase-js";
import { profileSearchFilter, searchProfiles } from "@/data/profiles";

/** The filter for one PostgREST-quoted value on both columns. */
const onBothColumns = (quoted: string) => `display_name.ilike."${quoted}",username.ilike."${quoted}"`;

// ── Happy path ────────────────────────────────────────────────────────────────

test("a plain name becomes a quoted contains-filter on display name and username, trimmed", () => {
  assert.equal(profileSearchFilter("  jordan "), onBothColumns("%jordan%"));
});

test("commas, dots and parentheses stay inside the quoted value", () => {
  assert.equal(profileSearchFilter("a,id.eq.x)"), onBothColumns("%a,id.eq.x)%"));
});

test("non-Latin text and emoji pass through unchanged", () => {
  assert.equal(profileSearchFilter("李小龙 🏀"), onBothColumns("%李小龙 🏀%"));
});

// ── Sad path: text that looks like syntax ─────────────────────────────────────

test("LIKE wildcards in the text get a LIKE backslash, which the quoting escapes again", () => {
  assert.equal(profileSearchFilter("50%_"), onBothColumns(String.raw`%50\\%\\_%`));
});

test("text that is only wildcards is escaped, not a match-everything pattern", () => {
  assert.equal(profileSearchFilter("%%"), onBothColumns(String.raw`%\\%\\%%`));
});

test("an asterisk (PostgREST's wildcard, escaped or not) is sent as one-character `_`, never `*`", () => {
  assert.equal(profileSearchFilter("**"), onBothColumns("%__%"));
});

test("a double quote can't end the quoted value", () => {
  assert.equal(profileSearchFilter('a"b'), onBothColumns(String.raw`%a\"b%`));
});

test("a backslash is escaped for LIKE and again for the quoting, so it can't escape the closing quote", () => {
  assert.equal(profileSearchFilter("a\\"), onBothColumns(String.raw`%a\\\\%`));
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("a search shorter than two characters after trimming returns no one and sends no query", async () => {
  let queries = 0;
  const client = {
    from: () => {
      queries++;
      throw new Error("searchProfiles queried the database");
    },
  } as unknown as SupabaseClient;
  for (const text of ["", "   ", " j ", "%"]) {
    assert.deepEqual(await searchProfiles(client, text, { excludeId: null, limit: 10 }), [], JSON.stringify(text));
  }
  assert.equal(queries, 0);
});

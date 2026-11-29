import { test } from "node:test";
import assert from "node:assert/strict";
import { profileSearchFilter } from "@/data/profiles";

test("a plain name becomes a quoted contains-filter on both columns", () => {
  assert.equal(profileSearchFilter("  jordan "), 'display_name.ilike."%jordan%",username.ilike."%jordan%"');
});

test("commas, dots and parentheses stay inside the quoted value", () => {
  const f = profileSearchFilter("a,id.eq.x)");
  assert.equal(f, 'display_name.ilike."%a,id.eq.x)%",username.ilike."%a,id.eq.x)%"');
});

test("LIKE wildcards in the text match literally", () => {
  // % and _ get a LIKE backslash, which PostgREST's quoting then escapes again.
  assert.equal(profileSearchFilter("50%_"), 'display_name.ilike."%50\\\\%\\\\_%",username.ilike."%50\\\\%\\\\_%"');
});

test("quotes and backslashes can't end the quoted value", () => {
  assert.equal(profileSearchFilter('a"b'), 'display_name.ilike."%a\\"b%",username.ilike."%a\\"b%"');
});

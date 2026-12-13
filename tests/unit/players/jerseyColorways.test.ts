// A team's jersey in another colorway (jerseyColors with a colorway, src/domain/players/jerseyColors.ts; the
// colorways in jerseyColorways.ts): every locker team has its usual jersey and two more.
import { test } from "node:test";
import assert from "node:assert/strict";
import { jerseyColors } from "@/domain/players/jerseyColors";
import { TEAM_COLORWAYS, USUAL_COLORWAY } from "@/domain/players/jerseyColorways";
import { JERSEYS } from "@/domain/players/jerseyIndex.generated";

// ── Happy ────────────────────────────────────────────────────────────

test("a colorway dresses the team's jersey in it: the Lakers' purple, then white", () => {
  assert.deepEqual(
    TEAM_COLORWAYS.Lakers.map((c) => c.id),
    ["purple", "white"],
  );
  assert.equal(jerseyColors(["Lakers"]).body, "#FDB927", "gold is the usual jersey");
  assert.equal(jerseyColors(["Lakers"], undefined, "purple").body, "#552583");
  assert.equal(jerseyColors(["Lakers"], undefined, "white").body, "#FFFFFF");
});

test("a colorway keeps the team's signature detail, recoloured where it has to be", () => {
  const usual = jerseyColors(["76ers"]);
  const red = jerseyColors(["76ers"], undefined, "red");
  assert.equal(red.detail?.kind, usual.detail?.kind);
  assert.equal(red.body, "#ED174C");
});

test("every locker team has its usual jersey's name and two more colorways, with ids safe to store", () => {
  const teams = new Set(JERSEYS.map((j) => j.team));
  assert.deepEqual([...Object.keys(TEAM_COLORWAYS)].sort(), Array.from(teams).sort());
  for (const team of Array.from(teams)) {
    assert.ok(USUAL_COLORWAY[team], team);
    const ids = TEAM_COLORWAYS[team].map((c) => c.id);
    assert.equal(new Set(ids).size, 2, team);
    for (const id of ids) assert.match(id, /^[a-z]+(-[a-z]+)*$/, `${team}: ${id}`);
    assert.ok(!ids.includes(USUAL_COLORWAY[team].toLowerCase()), `${team}: an extra colorway isn't the usual one`);
  }
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a colorway another team has but this one doesn't is the usual jersey", () => {
  assert.deepEqual(jerseyColors(["Celtics"], undefined, "gold"), jerseyColors(["Celtics"]));
});

// ── Invalid ──────────────────────────────────────────────────────────

test("an unknown colorway, or a name off the prototype, is the usual jersey", () => {
  for (const id of ["nope", "", "constructor"])
    assert.deepEqual(jerseyColors(["Bulls"], undefined, id), jerseyColors(["Bulls"]), id);
});

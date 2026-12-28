// A court's look at a tier (courtLook, courtOf: src/domain/progression/courtStyles.ts): every court but a kit's has
// five floors (Home, Alternate, Blacktop, Cup, City); a team's arena floors carry its honors, its Blacktop doesn't.
import { test } from "node:test";
import assert from "node:assert/strict";
import { COURTS, courtLook, courtOf } from "@/domain/progression/courtStyles";

// ── Happy ────────────────────────────────────────────────────────────

test("a team's five floors: its home floor, an alternate, a park blacktop named for a part of the city, the Cup's and the City Edition's", () => {
  const looks = ([1, 2, 3, 4, 5] as const).map((t) => courtLook("BOS", t)!);
  assert.deepEqual(
    looks.map((l) => [l.floor, Boolean(l.outdoor)]),
    [
      ["parquet", false],
      ["parquet", false],
      ["asphalt", true],
      ["painted", false],
      ["ebony", false],
    ],
  );
  assert.equal(looks[0].apron.text, "BOSTON");
  assert.equal(looks[2].apron.text, "SOUTH END");
});

test("a team's arena floors carry its titles, Cups, other Finals and retired numbers; its Blacktop carries none", () => {
  const honors = { titles: 18, cups: 1, finalsLost: 5, retired: 23 };
  for (const t of [1, 2, 4, 5] as const) assert.deepEqual(courtLook("BOS", t)!.honors, honors, `tier ${t}`);
  assert.equal(courtLook("BOS", 3)!.honors, undefined);
  assert.deepEqual(courtLook("LAL", 1)!.honors, { titles: 17, cups: 1, finalsLost: 15, retired: 14 });
});

test("a solid and a Premium court climb the same five floors, named for their color, with no honors", () => {
  for (const id of ["SKY", "dynasty"]) {
    const court = courtOf(id)!;
    assert.deepEqual(
      court.tiers.map((l) => l.name),
      ["Home", "Alternate", "Blacktop", "Cup", "City"],
      id,
    );
    assert.ok(
      court.tiers.every((l) => !l.honors && l.apron.text === court.label.toUpperCase()),
      id,
    );
  }
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a practice kit's court has one look, whatever tier is asked, and a blank band", () => {
  const one = courtLook("kit-fog", 1);
  assert.equal(courtLook("kit-fog", 5), one);
  assert.equal(one!.apron.text, "");
});

test("a team with nothing won yet shows no trophies, stars, banners or jerseys", () => {
  const honors = courtLook("CHB", 1)!.honors!;
  assert.deepEqual([honors.titles, honors.cups, honors.finalsLost], [0, 0, 0]);
});

// ── Invalid ──────────────────────────────────────────────────────────

test("a retired court, a retired team, a name off the prototype or no id at all has no look", () => {
  for (const id of ["set-gold", "usa", "court-red", "mix-fade", "VAN", "toString", "constructor", "", undefined]) {
    assert.equal(courtOf(id), undefined, String(id));
    assert.equal(courtLook(id, 2), undefined, String(id));
  }
  assert.equal(Object.keys(COURTS).includes("VAN"), false);
});

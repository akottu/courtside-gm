/**
 * Action: a finished group game saved as each account's own games rows (src/domain/pvp/groupGames.ts):
 * one row per series it played, from its side, mode "group" with the group's mode in match_mode; The Cut's
 * rounds against the CPU one row each. CPU seats and guests get none.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveGroupRound, startGroupRounds, type GroupState } from "@/domain/pvp/groupDraft";
import { playGroupFinish } from "@/domain/pvp/groupRoundRobin";
import { createTagTeamDraft } from "@/domain/pvp/tagTeam";
import { cutRoundRow, groupSeriesRows, isAccountSeat } from "@/domain/pvp/groupGames";
import { getPool } from "@/domain/players/pools";
import { withSeed } from "@/domain/rng";
import { bestLineups, isGroupGameRow, modeIdOf } from "@/domain/progression/bestLineups";
import { playGroup } from "../../helpers/cpu";

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";
const GUEST = "guest-abc";
const GROUP = { id: "33333333-3333-4333-8333-333333333333", mode: "playoff-run" };

/** A finished four-seat draft: two accounts, a CPU seat and a guest. */
function fourSeats(seed: string): GroupState {
  const { s } = playGroup(seed, ["starter", "starter", "starter", "starter"]);
  const ids = [A, B, "cpu-starter-44444444-4444-4444-8444-444444444444", GUEST];
  return { ...s, seats: s.seats.map((seat, i) => ({ ...seat, userId: ids[i], name: `GM ${i}` })) };
}

const finish = (seed: string, mode: string, s: GroupState) => withSeed(seed, () => playGroupFinish(mode, s));

// ── Happy ────────────────────────────────────────────────────────────

test("a Playoff Run: each account gets a row per bracket series it played, from its side, and both rows of a series agree", () => {
  const s = fourSeats("gg-bracket");
  const results = finish("gg-bracket", "playoff-run", s);
  const rows = groupSeriesRows(GROUP, s, results);
  const played = (seat: number) =>
    results.rounds.flat().filter((x) => x.b !== null && (x.a === seat || x.b === seat)).length;
  assert.equal(rows.filter((r) => r.user_id === A).length, played(0));
  assert.equal(rows.filter((r) => r.user_id === B).length, played(1));
  for (const r of rows) {
    assert.equal(r.mode, "group");
    assert.equal(r.match_mode, "playoff-run");
    assert.equal(r.group_match_id, GROUP.id);
  }
  // A series between the two accounts: opposite results, same score, each named as the other's opponent.
  const both = rows.filter((r) => rows.some((o) => o !== r && o.group_series === r.group_series));
  for (const r of both) {
    const o = both.find((x) => x !== r && x.group_series === r.group_series)!;
    assert.equal(r.user_won, !o.user_won);
    assert.equal(r.series_result, o.series_result);
    assert.deepEqual(
      r.user_roster.map((p) => p.player_id),
      o.cpu_roster.map((p) => p.player_id),
    );
  }
  // A champion account won its last series.
  const champ = s.seats[results.champion].userId;
  if (isAccountSeat(champ)) {
    const finalKey = `r${results.rounds.length - 1}m0`;
    assert.equal(rows.find((r) => r.user_id === champ && r.group_series === finalKey)?.user_won, true);
  }
});

test("a Sealed List round robin: every account plays every other seat once, plus any playoff series", () => {
  const s = fourSeats("gg-rr");
  const results = finish("gg-rr", "sealed-list", s);
  const rows = groupSeriesRows({ ...GROUP, mode: "sealed-list" }, s, results);
  const rr = rows.filter((r) => r.user_id === A && r.group_series!.startsWith("rr"));
  assert.equal(rr.length, 3);
  assert.deepEqual(new Set(rr.map((r) => r.opponent_name)), new Set(["GM 1", "GM 2", "GM 3"]));
  assert.ok(rows.every((r) => r.match_mode === "sealed-list"));
});

test("Tag Team: every account on each team gets the team-vs-team series, named after the other team", () => {
  const s = withSeed("gg-tag", () => {
    let st = startGroupRounds(
      createTagTeamDraft(
        "modern-day",
        getPool("modern-day"),
        [A, B, "55555555-5555-4555-8555-555555555555", "cpu-pro-66666666-6666-4666-8666-666666666666"].map(
          (userId, i) => ({ userId, name: `GM ${i}`, team: i < 2 ? 0 : 1 }),
        ),
      ),
    );
    for (let i = 0; i < 60 && !st.done; i++)
      st = resolveGroupRound(st, {
        0: { passed: false, amount: Math.min(st.seats[0].budget, 2) },
        1: { passed: false, amount: Math.min(st.seats[1].budget, 1) },
        2: { passed: false, amount: Math.min(st.seats[2].budget, 1) },
        3: { passed: true, amount: 0 },
      });
    return st;
  });
  const results = finish("gg-tag", "tag-team", s);
  const rows = groupSeriesRows({ ...GROUP, mode: "tag-team" }, s, results);
  assert.deepEqual(rows.map((r) => r.user_id).sort(), [A, B, "55555555-5555-4555-8555-555555555555"].sort());
  assert.equal(rows.find((r) => r.user_id === A)!.opponent_name, "GM 2 & GM 3");
  assert.equal(rows.find((r) => r.user_id === A)!.user_won, rows.find((r) => r.user_id === B)!.user_won);
});

test("a group game's rows are their mode's best team, and The Cut's rows are group-gauntlet", () => {
  const s = fourSeats("gg-best");
  const results = finish("gg-best", "playoff-run", s);
  const rows = groupSeriesRows(GROUP, s, results).map((r, i) => ({
    ...r,
    id: `g${i}`,
    played_at: "2026-12-08T18:00:00Z",
  }));
  const mine = rows.filter((r) => r.user_id === A);
  const keys = bestLineups(mine).map((l) => l.key);
  assert.deepEqual(keys, ["playoff-run"]);
  assert.equal(modeIdOf({ mode: "group", match_mode: "group-gauntlet" }), "group-gauntlet");
  assert.ok(isGroupGameRow(rows[0]));
  assert.equal(isGroupGameRow({ mode: "playoff-run" }), false, "a solo Playoff Run is not a group game's row");
});

test("a round of The Cut against the CPU is one row, keyed by its round", () => {
  const s = fourSeats("gg-cut");
  const results = finish("gg-cut", "playoff-run", s);
  const series = results.rounds[0].find((x) => x.series)!.series!;
  const draft = {
    category: s.category,
    userRoster: s.seats[0].roster,
    cpuRoster: s.seats[1].roster,
    history: [],
  } as unknown as Parameters<typeof cutRoundRow>[3];
  const row = cutRoundRow({ id: GROUP.id, mode: "gauntlet" }, A, 3, draft, series)!;
  assert.equal(row.match_mode, "group-gauntlet");
  assert.equal(row.group_series, "cut3");
  assert.equal(row.user_won, series.winner === "user");
});

// ── Sad ──────────────────────────────────────────────────────────────

test("CPU seats and guests get no rows; an elimination round (no series) is no row", () => {
  const s = fourSeats("gg-none");
  const results = finish("gg-none", "playoff-run", s);
  const rows = groupSeriesRows(GROUP, s, results);
  assert.ok(rows.every((r) => r.user_id === A || r.user_id === B));
  assert.equal(isAccountSeat(GUEST), false);
  assert.equal(isAccountSeat("cpu-legend-77777777-7777-4777-8777-777777777777"), false);
  const draft = { category: s.category, userRoster: [], cpuRoster: [], history: [] } as unknown as Parameters<
    typeof cutRoundRow
  >[3];
  assert.equal(cutRoundRow({ id: GROUP.id, mode: "gauntlet" }, A, 1, draft, null), null);
  assert.equal(cutRoundRow({ id: GROUP.id, mode: "gauntlet" }, GUEST, 1, draft, results.rounds[0][0].series), null);
});

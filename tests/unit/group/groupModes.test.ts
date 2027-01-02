// The group modes (src/domain/pvp/groupModes.ts GROUP_MODE_DEFS): what the server, the group screen, the home
// page and New game read about each mode. Each def is checked against how the code said it before the defs (the
// branches copied below, 2027-01-02), so moving the modes behind one table changed no word and no rule; then the
// lookups.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  GROUP_MODE_DEFS,
  groupModeDef,
  groupModeForUnlock,
  groupModeOf,
  type GroupMode,
} from "@/domain/pvp/groupModes";
import { GROUP_MAX, GROUP_MIN, ONLINE_GROUP_SIZE, ROOM_MIN } from "@/domain/pvp/groupDraft";
import { GROUP_RATING_KEYS } from "@/domain/pvp/groupRatings";
import { TAG_ONLINE_SIZE, TAG_TEAM_BUDGET } from "@/domain/pvp/tagTeam";
import type { MatchFormat } from "@/domain/pvp/pvp";

const MODES = Object.keys(GROUP_MODE_DEFS) as GroupMode[];
const FORMATS: MatchFormat[] = ["sealed", "rounds", "live"];

// ── How it was said before the defs ──────────────────────────────────

const before = {
  name: (mode: string) =>
    mode === "gauntlet"
      ? "The Cut"
      : mode === "sealed-list"
        ? "Sealed List"
        : mode === "read-the-room"
          ? "Read the Room"
          : mode === "tag-team"
            ? "Tag Team"
            : "Playoff Run",
  yourGame: (mode: string) =>
    mode === "gauntlet"
      ? "game of The Cut"
      : mode === "sealed-list"
        ? "Sealed List"
        : mode === "read-the-room"
          ? "Read the Room"
          : mode === "tag-team"
            ? "Tag Team"
            : "Playoff Run",
  invitedTo: (mode: string) => (mode === "gauntlet" ? "The Cut" : `a ${before.name(mode)}`),
  lobbyTag: (mode: string) =>
    mode === "gauntlet"
      ? "✂️ The Cut · "
      : mode === "sealed-list"
        ? "📝 Sealed List · "
        : mode === "read-the-room"
          ? "🎯 Read the Room · "
          : mode === "tag-team"
            ? "🤝 Tag Team · "
            : "🏆 Playoff Run · ",
  yourMove: (mode: string) =>
    mode === "gauntlet"
      ? "The Cut · your round is up"
      : mode === "sealed-list"
        ? "Sealed List · group draft"
        : mode === "read-the-room"
          ? "Read the Room · group draft"
          : mode === "tag-team"
            ? "Tag Team · your team's bid"
            : "Playoff Run · group draft",
  lookId: (mode: string) =>
    mode === "gauntlet"
      ? "cut"
      : mode === "sealed-list" || mode === "read-the-room" || mode === "tag-team"
        ? mode
        : "playoff-run",
  format: (mode: string, asked: MatchFormat): MatchFormat => {
    if (mode === "sealed-list") return "sealed";
    if (mode === "read-the-room" || mode === "tag-team") return asked === "live" ? "live" : "rounds";
    return asked;
  },
  lobbyPitch: (mode: string, size: number) =>
    mode === "tag-team"
      ? `Two teams, one shared 5-man roster each. Every team gets $${TAG_TEAM_BUDGET}, split evenly between its GMs. Players come up one at a time: each GM bids from their own share, and your team’s bid is your bids added together. The higher team total wins, and each GM pays only what they put in. You see your teammates’ bids as they go in; talk it over in your team’s chat, then the teams play a best-of-7.`
      : `One shared pool of ${size * 5}. `,
  biddingNote: (mode: string) =>
    mode === "read-the-room"
      ? "Everyone bids blind, and the middle bid wins, not the highest (the lower middle one on an even count); a tie there goes to whoever has more money left. Every bid is shown before the next player. "
      : "",
  finishNote: (mode: string) =>
    mode === "tag-team"
      ? ""
      : mode === "sealed-list"
        ? "Then every team plays every other in a best-of-7: most series won takes it, point differential breaks ties. Ratings move between the people here by where they finish."
        : "Then the teams play a seeded playoff bracket, and ratings move between the people here by how far they get.",
  tieRule: (mode: string) =>
    mode === "read-the-room"
      ? "A tie at the median goes to whoever has more money left, then the tie priority list."
      : "A tie goes to whoever is highest on the tie priority list, who then drops to the bottom of it.",
  unlockId: (mode: string) => (mode === "gauntlet" ? "group-gauntlet" : mode),
  onlineSize: (mode: string) =>
    mode === "gauntlet" || mode === "tag-team" || mode === "sealed-list" || mode === "read-the-room"
      ? mode === "tag-team"
        ? TAG_ONLINE_SIZE
        : ONLINE_GROUP_SIZE
      : null,
  minGMs: (mode: string) => (mode === "read-the-room" ? ROOM_MIN : GROUP_MIN),
  sharesPool: (mode: string) => !(mode === "gauntlet" || mode === "tag-team"),
  placesAsGiven: (mode: string) => mode === "sealed-list" || mode === "tag-team",
  ratingKey: (mode: string) =>
    mode === "tag-team"
      ? GROUP_RATING_KEYS.tag
      : mode === "read-the-room"
        ? GROUP_RATING_KEYS.room
        : mode === "sealed-list"
          ? GROUP_RATING_KEYS.sealed
          : mode === "gauntlet"
            ? GROUP_RATING_KEYS.gauntlet
            : GROUP_RATING_KEYS.playoff,
  vsCpus: (unlockId: string) => {
    if (unlockId === "group-gauntlet") return { op: "cut_vs_cpus", category: null };
    if (unlockId === "tag-team") return { op: "tag_vs_cpus", category: null };
    if (unlockId === "sealed-list" || unlockId === "read-the-room")
      return { op: "sealed_vs_cpus", category: null, mode: unlockId };
    return null;
  },
};

// ── Happy ───────────────────────────────────────────────────────────

test("every group mode's names and lobby words are word for word what they were", () => {
  for (const mode of MODES) {
    const def = GROUP_MODE_DEFS[mode];
    assert.equal(def.id, mode);
    assert.equal(def.name, before.name(mode), mode);
    assert.equal(def.yourGame, before.yourGame(mode), mode);
    assert.equal(def.invitedTo, before.invitedTo(mode), mode);
    assert.equal(def.lobbyTag, before.lobbyTag(mode), mode);
    assert.equal(def.yourMove, before.yourMove(mode), mode);
    assert.equal(def.lookId, before.lookId(mode), mode);
    for (const size of [2, 5, 8]) assert.equal(def.lobbyPitch(size), before.lobbyPitch(mode, size), mode);
    assert.equal(def.biddingNote, before.biddingNote(mode), mode);
    assert.equal(def.finishNote, before.finishNote(mode), mode);
    assert.equal(def.tieRule, before.tieRule(mode), mode);
  }
});

test("every group mode's rules are what they were: format, seats, pool, places, rating, unlock", () => {
  for (const mode of MODES) {
    const def = GROUP_MODE_DEFS[mode];
    for (const asked of FORMATS) assert.equal(def.format(asked), before.format(mode, asked), `${mode} ${asked}`);
    assert.equal(def.unlockId, before.unlockId(mode), mode);
    assert.equal(def.onlineSize, before.onlineSize(mode), mode);
    assert.equal(def.minGMs, before.minGMs(mode), mode);
    assert.equal(def.sharesPool, before.sharesPool(mode), mode);
    assert.equal(def.placesAsGiven, before.placesAsGiven(mode), mode);
    assert.equal(def.ratingKey, before.ratingKey(mode), mode);
    assert.equal(def.kind === "elimination", mode === "gauntlet", mode);
    assert.equal(def.randomPools, mode === "gauntlet", mode);
    assert.equal(def.teams, mode === "tag-team", mode);
    assert.equal(def.medianBid, mode === "read-the-room", mode);
  }
});

test("starting a mode against CPU GMs asks the server as it did", () => {
  for (const unlockId of ["group-gauntlet", "tag-team", "sealed-list", "read-the-room", "playoff-run"]) {
    const def = groupModeForUnlock(unlockId);
    const start = def?.vsCpus;
    const body = start
      ? start.withMode
        ? { op: start.op, category: null, mode: def.id }
        : { op: start.op, category: null }
      : null;
    assert.deepEqual(body, before.vsCpus(unlockId), unlockId);
  }
});

test("The Cut's size message names its range", () => {
  assert.equal(GROUP_MODE_DEFS.gauntlet.sizeMessage, `The Cut takes ${GROUP_MIN} to ${GROUP_MAX} GMs.`);
  for (const mode of MODES.filter((m) => m !== "gauntlet")) assert.equal(groupModeDef(mode).sizeMessage, undefined);
});

// ── Sad ─────────────────────────────────────────────────────────────

test("a group from before modes, or with no mode, is a Playoff Run", () => {
  assert.equal(groupModeOf(null), "playoff-run");
  assert.equal(groupModeOf(undefined), "playoff-run");
  assert.equal(groupModeDef(null).name, "Playoff Run");
});

test("a New game id that isn't a group mode starts nothing", () => {
  assert.equal(groupModeForUnlock("standard"), null);
  assert.equal(groupModeForUnlock("gauntlet"), null, "The Cut's New game id is group-gauntlet");
});

// ── Invalid ─────────────────────────────────────────────────────────

test("an unknown mode, or a name on every object's prototype, reads as a Playoff Run", () => {
  for (const junk of ["mystery", "constructor", "__proto__", "toString", ""]) {
    assert.equal(groupModeOf(junk), "playoff-run", junk);
  }
});

/**
 * A group game's invites (src/domain/pvp/groupInvites.ts): invitesOf reads the
 * stored list, addInvites asks people (skipping the inviter, the seated and
 * anyone already waiting; asking a decliner again), acceptInvite takes a
 * seated invitee off, declineInvite marks one declined.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  acceptInvite,
  addInvites,
  declineInvite,
  invitesOf,
  MAX_INVITES,
  waitingInvites,
  type GroupInvite,
} from "@/domain/pvp/groupInvites";

const p = (id: string) => ({ id, name: `GM ${id}` });

// ── Happy path ────────────────────────────────────────────────────────────────

test("inviting adds each new person once and says who was newly asked", () => {
  const r = addInvites([], [p("a"), p("b"), p("a")], { by: "host", seated: [] });
  assert.deepEqual(r.invited, [p("a"), p("b")]);
  assert.deepEqual(r.added, [p("a"), p("b")]);
});

test("taking a seat takes you off the list; declining marks you declined", () => {
  const list: GroupInvite[] = [p("a"), p("b")];
  assert.deepEqual(acceptInvite(list, "a"), [p("b")]);
  const d = declineInvite(list, "b");
  assert.equal(d.declined, true);
  assert.deepEqual(d.invited, [p("a"), { ...p("b"), declined: true }]);
  assert.deepEqual(waitingInvites(d.invited), [p("a")]);
});

test("someone who declined can be asked again", () => {
  const r = addInvites([{ ...p("a"), declined: true }], [p("a")], { by: "host", seated: [] });
  assert.deepEqual(r.invited, [p("a")]);
  assert.deepEqual(r.added, [p("a")]);
});

// ── Sad path ──────────────────────────────────────────────────────────────────

test("the inviter, seated GMs and anyone already waiting aren't asked", () => {
  const r = addInvites([p("w")], [p("host"), p("s"), p("w"), p("n")], { by: "host", seated: ["s"] });
  assert.deepEqual(r.invited, [p("w"), p("n")]);
  assert.deepEqual(r.added, [p("n")]);
});

test("no more than a full table waits at once", () => {
  const many = Array.from({ length: MAX_INVITES + 3 }, (_, i) => p(`g${i}`));
  const r = addInvites([], many, { by: "host", seated: [] });
  assert.equal(waitingInvites(r.invited).length, MAX_INVITES);
  assert.equal(r.added.length, MAX_INVITES);
});

test("declining without a waiting invite does nothing", () => {
  const list: GroupInvite[] = [{ ...p("a"), declined: true }];
  for (const who of ["a", "z"]) {
    const d = declineInvite(list, who);
    assert.equal(d.declined, false);
    assert.deepEqual(d.invited, list);
  }
  assert.deepEqual(acceptInvite(list, "z"), list);
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("the stored list is read safely: a missing or broken column is no invites", () => {
  for (const raw of [null, undefined, "x", 3, {}]) assert.deepEqual(invitesOf(raw), []);
  assert.deepEqual(
    invitesOf([
      { id: "a", name: "A", declined: true },
      { id: "" },
      null,
      7,
      { id: "b" },
      { id: "c", name: 5, declined: "yes" },
    ]),
    [
      { id: "a", name: "A", declined: true },
      { id: "b", name: "A GM" },
      { id: "c", name: "A GM" },
    ],
  );
});

test("people with no id are skipped", () => {
  assert.deepEqual(addInvites([], [{ id: "", name: "Nobody" }], { by: "host", seated: [] }).added, []);
});

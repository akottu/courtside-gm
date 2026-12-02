// A group CPU seat's level, read from its user id "cpu-<level>-<uuid>"
// (cpuSeatTier, src/domain/cpu/cpu.ts; used by the group server and page).
import assert from "node:assert/strict";
import { test } from "node:test";
import { CPU_TIER_IDS, cpuSeatTier } from "@/domain/cpu/cpu";

test("a CPU seat id names its level", () => {
  for (const id of CPU_TIER_IDS) assert.equal(cpuSeatTier(`cpu-${id}-1b2c3d4e`), id);
});

test("seats made before the seven levels (easy, medium, hard) play as Pro, Starter and All-NBA", () => {
  assert.equal(cpuSeatTier("cpu-easy-1b2c"), "pro");
  assert.equal(cpuSeatTier("cpu-medium-1b2c"), "starter");
  assert.equal(cpuSeatTier("cpu-hard-1b2c"), "superstar");
});

test("an id with an unknown level, a person's id or an empty id plays as Starter", () => {
  for (const id of ["cpu-banana-abc", "cpu-legendary-abc", "cpu-legend", "user-123", "8f14e45f-ceea-467a", ""]) {
    assert.equal(cpuSeatTier(id), "starter", JSON.stringify(id));
  }
});

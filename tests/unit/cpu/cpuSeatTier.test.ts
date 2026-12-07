// A group CPU seat's level, read from its user id "cpu-<level>-<uuid>"
// (cpuSeatTier, src/domain/cpu/cpu.ts; used by the group server and page),
// and whether a seat is a CPU's at all (isCpuSeatId).
import assert from "node:assert/strict";
import { test } from "node:test";
import { CPU_TIER_IDS, cpuSeatTier, isCpuSeatId } from "@/domain/cpu/cpu";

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

test("a seat is a CPU's when its id starts cpu-, whatever level it names", () => {
  for (const id of CPU_TIER_IDS) assert.equal(isCpuSeatId(`cpu-${id}-1b2c3d4e`), true);
  assert.equal(isCpuSeatId("cpu-easy-1b2c"), true, "seats from before the seven levels");
});

test("a person's id, a guest's id or an empty id isn't a CPU's", () => {
  for (const id of ["8f14e45f-ceea-467a-9575-1f1a8c1c7e00", "guest-abc", "", "xcpu-legend-1"])
    assert.equal(isCpuSeatId(id), false, JSON.stringify(id));
});

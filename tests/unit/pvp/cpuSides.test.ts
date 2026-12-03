// Which seats the CPU is playing for (cpuSides, src/domain/pvp/pvp.ts; the match
// server moves for each of them). Invalid input: n/a, it takes only the stored match row.
import assert from "node:assert/strict";
import { test } from "node:test";
import { cpuSides } from "@/domain/pvp/pvp";

test("the CPU playing the host's seat, the guest's, or both", () => {
  assert.deepEqual(cpuSides({ host_cpu: true, guest_cpu: false }), ["user"]);
  assert.deepEqual(cpuSides({ host_cpu: false, guest_cpu: true }), ["cpu"]);
  assert.deepEqual(cpuSides({ host_cpu: true, guest_cpu: true }), ["user", "cpu"]);
});

test("both owners still playing: the CPU plays no seat", () => {
  assert.deepEqual(cpuSides({ host_cpu: false, guest_cpu: false }), []);
});

/**
 * Writes what the self-play learners found into the game:
 *
 * - src/domain/cpu/cpuStrategies.ts: each level's learned strategy in each
 *   head-to-head mode (scripts/cpu/strategies/<mode>.json, from
 *   learn-strategies.ts) and its list style in each sealed group mode
 *   (scripts/cpu/strategies/sealed-<mode>.json, from sealed-learn.ts).
 * - db/changes/<CHANGE>.sql: each level's rating in each mode, from the
 *   ratings the levels earned playing each other with what they learned
 *   (scripts/cpu/tuning/report.json, from cpu-elo.ts and the group and solo
 *   fits). Every level's rating is set; its wins and losses are kept.
 *
 *   CHANGE=2026-12-06-3-cpu-calibration npx tsx scripts/cpu/cpu-tuning-apply.ts
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { CPU_TIER_IDS } from "@/domain/cpu/cpu";

const DIR = "scripts/cpu/strategies";
const REPORT = "scripts/cpu/tuning/report.json";
const CHANGE = process.env.CHANGE ?? "2026-12-06-3-cpu-calibration";

const key = (t: string) => (/^[a-z]+$/.test(t) ? t : `"${t}"`);
const files = existsSync(DIR) ? readdirSync(DIR).filter((f) => f.endsWith(".json")).sort() : [];
const drafts: string[] = [];
const sealed: string[] = [];
const group: string[] = [];
for (const f of files) {
  const data = JSON.parse(readFileSync(`${DIR}/${f}`, "utf8"));
  if (f.startsWith("group-")) {
    const rows = CPU_TIER_IDS.map((t) => `    ${key(t)}: ${JSON.stringify(data.strategies[t])},`);
    // Tag Team's teams bid with the same round-by-round brain: they play what Playoff Run's levels learned.
    for (const mode of data.mode === "playoff-run" ? ["playoff-run", "tag-team"] : [data.mode])
      group.push(`  "${mode}": {\n${rows.join("\n")}\n  },`);
  } else if (f.startsWith("sealed-")) {
    const rows = CPU_TIER_IDS.map((t) => `    ${key(t)}: ${JSON.stringify(data.styles[t])},`);
    sealed.push(`  "${data.mode}": {\n${rows.join("\n")}\n  },`);
  } else {
    const rows = CPU_TIER_IDS.map((t) => `    ${key(t)}: ${JSON.stringify(data.strategies[t])},`);
    drafts.push(`  "${data.mode}": {\n${rows.join("\n")}\n  },`);
  }
}

writeFileSync(
  "src/domain/cpu/cpuStrategies.ts",
  `/**
 * What each CPU level has learned works in each mode. Written by
 * scripts/cpu/cpu-tuning-apply.ts from the self-play learners
 * (scripts/cpu/learn-strategies.ts for the drafts, scripts/cpu/sealed-learn.ts
 * for the sealed group lists); a mode with none plays Standard's.
 */
import type { CpuTier, SealedStyle } from "./cpu";
import type { Strategy } from "./cpuBrain";
import type { GroupStrategy } from "./groupBrain";

/** Each level's bidding strategy in each head-to-head mode (src/domain/cpu/cpuBrain Strategy). */
export const CPU_STRATEGY: Record<string, Partial<Record<CpuTier, Strategy>>> = {
${drafts.join("\n")}
};

/** Each level's list style in each sealed group mode (src/domain/cpu/cpu sealedStyleFor). */
export const SEALED_STRATEGY: Record<
  string,
  Partial<Record<CpuTier, Required<Pick<SealedStyle, "star" | "role" | "scale" | "passBelow">>>>
> = {
${sealed.join("\n")}
};

/** Each level's strategy in each round-by-round group mode (src/domain/cpu/groupBrain GroupStrategy). */
export const GROUP_STRATEGY: Record<string, Partial<Record<CpuTier, GroupStrategy>>> = {
${group.join("\n")}
};
`,
);
console.log(`wrote src/domain/cpu/cpuStrategies.ts (${drafts.length} draft modes, ${sealed.length} sealed modes, ${group.length} group modes)`);

if (!existsSync(REPORT)) {
  console.log("no report.json yet: run the rating fits first");
  process.exit(0);
}
const report = JSON.parse(readFileSync(REPORT, "utf8")) as Record<string, { rating: Record<string, number>; note?: string }>;
const modes = Object.keys(report).sort();
const rows = modes.flatMap((mode) => CPU_TIER_IDS.map((t) => `  ('${mode}', '${t}', ${Math.round(report[mode].rating[t])})`));
writeFileSync(
  `db/changes/${CHANGE}.sql`,
  `-- Every CPU level's rating in every mode, from the levels playing each other
-- with the strategies each learned by self-play (scripts/cpu/cpu-tuning-apply.ts:
-- ${modes.length} modes). Each level's rating is set to what it earned there
-- (Legend at 2100); wins and losses are kept. Modes with no rows yet get them.
--
-- Run AFTER the deploy (the CPUs play the new strategies from the deploy on;
-- until this runs they keep their old ratings). Safe to run again.

begin;

insert into public.cpu_ratings (mode, tier, rating)
values
${rows.join(",\n")}
on conflict (mode, tier) do update set rating = excluded.rating, updated_at = now();

commit;
`,
);
console.log(`wrote db/changes/${CHANGE}.sql (${rows.length} rows)`);

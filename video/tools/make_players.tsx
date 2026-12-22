// Make a game's players.js for the templates: each player's jersey (the site's own art), tier colors and
// honours, from a list in JSON. Run from the repo root:
//   npx tsx video/tools/make_players.tsx video/games/<game>/players.json video/games/<game>/players.js
// Each entry: { name, team, year, rating, pos: ["SF","PG"], chips?: [...], by?: "By 1996: ..." }.
// chips and by default to the site's card honours for that season (cardAccolades); "dropChips" at the top
// level removes chips by name from every card (the trailer drops "All-Star" to keep cards on one line),
// "maxChips" keeps only the first few, and "careerLine": false drops the dim "By 1996: ..." line.
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync, writeFileSync } from "node:fs";
import PlayerSilhouette from "@/components/ui/PlayerSilhouette";
import { allPoolIds, poolVersions } from "@/domain/players/pools";
import type { Player } from "@/domain/types";
import { cardAccolades } from "@/domain/players/cardAccolades";
import { getTier, tierGradient } from "@/domain/players/tiers";
import { jerseyNumber } from "@/domain/types";

(globalThis as unknown as { React: typeof React }).React = React;

interface Entry {
  name: string;
  team: string;
  year: number;
  rating: number;
  pos: string[];
  chips?: string[];
  by?: string | null;
}
const [inPath, outPath] = process.argv.slice(2);
const input = JSON.parse(readFileSync(inPath, "utf8")) as {
  dropChips?: string[];
  maxChips?: number;
  careerLine?: boolean;
  players: Entry[];
};
// Every season version in every pool, to find this player in this season (or, failing that, any season).
const everyone: Player[] = allPoolIds().flatMap((id) => poolVersions(id));
const out: Record<string, unknown> = {};
for (const e of input.players) {
  const p = everyone.find((x) => x.name === e.name && x.season === e.year) ?? everyone.find((x) => x.name === e.name);
  if (!p) throw new Error(`no player named ${e.name}`);
  const markup = renderToStaticMarkup(
    <PlayerSilhouette teams={[e.team]} season={e.year} number={jerseyNumber(p)} name={e.name} className="" />,
  );
  const svg = markup.slice(markup.indexOf("<svg"), markup.lastIndexOf("</svg>") + 6);
  const honours = cardAccolades({ ...p, season: e.year });
  const tier = getTier(e.rating);
  const chips = (e.chips ?? honours.chips)
    .filter((c) => !(input.dropChips ?? []).includes(c))
    .slice(0, input.maxChips ?? Infinity);
  out[e.name] = {
    name: e.name,
    team: e.team,
    year: e.year,
    rating: e.rating,
    pos: e.pos,
    num: jerseyNumber(p),
    svg,
    grad: tierGradient(tier),
    color: tier.color,
    tier: tier.name,
    chips,
    by: input.careerLine === false ? null : e.by === undefined ? honours.byThen : e.by,
  };
}
writeFileSync(outPath, `window.PLAYERS = ${JSON.stringify(out)};\n`);
console.log(`${Object.keys(out).length} players -> ${outPath}`);

import Icon from "@/components/ui/Icon";
import PlayerSilhouette from "@/components/ui/PlayerSilhouette";
import { jerseyEra, type Kit } from "@/domain/players/jerseyEras";
import { COINS } from "@/domain/progression/coins";
import type { ProfileStyle } from "@/domain/progression/cosmetics";
import { freeKit, kitItem, kitsForSale, kitTeam, ownsKit } from "@/domain/progression/teamKits";
import { jerseyNumber, type Player } from "@/domain/types";
import TileOverlay from "./TileOverlay";
import { kitSeason } from "@/domain/players/jerseyEras";

/**
 * The worn jersey's team kits: its free one and the two the team sells, each drawn in the jersey's own era. A kit
 * bought once dresses every jersey of that team.
 */
export default function KitShop({
  player,
  style,
  owned,
  coins,
  busy,
  onBuy,
  onWear,
}: {
  /** The worn jersey's player, in that jersey (team first, his season). */
  player: Player;
  style: ProfileStyle;
  owned: readonly string[];
  coins: number;
  busy: boolean;
  onBuy: (item: string, patch: Partial<ProfileStyle>) => void;
  onWear: (patch: Partial<ProfileStyle>) => void;
}) {
  const team = kitTeam(player.teams[0] ?? "");
  const free = freeKit(team);
  const forSale = kitsForSale(team);
  const era = jerseyEra(team, kitSeason(player));
  if (!free || !era || forSale.length === 0) return null;
  const worn = style.uniform ?? free;
  const price = COINS.TEAM_KIT_PRICE;
  return (
    <section aria-label={`${team} kits`} className="mt-3 rounded-xl bg-neutral-950/60 p-3">
      <p className="text-3xs font-bold uppercase tracking-widest text-neutral-500">{team} kits</p>
      <p className="mt-0.5 text-2xs text-neutral-600">
        Every {team} jersey, in its own era&rsquo;s look. Two more kits, <Icon name="toll" /> {price.toLocaleString()}{" "}
        each, once for the whole team.
      </p>
      <div className="mt-2 grid grid-cols-3 gap-2">
        {[free, ...forSale].map((kit: Kit) => {
          const mine = ownsKit(team, kit, owned);
          const canBuy = !mine && coins >= price;
          const patch = { uniform: kit === free ? undefined : kit };
          return (
            <button
              key={kit}
              disabled={busy || (!mine && !canBuy)}
              onClick={() => (mine ? onWear(patch) : canBuy && onBuy(kitItem(team, kit), patch))}
              aria-pressed={worn === kit}
              className={`relative flex flex-col items-center gap-1 rounded-xl border p-1.5 transition ${
                worn === kit
                  ? "border-brand-500 bg-brand-500/10"
                  : "border-neutral-800 bg-neutral-900/60 hover:border-neutral-600"
              } ${mine ? "" : "[&>:not(.tile-lock)]:opacity-40"}`}
            >
              <PlayerSilhouette
                teams={player.teams}
                season={kitSeason(player)}
                colorway={kit}
                number={jerseyNumber(player)}
                name={player.name}
                className="h-12 w-12"
                disc
              />
              <span className="w-full truncate text-center text-3xs text-neutral-400">{era.kits[kit].name}</span>
              <span className="-mt-1 text-4xs text-neutral-600">{kit === free ? "Free" : mine ? "Owned" : ""}</span>
              {!mine && <TileOverlay state="earned" price={price} affordable={canBuy} small />}
            </button>
          );
        })}
      </div>
    </section>
  );
}

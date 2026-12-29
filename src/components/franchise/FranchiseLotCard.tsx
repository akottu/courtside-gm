import PlayerSilhouette from "@/components/ui/PlayerSilhouette";
import { card } from "@/components/ui";
import { tierText } from "@/components/ui/tierStyle";
import { CYCLE_HINT, FRANCHISE_COLOR, lotButton } from "./franchiseColors";
import LotStats from "./LotStats";
import { asFranchisePlayer } from "./FranchiseRoster";
import {
  hoursBeforeItCanLeave,
  leaveInLabel,
  lotPrice,
  planClaim,
  type FranchisePlayerView,
} from "@/domain/modes/franchise";
import { coachById, type FranchiseCoachView } from "@/domain/modes/franchiseCoach";
import { facilityFor } from "@/domain/modes/fullGm";
import { eraLabel, jerseyNumber, type Player } from "@/domain/types";
import { kitSeason } from "@/domain/players/jerseyEras";

/**
 * A player on the Franchise board: how long he's sure to stay, who he is
 * (rating, position, team and season), his price as it falls, what claiming
 * him does to your power (LotStats), and the button to claim him (or, when
 * he wouldn't help, to buy him anyway and cycle the spot).
 */
export default function FranchiseLotCard({
  lot,
  now,
  me,
  myPlayers,
  month,
  busy,
  signedIn,
  onClaim,
}: {
  lot: { id: string; startPrice: number; listedAt: string; player: FranchisePlayerView };
  now: number;
  me: { money: number; coach?: FranchiseCoachView | null } | null;
  myPlayers: Player[];
  /** The Franchise month, for what an open spot plays as. */
  month: string | undefined;
  busy: boolean;
  signedIn: boolean;
  onClaim: () => void;
}) {
  const price = lotPrice(lot.id, lot.startPrice, lot.listedAt, now);
  // Before LOT_LIFE_HOURS.min he's sure to stay; after it he could go any time (lotSchedule).
  const staysFor = hoursBeforeItCanLeave(lot.listedAt, now);
  const plan = me ? planClaim(myPlayers, asFranchisePlayer(lot.player), month, coachById(me.coach?.id)) : null;
  const short = me ? price > me.money : false;
  // Spending money can knock your facilities down a tier.
  const facilityLoss = me ? facilityFor(me.money).bonus - facilityFor(Math.max(0, me.money - price)).bonus : 0;
  // The rating in its tier's metal, as on a draft card.
  const rating = tierText(lot.player.rating);
  const onTeam = myPlayers.some((p) => p.id === lot.player.id);
  // He wouldn't help: he can still be bought, which only takes him off the board and opens the spot.
  const cycle = !!me && !plan && !onTeam;
  let action = "Claim";
  if (!signedIn) action = "Sign in to claim";
  else if (me && onTeam) action = "On your team";
  else if (short) action = `Need $${price - (me?.money ?? 0)} more`;
  else if (cycle) action = "Cycle";
  return (
    <article className={`${card} flex flex-col gap-2.5 p-3.5`} style={{ borderColor: `${FRANCHISE_COLOR}55` }}>
      <p
        className="text-2xs font-bold uppercase tracking-[0.12em]"
        style={{ color: staysFor > 0 ? FRANCHISE_COLOR : "#f87171" }}
        title="Each player leaves at a random time, 2 to 3 days after he's listed"
      >
        {staysFor > 0 ? `Here ${leaveInLabel(staysFor)} more` : "Leaving soon"}
      </p>
      <div className="flex items-center gap-2.5">
        <PlayerSilhouette
          teams={lot.player.teams}
          season={kitSeason(lot.player)}
          number={jerseyNumber(lot.player)}
          name={lot.player.name}
          className="h-11 w-11"
        />
        <div className="min-w-0">
          <p className="font-player truncate text-sm font-bold leading-tight text-white">{lot.player.name}</p>
          <p className="truncate text-xs leading-tight text-neutral-400">
            <span className={`font-rating font-bold ${rating.className}`} style={rating.style}>
              {lot.player.rating}
            </span>{" "}
            · {lot.player.positions.join("/")}
          </p>
          <p className="truncate text-2xs leading-tight text-neutral-500">
            {[lot.player.teams[0], eraLabel(lot.player)].filter(Boolean).join(" · ")}
          </p>
        </div>
      </div>
      <div className="flex items-baseline justify-between">
        <span className="font-money text-2xl font-extrabold text-white">{`$${price}`}</span>
        {price < lot.startPrice && (
          <span className="font-money text-xs text-neutral-500 line-through">${lot.startPrice}</span>
        )}
      </div>
      <LotStats
        line={plan?.cut ? `Replaces ${plan.cut.name}` : cycle ? "Wouldn't help you" : undefined}
        plan={
          plan
            ? { talent: plan.after - plan.before, facilities: facilityLoss }
            : cycle
              ? { talent: 0, facilities: facilityLoss }
              : null
        }
      />
      <button
        onClick={onClaim}
        disabled={!signedIn || !me || (!plan && !cycle) || short || busy}
        title={cycle ? CYCLE_HINT : undefined}
        className={lotButton(cycle)}
      >
        {busy
          ? "Claiming…"
          : action === "Claim"
            ? `Claim for $${price}`
            : action === "Cycle"
              ? `Cycle spot for $${price}`
              : action}
      </button>
    </article>
  );
}

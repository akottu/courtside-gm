import { card } from "@/components/ui";
import { tierText } from "@/components/ui/tierStyle";
import { CYCLE_HINT, FRANCHISE_COLOR, lotButton } from "@/components/franchise/franchiseColors";
import CoachBadge from "./CoachBadge";
import LotStats from "./LotStats";
import { hoursBeforeItCanLeave, leaveInLabel, lotPrice, planCoach } from "@/domain/modes/franchise";
import { coachById, coachView, liftsShort, type FranchiseCoachView } from "@/domain/modes/franchiseCoach";
import { facilityFor } from "@/domain/modes/fullGm";
import type { Player } from "@/domain/types";

/**
 * A head coach on the Franchise board: his style and what it lifts, his
 * price, what hiring him does for your team (he replaces your coach), and
 * the button to hire him (or, when he wouldn't help, to hire him anyway and
 * cycle the spot).
 */
export default function FranchiseCoachLot({
  lot,
  now,
  me,
  myPlayers,
  month,
  busy,
  signedIn,
  onHire,
}: {
  lot: { id: string; coach: FranchiseCoachView; startPrice: number; listedAt: string };
  now: number;
  me: { money: number; coach?: FranchiseCoachView | null } | null;
  myPlayers: Player[];
  month: string | undefined;
  busy: boolean;
  signedIn: boolean;
  onHire: () => void;
}) {
  const c = lot.coach;
  const price = lotPrice(lot.id, lot.startPrice, lot.listedAt, now);
  const staysFor = hoursBeforeItCanLeave(lot.listedAt, now);
  const hiring = coachById(c.id);
  const plan = me && hiring ? planCoach(myPlayers, coachById(me.coach?.id), hiring, month) : null;
  const short = me ? price > me.money : false;
  const facilityLoss = me ? facilityFor(me.money).bonus - facilityFor(Math.max(0, me.money - price)).bonus : 0;
  const rating = tierText(c.rating);
  // His lift on your team: with his chemistry with your players from his team.
  const mine = hiring && me ? coachView(hiring, undefined, myPlayers) : c;
  const yours = me?.coach?.id === c.id;
  // He wouldn't help: he can still be hired, which only takes him off the board and opens the spot.
  const cycle = !!me && !!hiring && !plan && !yours;
  let action = "Hire";
  if (!signedIn) action = "Sign in to hire";
  else if (me && yours) action = "Your coach";
  else if (short) action = `Need $${price - (me?.money ?? 0)} more`;
  else if (cycle) action = "Cycle";
  return (
    <article className={`${card} flex flex-col gap-2.5 p-3.5`} style={{ borderColor: `${FRANCHISE_COLOR}66` }}>
      <p
        className="text-2xs font-bold uppercase tracking-[0.12em]"
        style={{ color: staysFor > 0 ? FRANCHISE_COLOR : "#f87171" }}
        title="Each lot leaves at a random time, 2 to 3 days after it's listed"
      >
        {staysFor > 0 ? `Here ${leaveInLabel(staysFor)} more` : "Leaving soon"}
      </p>
      <div className="flex items-center gap-2.5">
        <CoachBadge team={c.team} className="h-11 w-11" />
        <div className="min-w-0">
          <p className="truncate font-player text-sm leading-tight text-white">{c.name}</p>
          <p className="truncate text-xs leading-tight text-neutral-400">
            <span className={`font-rating font-bold ${rating.className}`} style={rating.style}>
              {c.rating}
            </span>{" "}
            · HC
          </p>
          <p className="truncate text-2xs leading-tight text-neutral-500">
            {c.team} · {c.styleLabel}
          </p>
        </div>
      </div>
      <div className="flex items-baseline justify-between">
        <span className="font-money text-2xl font-extrabold text-white">${price}</span>
        {price < lot.startPrice && (
          <span className="font-money text-xs text-neutral-500 line-through">${lot.startPrice}</span>
        )}
      </div>
      <LotStats
        line={
          <>
            <span className="font-num font-bold" style={{ color: FRANCHISE_COLOR }}>
              +{mine.boost}
            </span>{" "}
            to {liftsShort(c.style) || c.lifts}
            {mine.chemistry > 0 && <> · +{mine.chemistry} chemistry</>}
          </>
        }
        plan={
          plan
            ? { talent: plan.after - plan.before, facilities: facilityLoss }
            : cycle
              ? { talent: 0, facilities: facilityLoss }
              : null
        }
      />
      <button
        onClick={onHire}
        disabled={!signedIn || !me || (!plan && !cycle) || short || busy}
        title={cycle ? CYCLE_HINT : me?.coach && plan ? `Replaces ${me.coach.name}` : undefined}
        className={lotButton(cycle)}
      >
        {busy
          ? "Hiring…"
          : action === "Hire"
            ? `Hire for $${price}`
            : action === "Cycle"
              ? `Cycle spot for $${price}`
              : action}
      </button>
    </article>
  );
}

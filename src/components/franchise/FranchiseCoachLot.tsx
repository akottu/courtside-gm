import { card } from "@/components/ui";
import Icon from "@/components/ui/Icon";
import { hoursBeforeItCanLeave, leaveInLabel, lotPrice, planCoach } from "@/domain/modes/franchise";
import { coachById, type FranchiseCoachView } from "@/domain/modes/franchiseCoach";
import { facilityFor } from "@/domain/modes/fullGm";
import { jerseyColors } from "@/domain/players/jerseyColors";
import type { Player } from "@/domain/types";

/** The board's coach lots are teal, apart from the players' tier colors. */
export const COACH_COLOR = "#2dd4bf";

/**
 * A head coach on the Franchise board: his style and what it lifts, his
 * price, what hiring him does for your team (he replaces your coach), and
 * the button to hire him.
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
  const facilityLoss =
    me && !short ? facilityFor(me.money).bonus - facilityFor(Math.max(0, me.money - price)).bonus : 0;
  let action = "Hire";
  if (!signedIn) action = "Sign in to hire";
  else if (me && !plan) action = me.coach?.id === c.id ? "Your coach" : "Wouldn't help";
  else if (short) action = `Need $${price - (me?.money ?? 0)} more`;
  const { body, trim } = jerseyColors([c.team]);
  return (
    <article className={`${card} flex flex-col gap-2.5 p-3.5`} style={{ borderColor: `${COACH_COLOR}66` }}>
      <p
        className="text-2xs font-bold uppercase tracking-[0.12em]"
        style={{ color: staysFor > 0 ? COACH_COLOR : "#f87171" }}
        title="Each lot leaves at a random time, 2 to 3 days after it's listed"
      >
        Head coach · {staysFor > 0 ? `here ${leaveInLabel(staysFor)} more` : "could leave any time"}
      </p>
      <div className="flex items-center gap-2.5">
        <span
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 text-xl"
          style={{ background: body, borderColor: trim, color: trim }}
          aria-hidden
        >
          <Icon name="sports" />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-bold leading-tight text-white [overflow-wrap:anywhere]">{c.name}</p>
          <p className="text-xs text-neutral-400">
            <span className="font-mono font-bold text-neutral-200">{c.rating}</span> · {c.styleLabel}
          </p>
        </div>
      </div>
      <p className="text-2xs text-neutral-300">
        <span className="font-mono font-bold" style={{ color: COACH_COLOR }}>
          +{c.boost}
        </span>{" "}
        to {c.lifts}
      </p>
      <div className="flex items-baseline justify-between">
        <span className="font-mono text-2xl font-extrabold text-white">${price}</span>
        {price < lot.startPrice && (
          <span className="font-mono text-xs text-neutral-500 line-through">${lot.startPrice}</span>
        )}
      </div>
      {plan && (
        <p className="text-2xs text-emerald-400">
          +{(plan.after - plan.before).toFixed(1)} to your roster{me?.coach ? ` · replaces ${me.coach.name}` : ""}
          {facilityLoss > 0 && <span className="text-brand-400"> · facilities −{facilityLoss}</span>}
        </p>
      )}
      <button
        onClick={onHire}
        disabled={!signedIn || !me || !plan || short || busy}
        className="mt-auto min-h-10 rounded-xl px-3 text-sm font-bold text-neutral-950 transition hover:brightness-110 disabled:bg-neutral-800 disabled:text-neutral-400"
        style={!signedIn || !me || !plan || short || busy ? undefined : { background: COACH_COLOR }}
      >
        {busy ? "Hiring…" : action === "Hire" ? `Hire for $${price}` : action}
      </button>
    </article>
  );
}

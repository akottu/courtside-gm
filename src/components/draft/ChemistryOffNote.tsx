import { isSingleFranchisePool } from "@/domain/draft/chemistry";

/**
 * In a team's legends pool every player is a teammate, so chemistry is off
 * (src/domain/draft/chemistry): says so, so the +0 beside each player
 * doesn't look broken.
 */
export default function ChemistryOffNote({ category }: { category: string }) {
  if (!isSingleFranchisePool(category)) return null;
  return (
    <p className="rounded-xl border border-neutral-800 bg-neutral-900/50 px-3 py-2 text-center text-xs text-neutral-400">
      No chemistry in a team&rsquo;s pool: everyone here played for the same franchise, so nobody gets the bonus.
    </p>
  );
}

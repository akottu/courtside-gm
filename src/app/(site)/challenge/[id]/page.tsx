"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import Icon from "@/components/ui/Icon";
import CenteredMessage from "@/components/ui/CenteredMessage";
import CopyFallback from "@/components/ui/CopyFallback";
import Avatar from "@/components/ui/Avatar";
import GmLabel from "@/components/ui/GmLabel";
import Eyebrow from "@/components/kit/Eyebrow";
import StandingsBoard, { type BoardColumn } from "@/components/progression/StandingsBoard";
import StandingsRow from "@/components/progression/StandingsRow";
import { useAuth } from "@/hooks/AuthContext";
import { useLineupChallenge } from "@/hooks/useLineupChallenge";
import { useGuestName } from "@/hooks/useGuestName";
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";
import { trackShare } from "@/data/track";
import { CHALLENGE_NAME_MAX, type ChallengeEntry } from "@/domain/pvp/lineupChallenge";

const COLUMNS: BoardColumn[] = [{ label: "Result" }, { label: "Team" }];
/** Rows the board keeps even when few have played, so it reads as a board with places to take. */
const MIN_ROWS = 3;

/**
 * A "beat my lineup" challenge: who made it, everyone who's taken it ranked on one board, and the way in. Anyone can
 * take it, signed in or as a guest (with a name for the board); a signed-in player's first try is the one that counts.
 */
export default function ChallengePage({ params }: { params: { id: string } }) {
  const router = useRouter();
  const { user } = useAuth();
  const loaded = useLineupChallenge(params.id);
  const [name, setName] = useGuestName();

  if (loaded.status === "loading") return <CenteredMessage busy>Loading challenge…</CenteredMessage>;
  if (loaded.status === "failed")
    return (
      <CenteredMessage
        title="Challenge not found"
        action={
          <Link href="/" className="font-semibold text-brand-400 hover:text-brand-300">
            <Icon name="arrow_back" /> Play on your own
          </Link>
        }
      >
        This link may have expired or is invalid.
      </CenteredMessage>
    );

  const { challenge, board, mine, myAttempt } = loaded.data;
  const isMine = (e: ChallengeEntry) => (e.id === "maker" ? mine : myAttempt?.id === e.id);
  const canTake = !mine && !myAttempt;

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-lg flex-col gap-6 px-4 py-8">
      <header className="flex items-center gap-3">
        <Avatar name={challenge.creator_name} url={challenge.creator_avatar} size={48} />
        <div className="min-w-0">
          <Eyebrow className="text-brand-400">{mine ? "Your challenge" : "Beat my lineup"}</Eyebrow>
          <h1 className="text-xl text-white">
            {mine ? (
              "Can they beat your five?"
            ) : (
              <>
                <GmLabel name={challenge.creator_name} style={challenge.creator_avatar} /> challenged you
              </>
            )}
          </h1>
          <p className="text-sm text-neutral-400">The same players, the same money. The better result wins.</p>
        </div>
      </header>

      <StandingsBoard
        columns={COLUMNS}
        rows={board.length}
        myIndex={board.findIndex(isMine)}
        limit={Math.max(MIN_ROWS, board.length)}
        emptyNote=""
        renderRow={(i) => {
          const e = board[i];
          return (
            <StandingsRow key={e.id} rank={i + 1} userId={e.userId} name={e.name} avatar={e.avatar} isMe={isMine(e)}>
              <span
                className={`w-14 shrink-0 text-right font-num text-xs font-bold ${
                  e.series.winner === "user" ? "text-emerald-400" : "text-red-400"
                }`}
              >
                {e.series.winner === "user" ? "W" : "L"} {e.series.userWins}-{e.series.cpuWins}
              </span>
              <span className="w-14 shrink-0 text-right font-power text-sm font-bold text-brand-400">
                {e.teamRating.toFixed(1)}
              </span>
            </StandingsRow>
          );
        }}
      />

      {canTake ? (
        <div className="flex flex-col gap-3">
          {!user && (
            <label className="flex flex-col gap-1 text-sm text-neutral-300">
              Your name on the board
              <input
                value={name}
                onChange={(ev) => setName(ev.target.value)}
                maxLength={CHALLENGE_NAME_MAX}
                placeholder="Guest GM"
                className="rounded-xl border border-neutral-700 bg-neutral-900 px-3 py-2.5 text-base text-white placeholder:text-neutral-600 focus:border-brand-500 focus:outline-none"
              />
            </label>
          )}
          <button
            onClick={() => router.push(`/draft?beatMyLineup=${params.id}`)}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-500 py-3.5 text-lg font-bold text-black transition hover:bg-brand-400 active:scale-[0.98]"
          >
            <Icon name="swords" /> Take the challenge
          </button>
        </div>
      ) : mine ? (
        <ShareAgain id={params.id} />
      ) : (
        <p className="text-center text-sm text-neutral-400">
          You&apos;re on the board. Your first try is the one that counts.
        </p>
      )}

      <Link href="/" className="text-center text-sm font-semibold text-neutral-500 transition hover:text-brand-400">
        Play Courtside GM <Icon name="arrow_forward" />
      </Link>
    </main>
  );
}

/** On your own challenge: copy its link to send to someone else. */
function ShareAgain({ id }: { id: string }) {
  const { copied, failed, copy } = useCopyToClipboard();
  if (failed) return <CopyFallback text={failed} label="Copy the challenge link" />;
  return (
    <button
      onClick={() => {
        void copy(`${window.location.origin}/challenge/${id}`).then((ok) => ok && trackShare("challenge"));
      }}
      className="flex w-full items-center justify-center gap-2 rounded-xl border border-brand-500/50 bg-brand-500/10 py-3 text-base font-bold text-brand-300 transition hover:bg-brand-500/20"
    >
      <Icon name={copied ? "check" : "link"} /> {copied ? "Link copied! Send it to someone else" : "Copy the link"}
    </button>
  );
}

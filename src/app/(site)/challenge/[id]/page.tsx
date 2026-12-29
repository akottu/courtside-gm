"use client";

import { trackShare } from "@/data/track";
import Icon, { IconText } from "@/components/ui/Icon";
import { useRouter } from "next/navigation";
import Link from "next/link";
import CenteredMessage from "@/components/ui/CenteredMessage";
import CopyFallback from "@/components/ui/CopyFallback";
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";
import Avatar from "@/components/ui/Avatar";
import GmLabel from "@/components/ui/GmLabel";
import { useAuth } from "@/hooks/AuthContext";
import { useLineupChallenge } from "@/hooks/useLineupChallenge";

export default function ChallengePage({ params }: { params: { id: string } }) {
  const router = useRouter();
  const { user, signInWithGoogle } = useAuth();
  const loaded = useLineupChallenge(params.id);

  if (loaded.status === "loading") {
    return <CenteredMessage busy>Loading challenge…</CenteredMessage>;
  }

  if (loaded.status === "failed") {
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
  }

  const challenge = loaded.data;
  const isCreator = user?.id === challenge.creator_id;
  const isCompleted = challenge.completed_at !== null;
  const creatorWon = challenge.creator_series?.winner === "user";
  const creatorRecord = `${challenge.creator_series?.userWins ?? 0}-${challenge.creator_series?.cpuWins ?? 0}`;
  const creatorRating = challenge.creator_team_rating?.toFixed(1) ?? "—";

  // If the challenge is completed, show the comparison
  if (isCompleted && challenge.challenger_series) {
    const challengerWon = challenge.challenger_series.winner === "user";
    const challengerRecord = `${challenge.challenger_series.userWins}-${challenge.challenger_series.cpuWins}`;
    const challengerRating = challenge.challenger_team_rating?.toFixed(1) ?? "—";

    // Determine who "won" the challenge: compare series result, then power
    const creatorScore = (creatorWon ? 100 : 0) + (challenge.creator_team_rating ?? 0);
    const challengerScore = (challengerWon ? 100 : 0) + (challenge.challenger_team_rating ?? 0);
    const challengeWinner =
      creatorScore > challengerScore ? "creator" : challengerScore > creatorScore ? "challenger" : "tie";

    return (
      <main className="mx-auto flex min-h-screen max-w-lg flex-col gap-8 px-4 py-8">
        <div className="text-center">
          <p className="text-xs font-bold uppercase tracking-widest text-brand-400">Challenge Result</p>
          <h1 className="mt-2 text-2xl font-title font-extrabold text-white">
            {challengeWinner === "tie"
              ? "Tied!"
              : challengeWinner === "creator"
                ? `${challenge.creator_name} wins!`
                : `${challenge.challenger_name} wins!`}
          </h1>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <ComparisonCard
            name={challenge.creator_name}
            avatar={challenge.creator_avatar}
            won={creatorWon}
            record={creatorRecord}
            rating={creatorRating}
            isWinner={challengeWinner === "creator"}
          />
          <ComparisonCard
            name={challenge.challenger_name ?? "Challenger"}
            avatar={challenge.challenger_avatar}
            won={challengerWon}
            record={challengerRecord}
            rating={challengerRating}
            isWinner={challengeWinner === "challenger"}
          />
        </div>

        <div className="flex flex-col items-center gap-3">
          <Link
            href="/"
            className="font-button rounded-xl bg-brand-500 px-6 py-3 font-bold text-black transition hover:bg-brand-400 active:scale-[0.98]"
          >
            Play Courtside GM
          </Link>
        </div>
      </main>
    );
  }

  // Challenge not yet completed — show the challenge invitation
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-6 px-4 py-8 text-center">
      <div className="flex flex-col items-center gap-3">
        <Avatar name={challenge.creator_name} url={challenge.creator_avatar} size={64} />
        <div>
          <h1 className="text-xl font-title font-extrabold text-white">
            <GmLabel name={challenge.creator_name} style={challenge.creator_avatar} />
          </h1>
          <p className="mt-1 text-sm text-neutral-400">challenged you</p>
        </div>
      </div>

      <div className="w-full rounded-2xl border border-brand-500/40 bg-brand-500/5 p-5">
        <p className="text-xs font-bold uppercase tracking-widest text-brand-400">Their Result</p>
        <div className="mt-3 flex items-center justify-center gap-6">
          <div>
            <p className="font-bignum text-3xl font-extrabold text-white">{creatorRating}</p>
            <p className="text-2xs text-neutral-500">power</p>
          </div>
          <div className="h-10 w-px bg-neutral-800" />
          <div>
            <p className={`font-bignum text-3xl font-extrabold ${creatorWon ? "text-emerald-400" : "text-red-400"}`}>
              {creatorWon ? "W" : "L"} {creatorRecord}
            </p>
            <p className="text-2xs text-neutral-500">vs CPU</p>
          </div>
        </div>
        <p className="mt-3 text-sm text-neutral-300">Can you draft a better squad from the same player pool?</p>
      </div>

      {isCreator ? (
        <div className="flex flex-col items-center gap-2">
          <p className="text-sm text-neutral-500">This is your own challenge. Share the link!</p>
          <CopyLinkButton id={params.id} />
        </div>
      ) : (
        <div className="flex flex-col items-center gap-3">
          <button
            onClick={() => router.push(`/draft?beatMyLineup=${params.id}`)}
            className="w-full max-w-xs rounded-xl bg-brand-500 py-3.5 text-lg font-bold text-black transition hover:bg-brand-400 active:scale-[0.98]"
          >
            Accept Challenge
          </button>
          {!user && (
            <p className="text-xs text-neutral-500">
              <button
                onClick={() => void signInWithGoogle()}
                className="text-brand-400 hover:text-brand-300 underline underline-offset-2"
              >
                Sign in
              </button>{" "}
              to save your result to the leaderboard
            </p>
          )}
        </div>
      )}

      <Link href="/" className="text-sm font-semibold text-neutral-500 hover:text-brand-400 transition">
        or just play on your own <Icon name="arrow_forward" />
      </Link>
    </main>
  );
}

function ComparisonCard({
  name,
  avatar,
  won,
  record,
  rating,
  isWinner,
}: {
  name: string;
  avatar: string | null;
  won: boolean;
  record: string;
  rating: string;
  isWinner: boolean;
}) {
  return (
    <div
      className={`flex flex-col items-center gap-2 rounded-2xl border p-4 ${
        isWinner ? "border-brand-500/60 bg-brand-500/5" : "border-neutral-800 bg-neutral-900/40"
      }`}
    >
      {isWinner && <span className="text-xs font-bold uppercase tracking-widest text-brand-400">Winner</span>}
      <Avatar name={name} url={avatar} size={48} />
      <p className="truncate text-sm font-bold text-white">{name}</p>
      <p className="font-bignum text-2xl font-extrabold text-brand-400">{rating}</p>
      <p className="text-2xs text-neutral-500">power</p>
      <p className={`font-num text-sm font-bold ${won ? "text-emerald-400" : "text-red-400"}`}>
        {won ? "W" : "L"} {record}
      </p>
    </div>
  );
}

function CopyLinkButton({ id }: { id: string }) {
  const { copied, failed, copy } = useCopyToClipboard();
  const url = `${typeof window !== "undefined" ? window.location.origin : ""}/challenge/${id}`;

  if (failed) return <CopyFallback text={failed} label="Copy the challenge link" />;
  return (
    <button
      onClick={() => {
        void copy(url).then((ok) => ok && trackShare("challenge"));
      }}
      className="rounded-xl border border-brand-500/40 bg-brand-500/10 px-4 py-2.5 text-sm font-bold text-brand-300 transition hover:bg-brand-500/20"
    >
      <IconText text={copied ? "Copied! ✓" : "Copy challenge link"} />
    </button>
  );
}

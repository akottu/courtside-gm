import type { Metadata } from "next";
import Link from "next/link";
import LegalPage, { LegalSection } from "@/components/site/LegalPage";
import { pageMeta } from "@/app/_shared/seo";
import { SITE_NAME } from "@/content/site";
import { MODE_CATALOG, type ModeInfo } from "@/domain/modes/catalog";
import { GM_ROSTER_SIZE } from "@/domain/modes/fullGm";
import { GROUP_MAX } from "@/domain/pvp/groupDraft";
import { CPU_START_RATINGS, expectedScore, RATING_START } from "@/domain/pvp/rating";
import { DRAFT_POOL_SIZE } from "@/domain/players/categories";
import { CHALLENGE_PRIZES, COINS, DAILY_PRIZES, groupPrizes } from "@/domain/progression/coins";
import { RATING_HOURLY, RATING_PAY_PLACES } from "@/domain/progression/ratingPay";
import { LUCK } from "@/domain/simulation/luck";
import { SERIES_GAMES } from "@/domain/simulation/simulation";
import { ROSTER_SIZE, STARTING_BUDGET } from "@/domain/types";

export const metadata: Metadata = pageMeta({
  path: "/rules",
  title: "Rules — How to Play, Modes and FAQ",
  description: `How ${SITE_NAME} works: blind-bid $${STARTING_BUDGET} on NBA players, build a starting five, and win a simulated best-of-${SERIES_GAMES}. Every mode, ratings, coins and FAQ.`,
});

const pct = (p: number) => `${Math.round(p * 100)}%`;
const list = (xs: readonly number[]) => xs.map((x) => x.toLocaleString("en-US")).join(", ");
const levels = Object.values(CPU_START_RATINGS);

/** The modes on the page, in the catalog's groups and order (the catalog is the one list of modes). */
const GROUPS: { kind: ModeInfo["kind"]; title: string }[] = [
  { kind: "1v1", title: "One on one: against the CPU, online or a friend" },
  { kind: "Solo", title: "Solo runs" },
  { kind: "Puzzle", title: "Daily puzzles" },
  { kind: "Group", title: `Group games: up to ${GROUP_MAX} GMs` },
];

/** Questions and answers: shown on the page and given to search engines as an FAQ. Every number is the game's own. */
const FAQ: [string, string][] = [
  [
    `What is ${SITE_NAME}?`,
    `A free NBA draft strategy game you play in your browser. You and an opponent get the same budget to blind-bid on NBA players, from today's stars to 1960s legends. Fill your roster, then your teams play a simulated best-of-${SERIES_GAMES} series.`,
  ],
  [
    "How does bidding work?",
    "One player comes up at a time and both GMs bid in secret. The higher bid wins him and pays it. Passing means you don't want him at all; a $0 bid means you'd take him for free. A tie sends him to the back of the line, and a second tie is a coin flip. Once one side's roster is full, the rest go to the other side for free.",
  ],
  [
    "How is the series decided?",
    `By your players' ratings, how well they fit their positions, and team chemistry, plus some luck. The closer the two teams are, the more the luck matters: a half-point edge in power wins ${pct(LUCK.anchorWin)} of series, and the best possible draft from the players dealt wins ${(LUCK.perfectWin * 100).toFixed(1)}%.`,
  ],
  [
    "Do I need an account?",
    "No. You can play right away. Signing in with Google saves your games, ratings and coins, and lets you play online and with friends.",
  ],
  [
    "How do ratings work?",
    `Every mode has its own rating, starting at ${RATING_START} and moving after every game against a person or the CPU. A 300-point gap means the stronger GM wins about ${pct(expectedScore(300))} of the time. The CPU has ${levels.length} levels, from Rookie (rated around ${levels[0]}) to Legend (${levels[levels.length - 1]}), and each level's rating moves with its results too.`,
  ],
  [
    "What are coins for?",
    "Unlocking player pools, and jerseys, courts, name colors, rings and banners for your profile, each in five tiers. Prices are in the Shop. Coins can't be bought.",
  ],
  [
    "How do I earn coins?",
    `Every game pays: ${COINS.CPU_WIN} for a win and ${COINS.CPU_LOSS} for a loss, ${COINS.STANDARD_MULTIPLIER} times that in Standard and Full GM and ${COINS.BLACKTOP_MULTIPLIER * 100}% of it in Blacktop, the same against anyone. Group games pay by place (${groupPrizes(8)[0]} for 1st of 8), and runs pay for getting far (${COINS.GAUNTLET_LEVEL} a Gauntlet level, ${COINS.PLAYOFF_RUN_TITLE} for a Playoff Run title, ${COINS.CINDERELLA_TITLE} for Cinderella's). Missions, the daily poll and the Daily Draft and Weekly Challenge boards pay too, and the top ${RATING_PAY_PLACES} in each mode's ratings earn coins every hour (${list(RATING_HOURLY.standard)} an hour in Standard, ${list(RATING_HOURLY.other)} in the others).`,
  ],
  [
    "What are the Daily Draft, Daily Mode, Weekly Challenge and Monthly Franchise?",
    `The Daily Draft is a new themed pool every day, the same for everyone; your best game goes on the day's board and the top ${DAILY_PRIZES.length} are paid (${list(DAILY_PRIZES)}). The Daily Mode is a different mode every day, on its own pool; your best game goes on the day's board. The Weekly Challenge is one draft everyone plays against the same CPU, ranked by result, then power, then fewest tries; the top ${CHALLENGE_PRIZES.length} are paid. The Monthly Franchise is a ${GM_ROSTER_SIZE}-man team you build over the calendar month from one live board everyone shares.`,
  ],
  [
    "Can I play with friends?",
    `Yes. On New game, pick A friend and a mode, then invite them by name (they get a notification to accept or decline) or leave it empty to get a link to send. Group games take up to ${GROUP_MAX} GMs, and empty seats can be CPUs.`,
  ],
  [
    "Are the other GMs real people?",
    "Most are. Some GMs in online games, leaderboards and the Monthly Franchise are AI GMs we run, so there's always a game to play.",
  ],
  [
    `Is ${SITE_NAME} affiliated with the NBA?`,
    "No. It's a fan-made game, not affiliated with or endorsed by the NBA, its teams or its players. Player ratings are our own.",
  ],
];

export default function RulesPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
  };
  const playable = MODE_CATALOG.filter((m) => !m.soon);
  return (
    <LegalPage
      dated={false}
      eyebrow="Rules"
      title={`How to play ${SITE_NAME}`}
      intro={
        <>
          <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
          <p>
            A blind-bid NBA draft. You and your opponent each get{" "}
            <strong className="text-white">${STARTING_BUDGET}</strong>. {DRAFT_POOL_SIZE} players are dealt from a pool,
            and they come up one at a time. Bid in secret; the higher bid gets him. Fill {ROSTER_SIZE} spots, PG to C,
            then your teams play a simulated best-of-{SERIES_GAMES}.{" "}
            <Link href="/draft" className="font-semibold text-brand-400">
              Start a draft
            </Link>
            , no sign-up needed.
          </p>
        </>
      }
    >
      <LegalSection title="Strategy in one minute">
        <ul>
          <li>Every dollar you spend on one player is a dollar you don&apos;t have for the next {ROSTER_SIZE - 1}.</li>
          <li>
            Your opponent sees the same players and has the same money. Guess what they&apos;ll pay, not just what
            he&apos;s worth.
          </li>
          <li>
            Positions and chemistry matter: five centers won&apos;t win, and players from the same franchise get a
            chemistry boost.
          </li>
          <li>A $0 bid can steal a good player late, when your opponent has run out of money or spots.</li>
        </ul>
      </LegalSection>

      <LegalSection title="Modes">
        {GROUPS.map((g) => (
          <div key={g.kind} className="flex flex-col gap-1.5">
            <h3 className="font-bold text-white">{g.title}</h3>
            <ul>
              {playable
                .filter((m) => m.kind === g.kind)
                .map((m) => (
                  <li key={m.id}>
                    <Link href={m.href}>{m.name}</Link>: {m.tagline}
                  </li>
                ))}
            </ul>
          </div>
        ))}
        <div className="flex flex-col gap-1.5">
          <h3 className="font-bold text-white">All month</h3>
          <ul>
            <li>
              <Link href="/franchise">Monthly Franchise</Link>: build a {GM_ROSTER_SIZE}-man team over the month from a
              live board everyone shares
            </li>
          </ul>
        </div>
        <p>
          Every draft is dealt from a <Link href="/pools">player pool</Link>: today&apos;s stars, Hall of Famers,
          decades, franchise legends, award winners and more.
        </p>
      </LegalSection>

      <LegalSection title="Questions">
        <div className="flex flex-col gap-4">
          {FAQ.map(([q, a]) => (
            <div key={q}>
              <h3 className="font-bold text-white">{q}</h3>
              <p className="mt-1">{a}</p>
            </div>
          ))}
        </div>
      </LegalSection>
    </LegalPage>
  );
}

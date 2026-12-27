import type { Metadata } from "next";
import Link from "next/link";
import LegalPage, { LegalSection } from "@/components/site/LegalPage";
import { pageMeta } from "@/app/_shared/seo";
import { SITE_NAME } from "@/content/site";
import { COINS, groupPrizes } from "@/domain/progression/coins";
import { RATING_HOURLY, RATING_PAY_PLACES } from "@/domain/progression/ratingPay";

export const metadata: Metadata = pageMeta({
  path: "/how-to-play",
  title: "How to Play — Rules, Modes and FAQ",
  description:
    "How Courtside GM works: blind-bid $25 on NBA players, build a starting five, and win a simulated best-of-7. Every mode, ratings, coins and FAQ.",
});

/** The modes, one line each (the same order as the home page). */
const MODES: [string, string, string][] = [
  ["Standard", "/draft", "Five spots, $25 each, ten players dealt from a pool. Blind bids, one player at a time."],
  ["Blacktop", "/blacktop", "3v3 with $15: a guard, a wing and a big, one game to 21."],
  [
    "Full GM",
    "/full-gm",
    "A 13-man roster with $100. Your star and co-stars count most; money left over builds facilities.",
  ],
  ["Deficit", "/deficit", "A coin flip decides who starts $5–15 short. Ratings count the gap."],
  ["Mystery", "/mystery", "Players stay hidden until they're won. Spend budget on hints before you bid."],
  ["Nomination", "/nomination", "Take turns choosing who goes up for bid."],
  ["Sunk Cost", "/sunk-cost", "$50 each, and a bid you lose is still spent."],
  ["X-Factor", "/x-factor", "Every player carries a trait that might swing a game."],
  ["Second Price", "/second-price", "The top bid wins but pays the runner-up's bid."],
  [
    "Give and Take",
    "/give-and-take",
    "Five pairs, one per position, in a random order. Win the bid and the better one is yours; they get the other.",
  ],
  ["Luxury Tax", "/luxury-tax", "Spend past $25, up to $50, but every dollar over costs power."],
  [
    "Steal",
    "/steal",
    "Twice a draft, take a player the other side just won, for nothing: the money they paid is gone.",
  ],
  [
    "Bidding War",
    "/bidding-war",
    "No blind bids: you and the CPU raise $1 at a time on a short clock until one drops out.",
  ],
  [
    "Sealed List",
    "/sealed-list",
    "A group game: everyone hands in a bid on every player, then everyone plays everyone.",
  ],
  [
    "Read the Room",
    "/read-the-room",
    "A group game, one player at a time, where the middle bid wins each player, not the highest.",
  ],
  [
    "Tag Team",
    "/tag-team",
    "Two teams of GMs draft one shared roster each, bidding together from the team's money, with a team chat.",
  ],
  ["Package Deal", "/package-deal", "Players come in pairs; one bid buys both."],
  ["Falling Price", "/falling-price", "The price ticks down live; first to grab him gets him."],
  ["Downhill", "/downhill", "Every bid must be lower than your last."],
  ["One-Man Show", "/one-man-show", "Your best player counts double and the other four half: fight for the star."],
  [
    "Snake Draft",
    "/snake-draft",
    "No money: take turns picking from a board of twelve, 1-2-2-2-2-1, like a real draft.",
  ],
  [
    "Locker Room",
    "/locker-room",
    "Famous duos, rivals, rings, eras and bargains add power; too many stars cost it. Build a team, not a list.",
  ],
  [
    "Pick Auction",
    "/pick-auction",
    "Bid for the next pick, not a player: the winner takes anyone left, the star or just the one the other GM needs.",
  ],
  ["Stock Market", "/stock-market", "Ratings move after every sale: read the trend arrows, buy low, and close high."],
  ["Gauntlet", "/gauntlet", "Beat a tougher CPU every round. One loss ends the run."],
  [
    "Perfect Team",
    "/perfect-team",
    "No opponent: every player has a price and you have $25. Build the best five you can.",
  ],
  ["Power Golf", "/beat-the-number", "Pick five who beat the day's target team, spending as little as you can."],
  ["Rescue Job", "/rescue-job", "Take over a bad draft halfway with a few dollars, and win the series."],
  ["Higher or Lower", "/higher-lower", "Is the next player rated higher or lower? Keep the streak going."],
  ["Playoff Run", "/playoff-run", "You and 15 CPU GMs draft one pool, then play a 16-team bracket."],
  ["The Cut", "/the-cut", "Every round, the lowest power is cut. Play seven CPU GMs or your friends."],
  ["Franchise of the Month", "/franchise", "Build a 13-man team over a month from a live board everyone shares."],
];

/** Questions and answers: shown on the page and given to search engines as an FAQ. */
const FAQ: [string, string][] = [
  [
    `What is ${SITE_NAME}?`,
    `A free NBA draft strategy game you play in your browser. You and an opponent get the same budget to blind-bid on NBA players, from today's stars to 1960s legends. Fill your roster, then your teams play a simulated best-of-7 series.`,
  ],
  [
    "How does bidding work?",
    "One player comes up at a time and both GMs bid in secret. The higher bid wins him and pays it. Passing means you don't want him at all; a $0 bid means you'd take him for free. If the bids tie, he goes back for another try, and a second tie is a coin flip. Once one side's roster is full, the rest go to the other side for free.",
  ],
  [
    "How is the series decided?",
    "By your five players' ratings, how well they fit their positions, and team chemistry, plus some luck. The closer the two teams are, the more the luck matters: a tiny edge wins about 55% of series, and the best possible draft from a pool almost always wins.",
  ],
  [
    "Do I need an account?",
    "No. You can play right away. Signing in with Google saves your games, ratings and coins, and lets you play online and with friends.",
  ],
  [
    "How do ratings work?",
    "Every mode has its own rating, starting at 1000 and moving after every game against a person or the CPU. A 300-point gap means the stronger GM wins about 64% of the time. The CPU has seven levels, from Rookie (rated around 300) to Legend (2100), and each level's rating moves with its results too.",
  ],
  [
    "What are coins for?",
    `Unlocking player pools, and jerseys, name colors and rings for your profile. Every profile starts in a practice kit, free in every slot. Everything upgrades through five tiers: jerseys gain a silver, gold, diamond and prism sheen; a court is a whole different floor at each tier: a team’s home floor, an older or throwback floor, a blacktop park court in its city, its painted Cup floor and its City Edition floor (a solid or Premium court the same five in its colors), and a team’s arena floors show its championships, Cups, Finals and retired numbers. Names, rings and banners build up a look at a time instead, tier for tier together, and only tier V moves: a solid color gets an outline, then a dark outline on a name and a net on a ring, then a shine (on four quadrants of a ring) that moves at V; a team's colors alternate, then split, then gain a third color, then split in thirds that move at V; a Premium gradient goes color by color (letters on a name, beads on a ring), then into blocks of color, then hollow letters and a segmented ring, then a smooth gradient, and its colors move at V. A banner follows along: outlines, nets, panels and a shine for a solid; stripes, a split and a frame for a team; dots, blocks, strips and a gradient for a Premium one. Names, rings and banners are just bought, a tier at a time: a solid ${COINS.NAME_PRICES.solid.map((p) => p.toLocaleString("en-US")).join(", ")}, a team's ${COINS.NAME_PRICES.team.map((p) => p.toLocaleString("en-US")).join(", ")}, a Premium one ${COINS.NAME_PRICES.premium.map((p) => p.toLocaleString("en-US")).join(", ")}. Courts are just bought too, a tier at a time: a solid ${COINS.COURT_PRICES.solid.map((p) => p.toLocaleString("en-US")).join(", ")}, a team’s ${COINS.COURT_PRICES.team.map((p) => p.toLocaleString("en-US")).join(", ")}, a Premium one ${COINS.COURT_PRICES.premium.map((p) => p.toLocaleString("en-US")).join(", ")}. Every game pays coins: ${COINS.CPU_WIN} for a win and ${COINS.CPU_LOSS} for a loss in the other modes, ${COINS.STANDARD_MULTIPLIER} times that in Standard and Full GM, three quarters of it in Blacktop, the same against anyone. Group games pay by place, more the bigger the field (${groupPrizes(8)[0]} for 1st of 8); the runs pay extra for getting far (${COINS.GAUNTLET_LEVEL} for each Gauntlet level, ${COINS.PLAYOFF_RUN_TITLE} for a Playoff Run title, ${COINS.CINDERELLA_TITLE} for Cinderella’s). Daily, weekly and monthly missions and the Daily Draft and Weekly Challenge leaderboards pay too, and the top ${RATING_PAY_PLACES} in each mode's ratings earn coins every hour (${RATING_HOURLY.standard.join(", ")} an hour in Standard, ${RATING_HOURLY.other.join(", ")} in the others). Coins can't be bought.`,
  ],
  [
    "What are the Daily Draft and Weekly Challenge?",
    "The Daily Draft is a new themed pool every day with its own leaderboard. The Weekly Challenge is one draft everyone plays against the same CPU, ranked by power.",
  ],
  [
    "Can I play with friends?",
    "Yes. On New game, pick A friend and a mode, then invite them by name (they get a notification to accept or decline) or leave it empty to get a link to send. Group games (Tag Team, Read the Room, Sealed List and The Cut) take up to 8 GMs, and empty seats can be CPUs.",
  ],
  [
    "Are the other GMs real people?",
    "Most are. Some GMs in online games, leaderboards and Franchise of the Month are AI GMs we run, so there's always a game to play.",
  ],
  [
    `Is ${SITE_NAME} affiliated with the NBA?`,
    "No. It's a fan-made game, not affiliated with or endorsed by the NBA, its teams or its players. Player ratings are our own.",
  ],
];

export default function HowToPlayPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
  };
  return (
    <LegalPage
      dated={false}
      eyebrow="How to play"
      title="How to play Courtside GM"
      intro={
        <>
          <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
          <p>
            A blind-bid NBA draft. You and your opponent each get <strong className="text-white">$25</strong>. Ten
            players are dealt from a pool, and they come up one at a time. Bid in secret; the higher bid gets him. Fill
            five spots, PG to C, then your teams play a simulated best-of-7.{" "}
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
          <li>Every dollar you spend on one player is a dollar you don&apos;t have for the next four.</li>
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
        <ul>
          {MODES.map(([name, href, line]) => (
            <li key={name}>
              <Link href={href}>{name}</Link>: {line}
            </li>
          ))}
        </ul>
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

/**
 * Dev Notes: one entry per week (Sunday–Saturday), newest first, written for
 * players from that week's commits. Internal work (build fixes, refactors,
 * analytics, admin tools) is left out. Each item is [headline, detail].
 *
 * To add a week, put a new entry at the top. Its `id` (the week's Sunday)
 * drives the unread dot on the home page's Dev Notes button.
 */
export type NoteItem = readonly [string, string];

export interface DevNote {
  /** The week's Sunday, YYYY-MM-DD. */
  id: string;
  range: string;
  headline: string;
  added: NoteItem[];
  changed: NoteItem[];
  fixed: NoteItem[];
}

export const DEV_NOTES: DevNote[] = [
  {
    id: "2026-12-27",
    range: "Dec 27, 2026 – Jan 2, 2027",
    headline: "Weekly features on the home page, and a new look for the whole site.",
    added: [
      [
        "Featured GMs, teams and games",
        "Beside the trailer, the home page now features last week's standouts: GMs (most wins, best record, biggest climb, Legend slayer and more), teams (strongest, best bargain, underdog champs, time travelers and more) and online series (closest, biggest upset, biggest comeback, rivalry and more). They change every Monday, and each feature pays 100 coins. Team-only and position-only pools don't count for Franchise loyalists or Out of position.",
      ],
    ],
    changed: [
      [
        "The Weekly Mode is now the Daily Mode",
        "From Jan 1 there's a new mode every day instead of one all week, each with its own CPU level. Everything else stays: play as often as you like, your best game counts, and each day's top five are paid the next morning.",
      ],
      [
        "The Franchise is now the Monthly Franchise",
        "Same game, same board, a name that says how long a season lasts.",
      ],
      [
        "The Weekly Mode pays every day",
        "Mode of the Week is now the Weekly Mode: the same mode all week, but every day has its own board. Play as often as you like, each try draws its own players from the day's pool, your best game counts, and each day's top five are paid the next morning, like the Daily Draft.",
      ],
      [
        "Fresh orders in the Weekly Challenge",
        "Each Weekly Challenge try brings up the week's same ten players in a new order.",
      ],
      [
        "Franchise of the Month is now The Franchise",
        "Same game, shorter name. The home cards' countdowns sit by their info buttons, and the Weekly Mode comes before the Weekly Challenge.",
      ],
      [
        "A new look",
        "Every kind of text has its own font now, from player names to prices, ratings and badges. The wordmark and the site icon are new, and each Franchise month has its own icon.",
      ],
      [
        "Triple Digits pays once",
        "Getting your Franchise team to 100 power now pays 10,000 coins the first time you ever do it. Later months still light up your power and tell the league, without coins.",
      ],
    ],
    fixed: [],
  },
  {
    id: "2026-12-20",
    range: "Dec 20 – 26, 2026",
    headline: "Every mode gets a trailer, names, rings and banners are redone to match, and court cards show up in every game.",
    added: [
      [
        "Mode trailers on the home page",
        "The newest mode trailer now plays on the home page, where the daily poll used to be, with a link to its Short once that's out. A new one goes up each day, and they play on YouTube's own player.",
      ],
      [
        "Court cards in every game",
        "Online 1v1, group drafts, Tag Team and Playoff Run now show rosters like games against the CPU: one roster at a time with tabs, each starter a card standing at his spot on the court. Cards are bigger on wide screens.",
      ],
      [
        "Star and Co-Stars on lineup cards",
        "Lineup cards mark your Star and Co-Stars with a star on the top edge, and the bonus sits centered on the bottom edge as a whole number.",
      ],
    ],
    changed: [
      [
        "Names, rings and banners redone",
        "All three now come in the same 12 solids, 40 teams and 16 Premium gradients, and are simply bought a tier at a time. Each tier adds one piece to the look, and only tier V moves. A solid costs 1,000 to 3,000 a tier, a team's 2,500 to 7,500 and a Premium one 10,000 to 30,000.",
      ],
      [
        "Retired looks paid back",
        "Some old name colors, rings and banners are gone. If you owned one, you now wear the matching new look at the same tier where there is one, got back what you paid over its price, and have a notification saying what came back. Premium sets are their courts now.",
      ],
      [
        "Tier V banners move for everyone",
        "Tier V banners now move for everyone who hasn't turned effects off. Team banners at tier V keep tier IV's frame, and their two stripes cross every 14 seconds instead of every 3.5.",
      ],
      [
        "Perfect Team on a bigger board",
        "Perfect Team now deals 15 players, three at each position, instead of 10, starting with the Dec 26 daily puzzle. The board shows three columns on desktop, and Power Golf at par now just says Par.",
      ],
      [
        "Rival Franchise teams spend their money",
        "CPU teams in Franchise of the Month no longer sit on cash they can't use. They keep back only what they need for the Elite Campus and pay up for players and upgrades when they have money to spare.",
      ],
      [
        "A tidier home page",
        "The today cards pack two to a row with no gaps, every card's countdown sits on its title's line (the Daily Draft's included), and the online card is gone (the same list is under New game → Online). Franchise of the Month is now orange and Mode of the Week pink.",
      ],
      [
        "Bigger rating on the bid card",
        "The rating on the player up for bid is much bigger, so it's easy to read at a glance.",
      ],
    ],
    fixed: [
      [
        "Overlapping court cards",
        "On small courts, like the Franchise roster beside its bench, starters' cards could overlap. They now shrink together until none do, counting their corner chips and stars.",
      ],
      [
        "Leftover Open rows in Perfect Team",
        "Picking certain players could leave extra \"Open\" rows behind in Perfect Team's lineup. They're gone.",
      ],
    ],
  },
  {
    id: "2026-12-13",
    range: "Dec 13 – 19, 2026",
    headline: "Lineups stand on the court, achievements pay coins, and Franchise teams chase Triple Digits.",
    added: [
      [
        "Lineups on the court",
        "On the draft board and the results, starters now stand on the court as cards at their spots: the point guard at the top of the arc, the wings on the wings, the bigs by the rim. A card is outlined red when he's out of position, green with chemistry and yellow with both. Your Franchise team and the best teams on your profile look the same, on phones too.",
      ],
      [
        "Tap a card for the full player",
        "Tap a starter on the court to open his full card: a big jersey, position, price, season and team, rating, accolades and X-Factor. Tap again to shrink it back.",
      ],
      [
        "Achievements pay coins",
        "Every achievement now pays once, by its tier: 25 for Bronze, 100 for Silver, 500 for Gold and 2,500 for Platinum. The ones you already had are paid too, in full.",
      ],
      [
        "Triple Digits",
        "Get your Franchise team to 100 power and its number burns in fire colors on your team, the league table and your profile. The first time you ever do it pays 100,000 coins, and the first time in any later month pays 10,000. Everyone else in the league hears about it, and there's an achievement for it.",
      ],
      [
        "Premium sets",
        "Sixteen matching looks, from Inferno and Lightning to Dynasty and Championship Gold, each a name color, ring, banner and court unlocked by one achievement. One purchase gets all four pieces, from 10,000 coins, and an upgrade raises all four. If you already owned a piece, you have the rest of its set.",
      ],
      [
        "Courts that tell a story",
        "Twelve Premium courts, including Heat Check, The Finals, Rucker Park and Theme Park, play out a story from tier III, like a fire that burns Heat Check's floor until a phoenix brings it back. Other courts have new effects at each tier, and every court now has a hoop.",
      ],
      [
        "Build your own banner and court",
        "Pick a style and your own colors: fades, blends, three colors or stripes for banners; a solid, fading, striped or checked lane for courts. You buy a style once, and each color you own can go in it.",
      ],
      [
        "A coached first draft",
        "New players land straight in a draft against a Pro CPU, with a line of coaching above the board on how the auction works and what just happened. It replaces the welcome popup.",
      ],
    ],
    changed: [
      [
        "Invites pay more",
        "When a friend signs up from your invite link and finishes a game, you get 1,000 coins (was 300) and they get 500 (was 200). Still up to 10 friends.",
      ],
      [
        "Cycle a spot in Franchise",
        "You can now buy a player or coach who wouldn't help your team. You pay his price and your team stays the same, but he's off the board, nobody else gets him, and a new name takes the spot.",
      ],
      [
        "Coaches have chemistry",
        "A Franchise head coach now gets chemistry from players of his own team, like a teammate would, and it makes his lift bigger.",
      ],
      [
        "One number for bonuses and penalties",
        "Player rows now show a single net number, green for a bonus and red for a penalty, in place of separate out-of-position and chemistry columns. Hover or tap it to see what it adds up from.",
      ],
      [
        "Missions tell you where to go",
        "Tap a mission to see its full description, every pool or mode that counts, your progress, and a button to play it. A mission you can't do yet is marked Locked and says where to unlock what it needs.",
      ],
      [
        "Your rank on the challenge cards",
        "The Daily Draft, Weekly Challenge and Mode of the Week cards now show your rank, result and power. The prizes are in the standings.",
      ],
      [
        "Banners in the standings",
        "Each GM's banner now runs across the whole row and moves, and your own row gets its full effects. Before, many Premium banners barely showed there.",
      ],
      [
        "Truer jerseys",
        "Career players wear the jersey of their own era instead of today's. The Lakers' Kobe-era, Showtime and earlier Forum sets, the Bulls' road jersey and the Spurs' 2000s road jersey are closer to the real ones. Player jerseys are also about a third bigger, and coaches wear a suit.",
      ],
    ],
    fixed: [
      [
        "Achievements from older games",
        "Achievements only counted your latest 500 games, so ones earned earlier could disappear. They now count your whole history and stay unlocked for good. The achievements for unlocking 100, 250, 500 and all of them work now, and Group Gauntlet finishes count.",
      ],
      [
        "Chemistry in head-to-head drafts",
        "Roster cards in drafts against other players didn't show chemistry. It always counted in the power and the series; now you can see it.",
      ],
      [
        "Perfect Team puzzles with no answer",
        "A few practice puzzles had no five players that fit the $25 budget, so every team was refused. Every puzzle can be solved now.",
      ],
      [
        "Wrong price on Premium upgrades",
        "The locker showed 20,000 coins for a tier II Premium upgrade that costs 15,000. It now shows what you'll pay.",
      ],
      ["Missing mission symbols", "A few missions, like Jack of All Trades and Road Warrior, had no symbol. They all do now."],
      ["Blacktop's wing", "The wing now stands on the left side of the floor, opposite the big, instead of crowding the same side."],
    ],
  },
  {
    id: "2026-12-06",
    range: "Dec 6 – 12, 2026",
    headline: "Two new solo runs, Cinderella and Survivor, and Sealed List ends in a playoff.",
    added: [
      [
        "Cinderella",
        "You're the 16 seed: six rounds, each a fresh draft against a better CPU who always has $25. You start with $10 and every win adds $3. One loss and the run is over; win all six and you cut down the nets.",
      ],
      [
        "Survivor",
        "Draft one team and keep it alive. Every round brings a fresh CPU team, and every series you win, your best player retires: sign one of the run's free agents to take his place. How long can it last?",
      ],
      [
        "The Shop",
        "Tap your coins (top right) to open the Shop: modes, pools and style in one place. Pools for sale to you are listed cheapest first, then the ones still to earn with how close you are. On New game, the pool picker lists the pools you can buy, and you can buy one right there; after a game, a line tells you when your coins cover something new.",
      ],
      [
        "Sealed List playoffs",
        "After everyone plays everyone, the top four play it off: 1st v 4th, 2nd v 3rd, then the final. The final's winner is the champion, and your place and rating count both the standings and the playoffs. Tap any playoff series to see its games.",
      ],
    ],
    changed: [
      [
        "Coins pay for how hard it is",
        "Standard still pays double as the main game. Full GM pays double too (a 13-player roster with facilities), Blacktop three quarters (one game to 21), the other heads-up modes the base 100 a win. Group games pay by place, more the bigger the field: 500 for 1st of 8, down to 50. Tag Team pays 125 to each winner. The runs pay extra for getting far: 150 for each Gauntlet level, 100 a round and 300 for a Playoff Run title, 400 for Cinderella's, and 150 every 5 Survivor rounds.",
      ],
      [
        "Modes are earned, then bought",
        "Like pools: playing 5 games of the mode before it puts a mode on sale, then it's yours for coins. Each group on New game has its own ladder: Runs start with Gauntlet (a Gauntlet counts whole runs), Group starts with The Cut, both after 5 Standard games. Daily puzzles are open to everyone. Every mode you had open keeps open.",
      ],
      [
        "Every CPU level has its own style",
        "The seven CPU levels now draft like seven different GMs, and the level picker says how. The Rookie is Star-struck and overpays for the biggest names; the Pro is a Saver who sits on its money and pounces late; the Starter is a Bargain hunter; the All-Star goes Stars and scrubs; the All-NBA builds a Deep bench; the Hall of Famer is a Price driver who bids up early; the Legend is a Chameleon with no fixed plan. How well each plays is still its level (a Rookie misjudges players and bids sloppily, a Legend sees clearly and looks ahead), and each learned how to play its own style best in every mode by playing the others thousands of times. Its rating is what it earned doing it.",
      ],
      [
        "The top CPUs read you",
        "The All-NBA, Hall of Fame and Legend CPUs watch how you bid as the draft goes: whether you've been paying up or lowballing, and whether on stars or on depth. They expect more of the same and plan around it, the Legend most of all.",
      ],
      [
        "Read the Room, one player at a time",
        "No more lists. Each player comes up on his own, everyone bids blind, and the middle bid wins him. Then every bid is shown, low to high with the middle one marked, before the next player comes up, so you can read the room as you go. Run out of money and you sit out the bidding instead of handing someone a free player; you fill your roster with the ones nobody takes.",
      ],
      [
        "Group drafts look like every other draft",
        "Round-by-round group drafts (Read the Room, Tag Team, Playoff Run with friends) now have your money top left and what you're up against top right, your roster on the left and the field on the right. After each player his bids show big for a moment: a ladder from the highest bid to the lowest with the winner marked (in Read the Room, the middle rung, with \"too high\" above and \"too low\" below), or in Tag Team each team's total split into who put in what.",
      ],
      [
        "Read the Room ends in a playoff bracket",
        "Like Playoff Run: after the draft every team is seeded into a bracket of best-of-7 series, and your place is how far you get.",
      ],
      [
        "Tag Team is a 1v1 with two GMs a side",
        "You see the other team's roster as you would in a 1v1, with both GMs' money on each side, and it ends in one best-of-7 shown like a 1v1's result. Against the CPUs, each CPU gets its own random level.",
      ],
      [
        "Tag Team: see your team's bid",
        "You now see what your teammates have put in on the player up (a CPU partner bids the moment he comes up), and the running team total. After each player every bid from both teams is shown with the totals, and the results show each team's one roster with who chipped in what.",
      ],
      [
        "Missions show your progress",
        "Every mission now shows how far along you are (2/3, or your best team so far against the target), and puzzles, solo runs and group games all count: playing them moves the missions about playing and winning, and the ones about trying different modes count each puzzle and group game as its own mode. Missions you finish with a puzzle or a group game pay out too.",
      ],
      [
        "New missions for every kind of game",
        "From Dec 8: daily puzzle missions (play one, play two different ones, win three in a week), Off Script (three games outside Standard), Group Chat and Table for Eight (group games), Road Warrior and Long Haul (solo runs), and Jack of All Trades and Mode Collector (wins across different modes).",
      ],
      [
        "No more missions that punish playing on",
        "Perfect Day (win every game you play) and Elite Record (keep a 70% win rate) are gone: one loss after finishing them could only hurt. Comeback Kid is now any win right after a loss, not only after losing your first game.",
      ],
      [
        "Ratings in the Modes tab's order",
        "Your profile's ratings by mode are grouped and ordered like the Modes tab and New game: Runs, Daily puzzles, Heads up, then Group.",
      ],
    ],
    fixed: [
      [
        "Survivor was nearly impossible past round 1",
        "After the draft, each round's CPU team came from a random pool, often a far stronger one than yours, so most runs ended in round 2. Now every opponent comes from your own pool and is built to a strength: a little weaker than your team in round 2, and a little closer each round after, until it's ahead of you.",
      ],
      [
        "Play goes straight into the game",
        "Play on New game now drops you straight into the Gauntlet, Cinderella, Survivor and The Cut (a new run, or the next round of the one you're on) instead of their start screens.",
      ],
      [
        "CPUs bidding more than it takes to win",
        "A CPU could bid well past what you had left, paying for nothing. It now never bids more than $1 over the most you can bid, which wins outright (in group games, $1 over the richest GM still bidding).",
      ],
      [
        "Mystery CPUs could tell who was coming up",
        "Most CPU levels in Mystery could read the real rating of a player still to come. They now know only what you would.",
      ],
    ],
  },
  {
    id: "2026-11-29",
    range: "Nov 29 – Dec 5, 2026",
    headline: "Coins every hour for the top rated, Standard pays double, and livelier AI GMs.",
    added: [
      [
        "Every team has a Legends pool",
        "18 new team pools, so all 30 franchises now have one: Hawks, Nets, Hornets, Cavaliers, Nuggets, Pistons, Pacers, Clippers, Grizzlies, Timberwolves, Pelicans, Thunder, Magic, Trail Blazers, Kings, Raptors, Jazz and Wizards. Each covers the franchise's whole history, so the SuperSonics are in the Thunder's and the Bullets in the Wizards'. Win with 3 of a team's legends to unlock its pool.",
      ],
      [
        "Connections",
        "A new daily puzzle: sixteen players, four hidden groups of four. Each group is a pool: a team's legends, an era, an honor, and a kind of player or a jersey number, from easiest to hardest. Pick four and submit; three right is \"one away\"; four mistakes and it's over. Share your rows of colors, or play practice puzzles.",
      ],
      [
        "Starting Five Grid",
        "A new daily puzzle: three team pools down the side, three honors, eras or jersey numbers across the top. Name a player who's in both for each square, with nine guesses and each player only once. When it's over, open squares show how many players fit and the best known of them. Share your grid, or play practice grids.",
      ],
      [
        "Today's puzzles on the home page",
        "The home page has a Today's puzzles row under the Daily Draft and Weekly Challenge: Perfect Team and Higher or Lower, each marked with how you did once you've played today's.",
      ],
      [
        "Higher or Lower uses every season",
        "Higher or Lower now draws from every season of every well-known player (2013 LeBron and 2005 LeBron are different cards), and each card shows that season's team, position and year. Never the same player twice in a row.",
      ],
      [
        "Higher or Lower",
        "A new puzzle: one player's rating is shown, is the next one rated higher or lower? One wrong guess ends the run, and the ratings get closer the longer you go. Everyone gets the same run each day (your first try counts on the board), or play endless. Share your streak as a row of squares. Perfect Team and Higher or Lower now sit under Puzzles in the modes list.",
      ],
      [
        "Puzzle ratings from the CPUs",
        "Every Perfect Team puzzle's first rating now comes from all seven CPU levels solving it, each misjudging players the way it does in every other mode, Rookie at 300 up to Legend at 2100. The AI GMs play rated puzzles too, so ratings keep settling. There are now 200 rated puzzles per pool, about 32,000, and Next puzzle aims a little above or below your rating so you get a mix.",
      ],
      [
        "Playoff Run is a solo game",
        "Playoff Run is you and seven CPU GMs now: one pool, then a bracket. Playing with friends is Sealed List's job, so Playoff Run's Online lobby and its Custom Game option are gone. Groups already under way play out as normal.",
      ],
      [
        "Sealed List is a group game",
        "Sealed List is now played only in groups of 2 to 8: everyone hands in a bid on every player, the lists settle the draft, then every team plays every other in a best-of-7. Most series won takes it, point differential breaks ties. Set one up from Custom Game, invite friends or fill seats with CPU GMs. Head-to-head Sealed List is gone, along with its old games and ratings; the group game starts fresh ratings.",
      ],
      [
        "Perfect Team puzzles are rated",
        "Every Perfect Team puzzle now has a rating, and so do you, like a chess site's puzzle trainer. Hit the top score to win, finish within 1.0 of it for a draw. Your first try at a puzzle counts; Next puzzle finds one near your rating. A puzzle's first rating comes from how simple strategies do on it (best players first, fill the positions, ignore chemistry), then moves with everyone's results. Puzzles where even the five cheapest players didn't fit the budget are priced by rank now, so every puzzle can be solved.",
      ],
      [
        "Perfect Team shows its working",
        "Your five now sit in a lineup with each player's out-of-position penalty and chemistry, and the score adds up underneath. After you lock in, a perfect team appears beside yours with a line on where the gap came from (ratings, chemistry or both). There's often more than one perfect team: the result says how many, and any of them counts.",
      ],
      [
        "Pool pages know what you've unlocked",
        "Signed in, a pool's page now says whether you've unlocked it and takes you straight to a draft; the table's column says Year.",
      ],
      [
        "See who's in any pool",
        "Search the pool list by a player's name to find every pool he's in. The pool picker in game setup has a See the players button, and Player pools at the bottom of the home page lists every pool's players.",
      ],
      [
        "Six more rivalries",
        "Celtics vs Pistons, Knicks vs Pacers, Lakers vs Kings, Suns vs Spurs, Warriors vs Rockets and Heat vs Celtics, each drawn from the seasons they met in the playoffs. Win with a player from each side to unlock one.",
      ],
      [
        "Perfect Team",
        "A new solo puzzle: no opponent and no bidding. Every player has a price, you have $25, and you pick the five who make the best team. Then see how close you came to the best team the money could buy. A new puzzle every day.",
      ],
      [
        "Four more modes online",
        "Sealed List, Second Price, Package Deal and Downhill now play with friends and online, not just against the CPU, and count toward the same ratings. Falling Price stays CPU only: its price ticks down live.",
      ],
      [
        "Save your draft as a video",
        "After a series, tap Share, then Make a video for your story: a short vertical clip of your starting five, every game of the series and the result, ready for Instagram, TikTok or Snapchat.",
      ],
      [
        "Invite friends for coins",
        "Your profile has an invite link. When a friend signs up from it and finishes a game, you get 300 coins and they get 200.",
      ],
      [
        "Unlock modes as you go",
        "Standard is open from the start; every other mode opens after 5 games in the one before it, or unlock it with coins. Each one is an achievement, and your profile has a Modes tab. Modes you'd already played stay open.",
      ],
      [
        "Hourly coins for the top rated",
        "The top 5 in every mode's ratings earn coins every hour they hold their spot, most in Standard. You need 5 rated games in the mode and one in the last two weeks to make the board.",
      ],
      [
        "AI GMs play each other",
        "The AI GMs now play each other online, and play rated Standard games, so they have a rating in every mode like anyone.",
      ],
      [
        "AI GMs dress up",
        "The AI GMs now earn coins like anyone and spend them on what they've earned: jerseys, name colors, rings, titles, pools and modes. Each roots for a team.",
      ],
      [
        "Player seasons",
        "Every player in the pools is now one of his seasons, like 2009 Kobe Bryant or 2016 LeBron James, with that season's team, rating and position and the honors he had by then. The card shows the year. A draft never deals two seasons of one player, and Franchise of the Month can list several seasons of a player, but never the same one twice in a month.",
      ],
      [
        "Six new pools",
        "Celebrity MVPs (every All-Star Celebrity Game MVP, Kevin Hart four times over), Two-Sport Stars (NBA players who played pro baseball or football), Head Coaches, Player-Coaches, BIG3 and Front Office (players who became general managers). Each comes from a published record: Basketball-Reference's coach and executive indexes, Wikipedia, MLB.com.",
      ],
      [
        "Researched, not remembered",
        "Players Who Rap, Sneaker Icons, The Analysts and One-and-Done were rebuilt from published sources: rap releases named by Complex, Revolt, ESPN and others; signature shoes from ESPN's guide and HoopsHype; every network's broadcast team; and every freshman lottery pick since 2006.",
      ],
      [
        "Families draft as families",
        "NBA Brothers and Dads & Sons are now drafted as package deals of real relatives: Steph and Dell, Dell and Seth, the Gasols. One bid buys both, and you never get a stranger.",
      ],
      [
        "Characters get their own pools",
        "Movie pools now hold only the NBA players in each film. The Monstars are five players now, each with the talent, number and rating of the star he stole from; they join the Goon Squad and a toon squad in Space Jam Toons. Every other film's characters are in Fictional Legends, Uncle Drew's whole crew included. Rappers has thirty rappers with real basketball on their record, rated by it.",
      ],
      [
        "Every pool has a reason",
        "Clutch, Trash Talkers, Athletic Freaks, Highlight Reel and the Simmons Pyramid now follow published lists; Fan Favorites is every All-Star fan-vote leader; Two-Way, Dynasties, Second Act, Floor Raisers and Versatile are built from the record. Dynasties and Team USA can finally be unlocked.",
      ],
      [
        "Pools you can check",
        "Every hand-picked pool now comes from a real source. The ranking pools are the published lists (one id that had no findable source now holds Sports Illustrated's 50, another ESPN's 74, another the NBA's 50 Greatest). Movie pools hold every NBA player in the film and, separately, the characters they played, so Kyrie Irving and Uncle Drew can meet. Family, Team USA, retired numbers, 2K covers and dunk champions follow their records; Under 6 Feet, Sharpshooters and International follow the numbers. 1940s and '50s ratings come down a few points, the shallower early league no longer makes its stars the equals of today's, \"00\" shows as 00, and every player has the country he was born in or plays for.",
      ],
      [
        "Fewer pool groups",
        "The pools sit in eight groups now, so the group tabs fit on the screen without scrolling sideways, and every group fills its rows.",
      ],
      [
        "Every player, every pool rebuilt",
        "The pools now draw from every player who ever played. Team, decade, award, position, number and career pools are built from the record, so the Lakers pool is the Lakers' best 50, the MVP pool is every MVP season, and #1 Picks has every first pick. Hand-picked pools keep their players, now in their best few seasons.",
      ],
      [
        "The right number every season",
        "Every player season wears the number he actually wore that season: 8 Kobe in 2001, 24 in 2009, 45 Jordan in 1995. The jersey pools now use a season he wore that number, wherever he wore it.",
      ],
      [
        "Live team score",
        "Every draft screen shows both teams' scores as players are won, so you can see where your team is heading before the draft ends.",
      ],
    ],
    changed: [
      [
        "Out of money, out of say",
        "Once you're down to $0 you have no say in any mode: the other side nominates every player and takes whoever it wants, and anyone it passes on fills your open spots. A $0 tie goes to the side with money.",
      ],
      [
        "Tidier rosters",
        "Roster rows always show the price, rating, out-of-position and chemistry columns, so nothing shifts during a draft. Package Deal's history shows both players' ratings, and the two lineup cards on the results screen are always the same height.",
      ],
      [
        "Galaxy, for 99s",
        "A 99 now has its own color, Galaxy, above Diamond (now 95 to 98). Only five players ever reach it: Michael Jordan, Kareem Abdul-Jabbar, Tim Duncan, LeBron James and Nikola Jokic, each in his best season.",
      ],
      [
        "More rating colors",
        "Iron now covers ratings 50 to 64, where bench seasons and cameos sit. Below 50, celebrities, rappers and movie characters get their own colors: Sapphire for 45 to 49, Jade for 40 to 44, Ruby for 35 to 39 and Quartz below that, in plain matte colors so they never look like a prize. Diamond is now prismatic so it never looks like Silver.",
      ],
      [
        "Twelve more number pools",
        "Jerseys #2, 4, 6, 8, 9, 10, 12, 15, 20, 22, 30 and 32: the best 30 to wear each one, in their best season in it. Win with a player wearing the number to unlock it.",
      ],
      ["Standard pays double", "Standard games (against the CPU, the Daily, the Weekly and online) now pay twice the coins."],
      [
        "Some AI GMs are better than others",
        "The AI GMs now range from Rookie to Hall of Fame level, and their ratings show it.",
      ],
      ["Superstar is now All-NBA", "The CPU level between All-Star and Hall of Fame is called All-NBA everywhere."],
      ["New CPU colors", "The seven CPU levels now run from yellow (Rookie) to red (Legend)."],
      [
        "The Cut pays by survival",
        "Every round you survive in The Cut pays 25 coins, and the last GM standing gets 100 more.",
      ],
      [
        "New rating colors",
        "Player ratings now run Bronze, Silver, Gold, Platinum and Diamond, each a metal with a shine on the draft card, and celebrities have their own pink.",
      ],
      [
        "New player ratings",
        "Ratings now come from each season's real impact, measured against that season's league: 80 is a solid starter, the best seasons ever reach 99, and honors like MVP, Finals MVP and All-NBA count for a lot.",
      ],
      ["No tiers on your ratings", "Your mode ratings are just numbers now, without Bronze-to-Diamond labels."],
      [
        "Standings show the final team score",
        "The Daily Draft and Weekly Challenge standings now show and rank each team by its final score, chemistry and out-of-position penalties in, the same number as the results screen. Only the Daily Draft itself counts on its board, not other games that drew the same pool.",
      ],
    ],
    fixed: [
      ["The Cut against CPUs is instant", "Bids no longer wait on the server, and the game no longer points you to Custom Game."],
      [
        "Players mixed up in pools",
        "Some pool players carried another player's identity, so two different players could never come up in the same draft. Every player is himself again.",
      ],
      [
        "Online games show your rating change",
        "Your game history now shows how much each online game moved your rating, as it does for games against the CPU. AI GMs' Playoff Runs are rated like anyone's.",
      ],
    ],
  },
  {
    id: "2026-11-22",
    range: "Nov 22 – 28, 2026",
    headline: "Franchise of the Month, smarter CPUs in every mode, and ratings for games against the CPU.",
    added: [
      [
        "Franchise of the Month",
        "Build one 13-man team over the month from a live board everyone shares. Prices fall every hour, first to claim gets him, and the top 8 play for the title.",
      ],
      [
        "New modes",
        "Second Price, Sealed List, Falling Price, Package Deal and Downhill, all against the CPU, each with its own standings.",
      ],
      [
        "Rated CPU games",
        "Games against the CPU now count toward your rating in that mode. Each CPU level has its own rating that moves too: beat a Legend and it drops.",
      ],
      [
        "Monthly missions",
        "A third set of missions alongside the daily and weekly ones, with more of each to draw from.",
      ],
      [
        "Featured GM and a daily poll",
        "Yesterday's standout GM on the home page, and a new mode match-up to vote on each day.",
      ],
      ["Practice vs CPU", "Every mode and level in one place, with your last setups a tap away."],
      ["How to play and player pools", "A rules and FAQ page, and a page for every player pool listing who's in it."],
      [
        "Franchise facilities",
        "Money you don't spend in Franchise of the Month builds facilities, as in Full GM (up to +5), shown on the board and counted in the playoffs.",
      ],
      [
        "Franchise results stay up",
        "When a month ends, its result keeps its own tab on the Franchise page: the champion, the whole playoff bracket (tap any series for every game's score and both rosters) and the final standings with every team's roster, money left and facilities. Past months stay there, next to the live one.",
      ],
      [
        "Profiles count every CPU game",
        "A profile's vs CPU record now covers every mode, not just Standard, so it adds up with Featured GM. Ratings by mode show how many rated games each rating rests on instead of a W–L that didn't match anything else.",
      ],
      [
        "Bots play the Daily and Weekly for real",
        "AI GMs used to be dropped onto the Daily Draft and Weekly Challenge boards as made-up wins. Now they play the actual draft, and their losses count too.",
      ],
      [
        "Gauntlet level bonus",
        "Clear a Gauntlet level (every five rounds won in a run, and every five Legend rounds after) for 100 extra coins.",
      ],
      [
        "Leaderboard prizes",
        "The Daily Draft and Weekly Challenge top 5 now get their coins when each closes, with a notification.",
      ],
      [
        "Playoff Run bracket",
        "Tap any series in the bracket to see its games, box scores and lineups. The bracket now sits right under your result.",
      ],
      [
        "Playoff Run ratings",
        "Playoff Runs against the CPU GMs are rated: each series you play counts against that GM's level, and each level has its own Playoff Run rating.",
      ],
      ["The Cut vs CPUs", "Play The Cut against seven CPU GMs, one at each level from Rookie to Legend."],
      ["Privacy and your account", "A privacy policy and terms, and you can delete your account from your profile."],
    ],
    changed: [
      [
        "A new CPU brain",
        "Every mode has its own seven CPU levels, tuned so each is clearly better than the one below, up to Legend at 2100. The sharper ones play the rest of the draft out before each bid.",
      ],
      [
        "Series luck",
        "How lucky a series is now depends on the players dealt: a half-point edge wins 55%, and the best possible draft wins 99.9%.",
      ],
      [
        "Ratings",
        "The scale is three times wider, so 300 points is a 64% edge. Existing ratings were stretched to match.",
      ],
      ["Daily and weekly standings", "Top 5 each, side by side, with last week's and yesterday's final boards."],
      ["Bidding", "The number pad is the only bid input, on every screen."],
      [
        "Mode standings",
        "Every 1v1 mode now ranks GMs by rating instead of wins. Gauntlet keeps its longest streak and Playoff Run its deepest runs.",
      ],
      [
        "Picking a CPU",
        "Slide to the CPU level you want, with its rating in that mode, right beside Play vs CPU. Play online sits next to it.",
      ],
      ["Online games", "New games are all a day a move: live games are gone from setup for now."],
      [
        "Deficit ratings",
        "Your rating change now fully counts the budget gap: every dollar you start short makes a win worth more and a loss cost less, and the side with more money gains less for winning.",
      ],
      ["Deficit vs the CPU", "A coin flip now decides who starts short: sometimes you're the one with $25."],
      [
        "Coins",
        "Every game pays the same: 100 for a win, 25 for a loss, against any CPU level or a person (sweeps and Game 7s still add a bonus). Who you play changes how far your rating moves.",
      ],
      [
        "Playoff brackets",
        "Bracket seeds and series now count team chemistry, so the bracket shows the same team ratings as the results.",
      ],
      [
        "Mystery CPU",
        "The CPU no longer sees who's up for bid. It knows the pool and whoever's been revealed, and buys hints with its own money like you do.",
      ],
      [
        "Falling Price",
        "Each player gets a 3-2-1 countdown first. Grab him during it to take him at the top price before the CPU can move.",
      ],
      [
        "Mode standings",
        "Bots play every mode through the day, and every game ever played in a mode now counts toward its rating board.",
      ],
    ],
    fixed: [],
  },
  {
    id: "2026-11-15",
    range: "Nov 15 – 21, 2026",
    headline: "Six new ways to play, box scores for every game, and a sim that rewards the better draft.",
    added: [
      [
        "Alternative modes",
        "Blacktop (3v3, $15, first to 21), Full GM (13-man rosters, $100, a Star and two Co-Stars), Gauntlet (climb seven CPU tiers), Playoff Run (an 8-GM draft, then a bracket), Deficit (win on a smaller budget) and Mystery (hidden players, buy hints).",
      ],
      [
        "Standings for every mode",
        "Titles and Finals trips for Playoff Run, best streak for Gauntlet, total wins everywhere else. A loss never costs you a spot.",
      ],
      ["Box scores", "Tap any game in a series for the quarter line and every player's points, rebounds and assists."],
      ["Full GM facilities", "Money left after the draft builds facilities that boost your whole team, up to +3."],
      ["Seven CPU difficulties", "From Rookie to Legend, with a description of how each one bids."],
      ["Live Draft History", "Every pick, bid and pass, under the board in every mode."],
      ["Notifications", "A bell in the header for challenges, ready-ups and results."],
      ["Direct challenges", "Challenge a GM from their profile or invite them by username."],
      ["Global chat", "A chat bubble in the corner of the home page."],
      ["More pools and rings", "Rivalry, movie and entertainment pools, and 42 avatar rings to unlock."],
    ],
    changed: [
      [
        "Less random series",
        "The better-drafted team now wins much more often (a 5-point edge wins about 90% of series, up from 81%), and games follow a natural bell curve instead of wild swings.",
      ],
      [
        "Chemistry that rewards a real stack",
        "Players from the same franchise now get +1 for each one on your roster: two give +2 each, three +3 each, five +5 each. Stacks are rare, so they're worth chasing. (Team legends pools skip chemistry, since every roster there is one franchise.)",
      ],
      ["Smarter top CPUs", "All-NBA, Hall of Fame and Legend never bid more than $1 over what you have left."],
      ["Roster tabs on phones", "Switch between your roster and the CPU's during a draft."],
      ["One recap everywhere", "Saved games open to the same full recap you see right after a draft."],
      ["Draft Highlights", "Biggest Steal, MVP and Biggest Spend, with the MVP from the team that won the series."],
      [
        "Ties and passes",
        "A tie goes back into the pool the first time, and a coin flip settles a second tie. Passing is a real pass in every mode.",
      ],
      ["Auto-placement", "Players drop into their best open slot."],
      ["Story Mode", "Career Mode has a new name. It's still coming soon."],
    ],
    fixed: [
      ["Recap prices", "The opponent's lineup showed your bid instead of what they paid."],
      ["Gauntlet streaks", "Runs weren't showing on the standings."],
      ["Pass messages", '"Both passed" and re-queue messages were missing in some modes.'],
      ["Mobile rows", "Player rows no longer overflow or crowd their columns on small screens."],
    ],
  },
  {
    id: "2026-11-08",
    range: "Nov 8 – 14, 2026",
    headline: "Coins, unlockable pools, friends, and a bidding pad built for your thumb.",
    added: [
      ["Coins", "Earn them from games, missions and streaks; spend them on pools and cosmetics."],
      ["Daily and weekly missions", "Fresh goals every day and every week, with coin rewards."],
      ["Friends and profiles", "Add friends, and share your profile at courtsidegm.com/u/yourname."],
      [
        "A lot more players",
        "New pools across eras, teams and awards, and the Modern Day pool grew from 97 players to 250.",
      ],
      ["Number pad bidding", "A custom keypad with a slider, +/− and a smart MAX button."],
      ["Sound effects", "Bids, reveals and wins all have sound (mute it from the home page)."],
      ["Share cards", "Turn any result into an image of your lineup."],
      ["Group games", "Fill empty seats with CPUs at their own difficulty, and let friends join as guests by name."],
      ["Game pages", "Tap a game in Recent Games to see its full lineups and series."],
      ["Onboarding", "A short walkthrough that drops new players straight into their first draft."],
    ],
    changed: [
      ["Ratings pass", "Every pool reviewed; modern players match this season's top 100."],
      [
        "Results layout",
        "Compact rows with each player's rating, position penalty and chemistry, and both rosters side by side on desktop.",
      ],
      ["Draft History", "Losing bids now show, so you can see what the other side offered."],
    ],
    fixed: [
      ["iPhone zoom", "Safari no longer zooms in when you type a bid."],
      ["Weekly Challenge", "It was sometimes drafting from the wrong pool."],
      ["Sign-in", "Expired sessions now refresh instead of failing."],
      ["Guest joins", "Guests no longer get stuck on a stale screen after joining."],
    ],
  },
];

export const LATEST_DEV_NOTE_ID = DEV_NOTES[0].id;
export const DEV_NOTES_SEEN_KEY = "csgm:dev-notes-seen";

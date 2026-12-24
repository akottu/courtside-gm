// Made by tools/make_video.py from game.json (trailer-standard-highlight-reel-0); edit overrides.json and rerun, not this file.
window.V = {
  no: 5,
  name: "Daily Draft",
  song: "built-to-last",
  tiles: [
    ["New pool", "Every day"],
    ["Same for", "Everyone"],
    ["Your best", "Counts"],
    ["1st place", "1,000 coins", "#fbbf24"],
  ],
  hook: {
    big: "Today's pool",
    size: 240,
    line: "One themed pool, the same for everyone. Midnight, it's gone.",
  },
  show: "sealed",
  budgets: [25, 25],
  rounds: [
    {
      name: "Shaquille O'Neal",
      kind: "won",
      you: "$8",
      them: "$6",
      paid: 8,
      key: true,
      line: "Today's pool: the Highlight Reel. Shaq first, $8.",
    },
    {
      name: "Kobe Bryant",
      kind: "lost",
      you: "$9",
      them: "$13",
      paid: 13,
      key: true,
      line: "They go to $13 for Kobe.",
    },
    {
      name: "Aaron Gordon",
      kind: "steal",
      you: "$2",
      them: "$0",
      paid: 2,
      key: false,
    },
    {
      name: "Scottie Pippen",
      kind: "won",
      you: "$8",
      them: "$4",
      paid: 8,
      key: true,
      line: "Pippen for $8.",
    },
    {
      name: "Baron Davis",
      kind: "steal",
      you: "$3",
      them: "Pass",
      paid: 3,
      key: false,
    },
    {
      name: "Dwight Howard",
      kind: "steal",
      you: "$4",
      them: "Pass",
      paid: 4,
      key: true,
      line: "Dwight for $4. They kept $12.",
    },
  ],
  user: {
    PG: {
      name: "Scottie Pippen",
      bid: 8,
    },
    SG: {
      name: "Baron Davis",
      bid: 3,
    },
    SF: {
      name: "Aaron Gordon",
      bid: 2,
    },
    PF: {
      name: "Dwight Howard",
      bid: 4,
    },
    C: {
      name: "Shaquille O'Neal",
      bid: 8,
    },
  },
  cpu: {
    PG: {
      name: "Kevin Johnson",
      bid: 0,
    },
    SG: {
      name: "Kobe Bryant",
      bid: 13,
    },
    SF: {
      name: "Zach LaVine",
      bid: 0,
    },
    PF: {
      name: "Julius Erving",
      bid: 0,
    },
    C: {
      name: "LeBron James",
      bid: 0,
    },
  },
  power: [91.4, 93.2],
  lineup: {
    header: "Underdogs",
    line: "Everyone drafts this pool today. Your best game goes on the board.",
  },
  series: {
    type: "bo7",
    games: [
      [140, 137],
      [131, 137],
      [135, 134],
      [131, 138],
      [134, 133],
      [129, 135],
      [143, 137],
    ],
    notes: null,
    lead: "3–3. Every game traded.",
  },
  win: {
    title: "You win<br>the series",
    stamp: "4–3",
    line: "On the board. Back tomorrow for a new pool.",
  },
  recap: {
    title: "On today's board",
    tiles: [
      ["Series", "4–3", "Traded wins all seven", true],
      ["Shaq", "$8", "Today's pool", false],
      ["Top 5", "Paid", "1st: 1,000 coins", false],
    ],
  },
  short: {
    hook: "A new pool every day",
    line: "The same for everyone.",
    winLine: "On today's board.",
  },
  cold: {
    round: 1,
    line: "They go to $13 for Kobe.",
    tease: "Same pool for everyone today.",
  },
};

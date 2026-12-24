// Made by tools/make_video.py from game.json (trailer-standard-hall-of-fame-65); edit overrides.json and rerun, not this file.
window.V = {
  no: 12,
  name: "Weekly Challenge",
  song: "built-to-last",
  tiles: [
    ["Stars only", "80+"],
    ["Same CPU", "All week"],
    ["Tries", "Unlimited"],
    ["1st place", "5,000 coins", "#fbbf24"],
  ],
  hook: {
    big: "One draft. All week.",
    size: 200,
    line: "Stars only, the same CPU for everyone. Your best try counts.",
  },
  show: "sealed",
  budgets: [25, 25],
  rounds: [
    {
      name: "Scottie Pippen",
      kind: "lost",
      you: "$7",
      them: "$13",
      paid: 13,
      key: true,
      line: "The All-NBA CPU spends $13 on Pippen.",
    },
    {
      name: "Magic Johnson",
      kind: "lost",
      you: "$7",
      them: "$9",
      paid: 9,
      key: true,
      line: "And $9 on Magic.",
    },
    {
      name: "Artis Gilmore",
      kind: "steal",
      you: "$4",
      them: "Pass",
      paid: 4,
      key: false,
      line: "Artis Gilmore, $4. Nobody else bid.",
    },
    {
      name: "Sidney Moncrief",
      kind: "steal",
      you: "$6",
      them: "Pass",
      paid: 6,
      key: true,
      line: "Sidney Moncrief, $6.",
    },
    {
      name: "Chris Webber",
      kind: "steal",
      you: "$5",
      them: "Pass",
      paid: 5,
      key: false,
    },
    {
      name: "Dave Bing",
      kind: "steal",
      you: "$4",
      them: "Pass",
      paid: 4,
      key: false,
    },
    {
      name: "Gus Johnson",
      kind: "steal",
      you: "$6",
      them: "Pass",
      paid: 6,
      key: false,
      line: "Five players. All $25 spent.",
    },
  ],
  user: {
    PG: {
      name: "Sidney Moncrief",
      bid: 6,
    },
    SG: {
      name: "Dave Bing",
      bid: 4,
    },
    SF: {
      name: "Gus Johnson",
      bid: 6,
    },
    PF: {
      name: "Chris Webber",
      bid: 5,
    },
    C: {
      name: "Artis Gilmore",
      bid: 4,
    },
  },
  cpu: {
    PG: {
      name: "Scottie Pippen",
      bid: 13,
    },
    SG: {
      name: "Carl Braun",
      bid: 0,
    },
    SF: {
      name: "Magic Johnson",
      bid: 9,
    },
    PF: {
      name: "Toni Kukoc",
      bid: 0,
    },
    C: {
      name: "Jerry Lucas",
      bid: 0,
    },
  },
  power: [90.8, 92.2],
  lineup: {
    header: "Underdogs",
    line: "Same pool, same CPU for everyone all week. Your best try counts.",
  },
  series: {
    type: "bo7",
    games: [
      [139, 128],
      [142, 143],
      [133, 139],
      [137, 133],
      [141, 132],
      [128, 140],
      [136, 133],
    ],
    notes: null,
  },
  win: {
    title: "You win<br>the series",
    stamp: "4–3",
    line: "No stars bought. Series won.",
  },
  recap: {
    title: "Spread it out",
    tiles: [
      ["Series", "4–3", "Seven games", true],
      ["They spent", "$22", "On Pippen and Magic", false],
      ["Top 5", "Paid", "1st: 5,000 coins", false],
    ],
  },
  short: {
    hook: "One draft. All week.",
    line: "Stars only. Best try counts.",
    winLine: "No stars bought. Series won.",
  },
  cold: {
    round: 0,
    line: "The All-NBA CPU spends $13 on Pippen.",
    tease: "One draft. All week.",
  },
};

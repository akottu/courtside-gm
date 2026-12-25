// Made by tools/make_video.py from game.json (trailer-downhill-finals-mvps-39); edit overrides.json and rerun, not this file.
window.V = {
  no: 26,
  name: "Downhill",
  song: "dreaming-on",
  tiles: [
    ["Every bid", "Lower", "#f87171"],
    ["Than your", "Last one"],
    ["Budget", "$25"],
    ["Series", "Best of 7"],
  ],
  hook: {
    big: "Only downhill",
    size: 220,
    line: "Every bid has to be lower than your last one. Spend big early, or wait.",
  },
  show: "sealed",
  budgets: [25, 25],
  rounds: [
    {
      name: "Shai Gilgeous-Alexander",
      kind: "lost",
      you: "$7",
      them: "$13",
      paid: 13,
      key: true,
      line: "They go $13 on Shai. Your $7 sets the ceiling.",
    },
    {
      name: "Tim Duncan",
      kind: "won",
      you: "$6",
      them: "$1",
      paid: 6,
      key: false,
      line: "Duncan. For $6.",
    },
    {
      name: "Stephen Curry",
      kind: "steal",
      you: "$5",
      them: "Pass",
      paid: 5,
      key: true,
      line: "Curry, and they didn't even bid.",
    },
    {
      name: "Hakeem Olajuwon",
      kind: "steal",
      you: "$4",
      them: "Pass",
      paid: 4,
      key: true,
      line: "Hakeem for $4.",
    },
    {
      name: "Michael Jordan",
      kind: "steal",
      you: "$3",
      them: "Pass",
      paid: 3,
      key: true,
      line: "Jordan for $3. They pass.",
    },
    {
      name: "Magic Johnson",
      kind: "steal",
      you: "$2",
      them: "Pass",
      paid: 2,
      key: true,
      line: "Magic for $2. Every bid a dollar lower.",
    },
  ],
  user: {
    PG: {
      name: "Stephen Curry",
      bid: 5,
    },
    SG: {
      name: "Michael Jordan",
      bid: 3,
    },
    SF: {
      name: "Magic Johnson",
      bid: 2,
    },
    PF: {
      name: "Tim Duncan",
      bid: 6,
    },
    C: {
      name: "Hakeem Olajuwon",
      bid: 4,
    },
  },
  cpu: {
    PG: {
      name: "LeBron James",
      bid: 0,
    },
    SG: {
      name: "Shai Gilgeous-Alexander",
      bid: 13,
    },
    SF: {
      name: "Rick Barry",
      bid: 0,
    },
    PF: {
      name: "Wes Unseld",
      bid: 0,
    },
    C: {
      name: "Giannis Antetokounmpo",
      bid: 0,
    },
  },
  power: [96.4, 96],
  lineup: {
    header: "7, 6, 5, 4, 3, 2",
    line: "Duncan, Curry, Hakeem, Jordan, Magic. $20 for all five.",
  },
  series: {
    type: "bo7",
    games: [
      [141, 148],
      [139, 134],
      [135, 134],
      [136, 135],
      [135, 136],
      [135, 141],
      [145, 137],
    ],
    notes: null,
    lead: "Up 3–1. Then 3–3.",
  },
  win: {
    title: "You win<br>the series",
    stamp: "4–3",
    line: "Every bid lower. Game 7 anyway.",
  },
  recap: {
    title: "Down the stairs",
    tiles: [
      ["Series", "4–3", "Won Game 7", true],
      ["Jordan", "$3", "Your fifth bid", false],
      ["Their Shai", "$13", "Half their budget", false],
    ],
  },
  short: {
    hook: "Only downhill",
    line: "Every bid lower than your last.",
    winLine: "Seven, six, five, four, three, two.",
  },
  cold: {
    round: 4,
    line: "Jordan for $3.",
    tease: "Every bid lower than your last.",
  },
};

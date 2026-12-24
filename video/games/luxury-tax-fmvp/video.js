// Made by tools/make_video.py from game.json (trailer-luxury-tax-finals-mvps-79); edit overrides.json and rerun, not this file.
window.V = {
  no: 23,
  name: "Luxury Tax",
  song: "not-a-christmas-song",
  tiles: [
    ["Spend to", "$50"],
    ["Past $25", "Taxed", "#f87171"],
    ["Tax", "Costs power"],
    ["Series", "Best of 7"],
  ],
  hook: {
    big: "Spend past the cap",
    size: 200,
    line: "Go up to $50. Every dollar over $25 costs power.",
  },
  show: "sealed",
  budgets: [50, 50],
  rounds: [
    {
      name: "Magic Johnson",
      kind: "lost",
      you: "$10",
      them: "$25",
      paid: 25,
      key: true,
      line: "They spend $25 on Magic. All of it, on one player.",
    },
    {
      name: "James Worthy",
      kind: "steal",
      you: "$5",
      them: "Pass",
      paid: 5,
      key: false,
    },
    {
      name: "Kawhi Leonard",
      kind: "steal",
      you: "$8",
      them: "Pass",
      paid: 8,
      key: true,
      line: "Kawhi for $8.",
    },
    {
      name: "Shaquille O'Neal",
      kind: "steal",
      you: "$14",
      them: "$0",
      paid: 14,
      key: true,
      line: "Shaq for $14. Past the $25 line now.",
    },
    {
      name: "Shai Gilgeous-Alexander",
      kind: "steal",
      you: "$4",
      them: "Pass",
      paid: 4,
      key: true,
      line: "SGA for $4.",
    },
    {
      name: "Jaylen Brown",
      kind: "steal",
      you: "$0",
      them: "Pass",
      paid: 0,
      key: false,
    },
  ],
  user: {
    PG: {
      name: "Shai Gilgeous-Alexander",
      bid: 4,
    },
    SG: {
      name: "Kawhi Leonard",
      bid: 8,
    },
    SF: {
      name: "Jaylen Brown",
      bid: 0,
    },
    PF: {
      name: "James Worthy",
      bid: 5,
    },
    C: {
      name: "Shaquille O'Neal",
      bid: 14,
    },
  },
  cpu: {
    PG: {
      name: "Jalen Brunson",
      bid: 0,
    },
    SG: {
      name: "Dwyane Wade",
      bid: 0,
    },
    SF: {
      name: "Magic Johnson",
      bid: 25,
    },
    PF: {
      name: "LeBron James",
      bid: 0,
    },
    C: {
      name: "Giannis Antetokounmpo",
      bid: 0,
    },
  },
  power: [95.1, 97.2],
  lineup: {
    header: "Underdogs",
    line: "You spent $31: $6 over the line, −0.5 power. They kept theirs under.",
  },
  series: {
    type: "bo7",
    games: [
      [141, 146],
      [142, 134],
      [133, 131],
      [133, 144],
      [134, 133],
      [129, 138],
      [138, 135],
    ],
    notes: null,
  },
  win: {
    title: "You win<br>the series",
    stamp: "4–3",
    line: "Paid the tax. Took Game 7.",
  },
  recap: {
    title: "Worth the tax",
    tiles: [
      ["Series", "4–3", "Seven games", true],
      ["You spent", "$31", "Tax: −0.5 power", false],
      ["Magic", "$25", "Their whole budget", false],
    ],
  },
  short: {
    hook: "Spend past the cap",
    line: "Every dollar over $25 costs power.",
    winLine: "Paid the tax. Won the series.",
  },
  cold: {
    round: 0,
    line: "They spend all $25 on Magic.",
    tease: "Go past $25 and pay in power.",
  },
};

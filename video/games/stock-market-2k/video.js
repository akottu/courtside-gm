// Made by tools/make_video.py from game.json (trailer-stock-market-2k-covers-201); edit overrides.json and rerun, not this file.
window.V = {
  no: 33,
  name: "Stock Market",
  song: "changing",
  tiles: [
    ["Ratings", "Move", "#34d399"],
    ["After", "Every sale"],
    ["Budget", "$25"],
    ["Series", "Closing ratings"],
  ],
  hook: {
    big: "Buy low. Close high.",
    size: 200,
    line: "After every sale, ratings move. The series plays the closing bell.",
  },
  show: "sealed",
  budgets: [25, 25],
  rounds: [
    {
      name: "Giannis Antetokounmpo",
      kind: "won",
      you: "$9",
      them: "$5",
      paid: 9,
      ticks: [
        {
          name: "Devin Booker",
          delta: -1,
          rating: 89,
        },
        {
          name: "Vince Carter",
          delta: 3,
          rating: 94,
        },
      ],
      key: true,
      line: "Giannis, $9. Then the market moves.",
    },
    {
      name: "James Harden",
      kind: "lost",
      you: "$5",
      them: "$6",
      paid: 6,
      ticks: [
        {
          name: "Giannis Antetokounmpo",
          delta: 0,
          rating: 99,
        },
        {
          name: "James Harden",
          delta: -3,
          rating: 92,
        },
      ],
      key: false,
      line: "They buy Harden at 95. Watch him.",
    },
    {
      name: "Dwyane Wade",
      kind: "won",
      you: "$8",
      them: "$4",
      paid: 8,
      ticks: [
        {
          name: "Kevin Durant",
          delta: -3,
          rating: 92,
        },
        {
          name: "Devin Booker",
          delta: 1,
          rating: 90,
        },
      ],
      key: true,
      line: "Wade for $8.",
    },
    {
      name: "Devin Booker",
      kind: "steal",
      you: "$2",
      them: "$0",
      paid: 2,
      ticks: [
        {
          name: "Zion Williamson",
          delta: -3,
          rating: 85,
        },
        {
          name: "Paul George",
          delta: 2,
          rating: 94,
        },
      ],
      key: false,
    },
    {
      name: "Shaquille O'Neal",
      kind: "tie",
      you: "$5",
      them: "$5",
      paid: 0,
      key: true,
      line: "Tied: Shaq goes back in the pool.",
    },
    {
      name: "Paul George",
      kind: "lost",
      you: "$3",
      them: "$5",
      paid: 5,
      ticks: [
        {
          name: "James Harden",
          delta: -2,
          rating: 90,
        },
        {
          name: "Dwyane Wade",
          delta: 1,
          rating: 97,
        },
      ],
      key: false,
    },
    {
      name: "Zion Williamson",
      kind: "steal",
      you: "$2",
      them: "Pass",
      paid: 2,
      ticks: [
        {
          name: "Paul George",
          delta: 1,
          rating: 95,
        },
        {
          name: "Shaquille O'Neal",
          delta: 0,
          rating: 99,
        },
      ],
      key: false,
    },
    {
      name: "Vince Carter",
      kind: "steal",
      you: "$4",
      them: "$0",
      paid: 4,
      ticks: [
        {
          name: "Paul George",
          delta: 1,
          rating: 96,
        },
        {
          name: "James Harden",
          delta: -2,
          rating: 88,
        },
      ],
      key: true,
      line: "Vince Carter climbed to 94. You buy him for $4.",
    },
  ],
  user: {
    PG: {
      name: "Dwyane Wade",
      bid: 8,
      rating: 97,
    },
    SG: {
      name: "Vince Carter",
      bid: 4,
      rating: 94,
    },
    SF: {
      name: "Devin Booker",
      bid: 2,
      rating: 90,
    },
    PF: {
      name: "Zion Williamson",
      bid: 2,
      rating: 85,
    },
    C: {
      name: "Giannis Antetokounmpo",
      bid: 9,
      rating: 99,
    },
  },
  cpu: {
    PG: {
      name: "James Harden",
      bid: 6,
      rating: 88,
    },
    SG: {
      name: "Paul George",
      bid: 5,
      rating: 96,
    },
    SF: {
      name: "Larry Bird",
      bid: 0,
      rating: 98,
    },
    PF: {
      name: "Kevin Durant",
      bid: 0,
      rating: 92,
    },
    C: {
      name: "Shaquille O'Neal",
      bid: 0,
      rating: 99,
    },
  },
  power: [93, 94.6],
  lineup: {
    header: "The closing bell",
    line: "Harden: bought at 95, closed at 88. Wade closed at 97.",
  },
  series: {
    type: "bo7",
    games: [
      [146, 132],
      [133, 134],
      [140, 141],
      [128, 134],
      [133, 131],
      [137, 133],
      [139, 138],
    ],
    notes: null,
    lead: "Down 1–3. Now 3–3.",
  },
  win: {
    title: "You win<br>the series",
    stamp: "4–3",
    line: "Bought low. Closed high. Won the last three.",
  },
  recap: {
    title: "Closed high",
    tiles: [
      ["Series", "4–3", "From 1–3 down", true],
      ["Harden", "95 → 88", "Their buy", false],
      ["Wade", "96 → 97", "Yours", false],
    ],
  },
  short: {
    hook: "Ratings move",
    line: "After every sale. The series plays the close.",
    winLine: "From 1–3 down.",
  },
  cold: {
    round: 1,
    line: "They buy Harden at 95.",
    tease: "He closes at 88.",
  },
};

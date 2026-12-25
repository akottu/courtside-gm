// Made by tools/make_video.py from game.json (trailer-locker-room-nba-75-135); edit overrides.json and rerun, not this file.
window.V = {
  no: 30,
  name: "Locker Room",
  song: "something-you-could-never-own",
  tiles: [
    ["Duos, rings", "Add power", "#34d399"],
    ["Rivals, eras", "Add power"],
    ["Too many stars", "Cost it", "#f87171"],
    ["Series", "Best of 7"],
  ],
  hook: {
    big: "Chemistry counts",
    size: 200,
    line: "Duos, rivals, rings and bargains add power. Too many stars cost it.",
  },
  show: "sealed",
  budgets: [25, 25],
  rounds: [
    {
      name: "Kevin Durant",
      kind: "won",
      you: "$7",
      them: "$4",
      paid: 7,
      tags: [],
      key: false,
    },
    {
      name: "David Robinson",
      kind: "lost",
      you: "$5",
      them: "$8",
      paid: 8,
      tags: [],
      key: false,
    },
    {
      name: "Kevin McHale",
      kind: "tie",
      you: "$5",
      them: "$5",
      paid: 0,
      key: false,
    },
    {
      name: "Dwyane Wade",
      kind: "lost",
      you: "$9",
      them: "$12",
      paid: 12,
      tags: [
        {
          text: "Clutch +0.5",
          good: true,
        },
      ],
      key: true,
      line: "They pay $12 for Wade. A Finals MVP: clutch.",
    },
    {
      name: "Dirk Nowitzki",
      kind: "won",
      you: "$8",
      them: "$2",
      paid: 8,
      tags: [
        {
          text: "Clutch +0.5",
          good: true,
        },
      ],
      key: true,
      line: "Dirk for $8. Another Finals MVP.",
    },
    {
      name: "Nate Archibald",
      kind: "steal",
      you: "$3",
      them: "Pass",
      paid: 3,
      tags: [],
      key: false,
    },
    {
      name: "Bill Walton",
      kind: "won",
      you: "$4",
      them: "$2",
      paid: 4,
      tags: [],
      key: false,
      line: "Walton. For $4.",
    },
    {
      name: "Michael Jordan",
      kind: "won",
      you: "$3",
      them: "$2",
      paid: 3,
      tags: [
        {
          text: "True five +0.8",
          good: true,
        },
        {
          text: "Ring culture +0.8",
          good: true,
        },
        {
          text: "Too many cooks −1.0",
          good: false,
        },
      ],
      key: true,
      line: "Jordan for $3. A true five. And too many stars.",
    },
  ],
  user: {
    PG: {
      name: "Nate Archibald",
      bid: 3,
    },
    SG: {
      name: "Michael Jordan",
      bid: 3,
    },
    SF: {
      name: "Kevin Durant",
      bid: 7,
    },
    PF: {
      name: "Dirk Nowitzki",
      bid: 8,
    },
    C: {
      name: "Bill Walton",
      bid: 4,
    },
  },
  cpu: {
    PG: {
      name: "Walt Frazier",
      bid: 0,
    },
    SG: {
      name: "Dwyane Wade",
      bid: 12,
    },
    SF: {
      name: "Charles Barkley",
      bid: 0,
    },
    PF: {
      name: "Kevin McHale",
      bid: 0,
    },
    C: {
      name: "David Robinson",
      bid: 8,
    },
  },
  power: [96.9, 94.7],
  lineup: {
    header: "Chemistry +1.9 vs +1.3",
    line: "A true five, three rings, two bargains. And one star too many.",
  },
  series: {
    type: "bo7",
    games: [
      [149, 139],
      [137, 139],
      [140, 145],
      [128, 144],
      [146, 142],
      [135, 130],
      [145, 137],
    ],
    notes: null,
    lead: "Down 1–3. Won the last three.",
  },
  win: {
    title: "You win<br>the series",
    stamp: "4–3",
    line: "Too many stars. Won anyway.",
  },
  recap: {
    title: "Chemistry counts",
    tiles: [
      ["Series", "4–3", "From 1–3 down", true],
      ["Jordan", "$3", "And too many cooks", false],
      ["Chemistry", "+1.9", "Theirs +1.3", false],
    ],
  },
  short: {
    hook: "Chemistry counts",
    line: "Duos, rings and bargains add power. Too many stars cost it.",
    winLine: "One star too many. Won anyway.",
  },
  cold: {
    round: 7,
    line: "Jordan for $3.",
    tease: "Then: one star too many.",
  },
};

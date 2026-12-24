// Made by tools/make_video.py from game.json (trailer-bidding-war-nba-75-142); edit overrides.json and rerun, not this file.
window.V = {
  no: 11,
  name: "Bidding War",
  song: "retribution",
  tiles: [
    ["Bids", "Open"],
    ["Raises", "$1 at a time"],
    ["Budget", "$25"],
    ["Series", "Best of 7"],
  ],
  hook: {
    big: "No blind bids",
    size: 220,
    line: "Raise a dollar at a time until someone blinks.",
  },
  show: "rising",
  budgets: [25, 25],
  rounds: [
    {
      name: "Larry Bird",
      kind: "won",
      you: "$7",
      them: "$6",
      paid: 7,
      steps: [
        {
          side: "you",
          price: 1,
        },
        {
          side: "them",
          price: 2,
        },
        {
          side: "you",
          price: 3,
        },
        {
          side: "them",
          price: 4,
        },
        {
          side: "you",
          price: 5,
        },
        {
          side: "them",
          price: 6,
        },
        {
          side: "you",
          price: 7,
        },
      ],
      key: true,
      line: "Bird. Seven raises in, they blink.",
    },
    {
      name: "Earl Monroe",
      kind: "steal",
      you: "$1",
      them: "Pass",
      paid: 1,
      steps: [
        {
          side: "you",
          price: 1,
        },
      ],
      key: false,
    },
    {
      name: "Moses Malone",
      kind: "lost",
      you: "$9",
      them: "$10",
      paid: 10,
      steps: [
        {
          side: "you",
          price: 1,
        },
        {
          side: "them",
          price: 2,
        },
        {
          side: "you",
          price: 3,
        },
        {
          side: "them",
          price: 4,
        },
        {
          side: "you",
          price: 5,
        },
        {
          side: "them",
          price: 6,
        },
        {
          side: "you",
          price: 7,
        },
        {
          side: "them",
          price: 8,
        },
        {
          side: "you",
          price: 9,
        },
        {
          side: "them",
          price: 10,
        },
      ],
      key: true,
      line: "They go to $10 for Moses.",
    },
    {
      name: "Bill Russell",
      kind: "won",
      you: "$4",
      them: "$3",
      paid: 4,
      steps: [
        {
          side: "them",
          price: 1,
        },
        {
          side: "you",
          price: 2,
        },
        {
          side: "them",
          price: 3,
        },
        {
          side: "you",
          price: 4,
        },
      ],
      key: true,
      line: "Bill Russell for $4.",
    },
    {
      name: "Stephen Curry",
      kind: "steal",
      you: "$1",
      them: "Pass",
      paid: 1,
      steps: [
        {
          side: "you",
          price: 1,
        },
      ],
      key: true,
      line: "Steph Curry. For one dollar. They never raised.",
    },
    {
      name: "Allen Iverson",
      kind: "lost",
      you: "$12",
      them: "$13",
      paid: 13,
      steps: [
        {
          side: "them",
          price: 1,
        },
        {
          side: "you",
          price: 2,
        },
        {
          side: "them",
          price: 3,
        },
        {
          side: "you",
          price: 4,
        },
        {
          side: "them",
          price: 5,
        },
        {
          side: "you",
          price: 6,
        },
        {
          side: "them",
          price: 7,
        },
        {
          side: "you",
          price: 8,
        },
        {
          side: "them",
          price: 9,
        },
        {
          side: "you",
          price: 10,
        },
        {
          side: "them",
          price: 11,
        },
        {
          side: "you",
          price: 12,
        },
        {
          side: "them",
          price: 13,
        },
      ],
      key: true,
      line: "Thirteen raises. They take Iverson at $13.",
    },
    {
      name: "Dolph Schayes",
      kind: "steal",
      you: "$1",
      them: "Pass",
      paid: 1,
      steps: [
        {
          side: "you",
          price: 1,
        },
      ],
      key: false,
    },
  ],
  user: {
    PG: {
      name: "Stephen Curry",
      bid: 1,
    },
    SG: {
      name: "Earl Monroe",
      bid: 1,
    },
    SF: {
      name: "Larry Bird",
      bid: 7,
    },
    PF: {
      name: "Dolph Schayes",
      bid: 1,
    },
    C: {
      name: "Bill Russell",
      bid: 4,
    },
  },
  cpu: {
    PG: {
      name: "Gary Payton",
      bid: 0,
    },
    SG: {
      name: "Allen Iverson",
      bid: 13,
    },
    SF: {
      name: "Rick Barry",
      bid: 0,
    },
    PF: {
      name: "Kevin McHale",
      bid: 0,
    },
    C: {
      name: "Moses Malone",
      bid: 10,
    },
  },
  power: [95, 95.4],
  lineup: {
    header: "Underdogs by a hair",
    line: "Bird, Russell, Curry. And $11 left over.",
  },
  series: {
    type: "bo7",
    games: [
      [128, 147],
      [132, 136],
      [148, 141],
      [134, 139],
      [139, 132],
      [139, 135],
      [135, 134],
    ],
    notes: null,
    lead: "Down 0–2. Down 1–3. Now 3–3.",
  },
  win: {
    title: "You win<br>the series",
    stamp: "4–3",
    line: "Down 1–3. Won the last three.",
  },
  recap: {
    title: "Never blinked",
    tiles: [
      ["Series", "4–3", "From 1–3 down", true],
      ["Steph Curry", "$1", "They never raised", false],
      ["Iverson", "$13", "What they paid", false],
    ],
  },
  short: {
    hook: "No blind bids",
    line: "Raise a dollar at a time.",
    winLine: "From 1–3 down.",
  },
  cold: {
    round: 4,
    line: "Steph Curry. One dollar. They never raised.",
    tease: "Then: down 1–3.",
  },
};

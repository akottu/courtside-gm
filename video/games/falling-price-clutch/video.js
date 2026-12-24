// Made by tools/make_video.py from game.json (trailer-falling-price-clutch-10); edit overrides.json and rerun, not this file.
window.V = {
  no: 19,
  name: "Falling Price",
  song: "losing-my-mind",
  tiles: [
    ["Price", "Ticks down"],
    ["First grab", "Wins him"],
    ["Budget", "$25"],
    ["Series", "Best of 7"],
  ],
  hook: {
    big: "The price is falling",
    size: 180,
    line: "First to grab him gets him. Wait too long and he's gone.",
  },
  show: "falling",
  budgets: [25, 25],
  rounds: [
    {
      name: "LeBron James",
      kind: "lost",
      you: "Pass",
      them: "$15",
      paid: 15,
      open: 15,
      steps: [
        {
          side: null,
          price: 15,
        },
      ],
      key: true,
      line: "They grab LeBron at $15. The price never moved.",
    },
    {
      name: "Reggie Miller",
      kind: "won",
      you: "$5",
      them: "Pass",
      paid: 5,
      open: 15,
      steps: [
        {
          side: null,
          price: 15,
        },
        {
          side: null,
          price: 14,
        },
        {
          side: null,
          price: 13,
        },
        {
          side: null,
          price: 12,
        },
        {
          side: null,
          price: 11,
        },
        {
          side: null,
          price: 10,
        },
        {
          side: null,
          price: 9,
        },
        {
          side: null,
          price: 8,
        },
        {
          side: null,
          price: 7,
        },
        {
          side: null,
          price: 6,
        },
        {
          side: null,
          price: 5,
        },
      ],
      key: false,
    },
    {
      name: "Shaquille O'Neal",
      kind: "won",
      you: "$8",
      them: "Pass",
      paid: 8,
      open: 15,
      steps: [
        {
          side: null,
          price: 15,
        },
        {
          side: null,
          price: 14,
        },
        {
          side: null,
          price: 13,
        },
        {
          side: null,
          price: 12,
        },
        {
          side: null,
          price: 11,
        },
        {
          side: null,
          price: 10,
        },
        {
          side: null,
          price: 9,
        },
        {
          side: null,
          price: 8,
        },
      ],
      key: true,
      line: "Shaq, at $8. You grab first.",
    },
    {
      name: "Chauncey Billups",
      kind: "won",
      you: "$4",
      them: "Pass",
      paid: 4,
      open: 12,
      steps: [
        {
          side: null,
          price: 12,
        },
        {
          side: null,
          price: 11,
        },
        {
          side: null,
          price: 10,
        },
        {
          side: null,
          price: 9,
        },
        {
          side: null,
          price: 8,
        },
        {
          side: null,
          price: 7,
        },
        {
          side: null,
          price: 6,
        },
        {
          side: null,
          price: 5,
        },
        {
          side: null,
          price: 4,
        },
      ],
      key: false,
    },
    {
      name: "Kareem Abdul-Jabbar",
      kind: "won",
      you: "$8",
      them: "Pass",
      paid: 8,
      open: 10,
      steps: [
        {
          side: null,
          price: 10,
        },
        {
          side: null,
          price: 9,
        },
        {
          side: null,
          price: 8,
        },
      ],
      key: true,
      line: "Kareem at $8.",
    },
    {
      name: "Kevin Durant",
      kind: "steal",
      you: "$0",
      them: "Pass",
      paid: 0,
      open: 10,
      steps: [
        {
          side: null,
          price: 10,
        },
        {
          side: null,
          price: 9,
        },
        {
          side: null,
          price: 8,
        },
        {
          side: null,
          price: 7,
        },
        {
          side: null,
          price: 6,
        },
        {
          side: null,
          price: 5,
        },
        {
          side: null,
          price: 4,
        },
        {
          side: null,
          price: 3,
        },
        {
          side: null,
          price: 2,
        },
        {
          side: null,
          price: 1,
        },
        {
          side: null,
          price: 0,
        },
      ],
      key: true,
      line: "Durant falls all the way to $0.",
    },
  ],
  user: {
    PG: {
      name: "Chauncey Billups",
      bid: 4,
    },
    SG: {
      name: "Reggie Miller",
      bid: 5,
    },
    SF: {
      name: "Kevin Durant",
      bid: 0,
    },
    PF: {
      name: "Kareem Abdul-Jabbar",
      bid: 8,
    },
    C: {
      name: "Shaquille O'Neal",
      bid: 8,
    },
  },
  cpu: {
    PG: {
      name: "Stephen Curry",
      bid: 0,
    },
    SG: {
      name: "Sam Jones",
      bid: 0,
    },
    SF: {
      name: "Paul Pierce",
      bid: 0,
    },
    PF: {
      name: "LeBron James",
      bid: 15,
    },
    C: {
      name: "Dirk Nowitzki",
      bid: 0,
    },
  },
  power: [95, 96],
  lineup: {
    header: "Underdogs",
    line: "Shaq, Kareem, Durant, Reggie, Billups. Every dollar spent.",
  },
  series: {
    type: "bo7",
    games: [
      [139, 138],
      [138, 142],
      [138, 144],
      [141, 140],
      [132, 140],
      [140, 139],
      [142, 138],
    ],
    notes: null,
    lead: "Down 2–3. Now 3–3.",
  },
  win: {
    title: "You win<br>the series",
    stamp: "4–3",
    line: "Durant, for nothing. A ring anyway.",
  },
  recap: {
    title: "Waited for it",
    tiles: [
      ["Series", "4–3", "From 2–3 down", true],
      ["Durant", "$0", "Fell all the way", false],
      ["LeBron", "$15", "They couldn't wait", false],
    ],
  },
  short: {
    hook: "The price is falling",
    line: "First to grab him gets him.",
    winLine: "Durant for $0. Series won.",
  },
  cold: {
    round: 5,
    line: "Durant falls all the way to $0.",
    tease: "Wait too long and he's gone.",
  },
};

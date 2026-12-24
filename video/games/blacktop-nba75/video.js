// Made by tools/make_video.py from game.json (trailer-blacktop-nba-75-261); edit overrides.json and rerun, not this file.
window.SLOT_XY = { B: [250, 128], W: [110, 290], G: [390, 290] };
window.V = {
  no: 3,
  name: "Blacktop",
  song: "what-you-gonna-be",
  tiles: [
    ["Teams", "3 on 3"],
    ["Budget", "$15 each"],
    ["Pool", "6 players"],
    ["Game", "To 21"],
  ],
  hook: {
    big: "3 on 3",
    line: "$15 each. Six players. One game to 21.",
  },
  show: "sealed",
  budgets: [15, 15],
  rounds: [
    {
      name: "Magic Johnson",
      kind: "won",
      you: "$9",
      them: "$8",
      paid: 9,
      key: true,
      line: "Magic, by one dollar.",
    },
    {
      name: "David Robinson",
      kind: "lost",
      you: "$4",
      them: "$7",
      paid: 7,
      key: false,
      line: "They take the Admiral for $7.",
    },
    {
      name: "LeBron James",
      kind: "steal",
      you: "$6",
      them: "$0",
      paid: 6,
      key: true,
      line: "LeBron for $6. They didn't bid.",
    },
    {
      name: "Karl Malone",
      kind: "steal",
      you: "$0",
      them: "Pass",
      paid: 0,
      key: true,
      line: "The Mailman, free. Kobe and AD go to them.",
    },
  ],
  user: {
    G: {
      name: "Magic Johnson",
      bid: 9,
    },
    W: {
      name: "LeBron James",
      bid: 6,
    },
    B: {
      name: "Karl Malone",
      bid: 0,
    },
  },
  cpu: {
    G: {
      name: "Kobe Bryant",
      bid: 0,
    },
    W: {
      name: "Anthony Davis",
      bid: 0,
    },
    B: {
      name: "David Robinson",
      bid: 7,
    },
  },
  power: [96.7, 97],
  lineup: {
    header: "Underdogs by a hair",
    line: "You spent all $15. They kept $8.",
  },
  series: {
    type: "to21",
    games: [[21, 20]],
    notes: null,
    title: "One game to 21",
    point: "20–20. Next bucket wins.",
  },
  win: {
    title: "You win",
    stamp: "21–20",
    line: "Magic, LeBron, the Mailman. Twenty-one to twenty.",
  },
  recap: {
    title: "Won by one",
    tiles: [
      ["Final", "21–20", "One game to 21", true],
      ["Magic", "$9", "Won by $1", false],
      ["LeBron", "$6", "Nobody else bid", false],
    ],
  },
  pool: ["Magic Johnson", "LeBron James", "Karl Malone", "Kobe Bryant", "Anthony Davis", "David Robinson"],
  poolTitle: "Six players. Three each.",
  poolLine: "$15 to spend. Nobody gets them all.",
  posNames: {
    G: "Guard",
    W: "Wing",
    B: "Big",
  },
  interludes: [
    {
      after: 0,
      a: "$6 left. Two spots.",
      b: "They haven't spent a dollar.",
      bStyle: "color:#f87171",
    },
    {
      after: 1,
      a: "LeBron is next.",
      b: "Nobody else can afford him.",
      aStyle: "color:#fbbf24",
    },
  ],
  short: {
    hook: "3 on 3",
    line: "$15 each. One game to 21.",
    winLine: "Magic, LeBron, the Mailman.",
  },
  cold: {
    round: 0,
    line: "Magic, by one dollar.",
    tease: "Then one game to 21.",
  },
};

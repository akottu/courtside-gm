// Perfect Team (puzzle): the daily board of Dec 26, 2026 (spacing era, 15 players), its prices and its perfect
// five, from src/domain/modes/perfectPuzzles (video/tools/puzzle_dump.ts). Shown step by step (templates/explainer).
const C = (name, tag, more = {}) => ({ name, tag, ...more });
window.V = {
  no: 17,
  name: "Perfect Team",
  song: "enough",
  cold: { lines: ["$25. Fifteen players.", "Every one has a price.", "Find the perfect five."] },
  tiles: [
    ["Opponent", "None"],
    ["Every player", "A price"],
    ["Budget", "$25"],
    ["New board", "Every day", "#fbbf24"],
  ],
  hook: { big: "The best five for $25", size: 170, line: "No bidding. Every price is set. Only one five is perfect." },
  steps: [
    {
      label: "The board",
      a: "Today: 15 players, priced",
      cards: [
        C("Nikola Jokic", "$12"),
        C("Kevin Durant", "$6"),
        C("Luka Doncic", "$6"),
        C("Jayson Tatum", "$3"),
        C("Blake Griffin", "$2"),
        C("Devin Booker", "$1"),
        C("Klay Thompson", "$1"),
        C("Tyrese Haliburton", "$1"),
        C("Zion Williamson", "$1"),
        C("Jrue Holiday", "$1"),
      ],
      b: "The best cost the most. Five more at $1 wait off screen.",
    },
    {
      label: "Splurge",
      a: "Three stars: $24",
      cards: [
        C("Nikola Jokic", "$12", { after: { glow: true } }),
        C("Kevin Durant", "$6", { after: { glow: true } }),
        C("Luka Doncic", "$6", { after: { glow: true } }),
      ],
      big: "$1 left for two players",
      bigColor: "#f87171",
      b: "Every $1 player is still there. But is it the best five?",
    },
    {
      label: "Bargains",
      a: "The $1 players are the trick",
      cards: [
        C("Devin Booker", "$1"),
        C("Klay Thompson", "$1", { after: { glow: true } }),
        C("Tyrese Haliburton", "$1", { after: { glow: true } }),
        C("Zion Williamson", "$1"),
        C("Jrue Holiday", "$1"),
      ],
      big: "Rated 90. $1 each.",
      b: "Find the ones worth more than they cost.",
    },
    {
      label: "Your five",
      a: "Jokic, Durant, Tatum, and two bargains",
      cards: [
        C("Nikola Jokic", "$12", { after: { glow: true } }),
        C("Kevin Durant", "$6", { after: { glow: true } }),
        C("Jayson Tatum", "$3", { after: { glow: true } }),
        C("Klay Thompson", "$1", { after: { glow: true } }),
        C("Tyrese Haliburton", "$1", { after: { glow: true } }),
      ],
      big: "$23 · Power 94.0",
      b: "$2 to spare. Luka sits this one out.",
    },
    {
      label: "Your score",
      icon: "🎯",
      a: "100% of perfect",
      b: "Find it, or see how close you came. A new board tomorrow.",
    },
  ],
  climax: { big: "Perfect", stamp: "100%" },
  win: { title: "The perfect team", line: "Jokic, Durant, Tatum, Klay, Haliburton. $23.", stamp: "100%" },
  recap: {
    title: "The best five",
    tiles: [
      ["Board", "15", "Players, priced", true],
      ["Perfect five", "$23", "Of your $25", false],
      ["Score", "100%", "Of perfect", false],
    ],
  },
  short: {
    hook: "The best five for $25",
    line: "Fifteen players, each with a price. One perfect five.",
    winLine: "Perfect: $23.",
  },
};

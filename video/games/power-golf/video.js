// Power Golf (puzzle, src/domain/modes/beatTheNumber): the daily puzzle of Dec 25, 2026 (all-stars pool). Beat
// the target team (power 89.2) with five from a 15-player market, as cheap as you can: par $25, the best $20.
const C = (name, tag, more = {}) => ({ name, tag, ...more });
window.V = {
  no: 27,
  name: "Power Golf",
  song: "enough",
  cold: { lines: ["Beat this team.", "As cheap as you can.", "Golf scoring."] },
  tiles: [
    ["Beat", "A set team"],
    ["Buy", "Five players"],
    ["Spend", "Less"],
    ["Score", "To par", "#fbbf24"],
  ],
  hook: { big: "Beat it, cheap", size: 220, line: "Buy five who win the series. Every dollar under par is a stroke." },
  steps: [
    {
      label: "The target",
      a: "The team to beat: power 89.2",
      cards: [
        C("Tim Hardaway", "PG"),
        C("Brandon Roy", "SG"),
        C("Paul Arizin", "SF"),
        C("Detlef Schrempf", "PF"),
        C("David Lee", "C"),
      ],
      b: "Your five have to beat them in a best-of-7.",
    },
    {
      label: "The market",
      a: "15 players, priced",
      cards: [
        C("LeBron James", "$12"),
        C("Wilt Chamberlain", "$9"),
        C("George Gervin", "$6"),
        C("Bob Dandridge", "$6"),
        C("Andrei Kirilenko", "$6"),
        C("Domantas Sabonis", "$5"),
        C("Dan Issel", "$4"),
        C("Lenny Wilkens", "$4"),
        C("Kiki Vandeweghe", "$4"),
        C("Walt Bellamy", "$3"),
      ],
      b: "Par today: $25. Five more cheap ones off screen.",
    },
    {
      label: "Too much",
      a: "LeBron and Wilt: $21 for two",
      cards: [
        C("LeBron James", "$12", { after: { glow: true } }),
        C("Wilt Chamberlain", "$9", { after: { glow: true } }),
      ],
      big: "Plus three cheap ones: $25. Just par.",
      b: "Winning is easy. Winning cheap is the game.",
    },
    {
      label: "Your five",
      a: "Wilt and four bargains",
      cards: [
        C("Wilt Chamberlain", "$9", { after: { glow: true } }),
        C("Dan Issel", "$4", { after: { glow: true } }),
        C("Kiki Vandeweghe", "$4", { after: { glow: true } }),
        C("Phil Smith", "$2", { after: { glow: true } }),
        C("Mack Calvin", "$1", { after: { glow: true } }),
      ],
      big: "$20 · They win the series",
      b: "No LeBron. Five under par.",
    },
    {
      label: "Your score",
      icon: "⛳",
      a: "−5",
      b: "Furthest under par tops the day's board.",
    },
  ],
  climax: { big: "−5", size: 300, stamp: "Under par" },
  win: { title: "Five under par", line: "Wilt, Issel, Vandeweghe, Smith, Calvin. $20.", stamp: null },
  recap: {
    title: "Beat it, cheap",
    tiles: [
      ["Target", "89.2", "Power to beat", true],
      ["Par", "$25", "Today", false],
      ["Your five", "$20", "Five under", false],
    ],
  },
  short: {
    hook: "Beat it, cheap",
    line: "Five players who win. Every dollar under par counts.",
    winLine: "$20. Five under par.",
  },
};

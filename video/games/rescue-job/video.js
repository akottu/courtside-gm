// Rescue Job (puzzle, src/domain/modes/rescueJob): the daily puzzle of Dec 25, 2026 (two-way pool). You take over a
// draft halfway: $18 already spent on two players, $7 for three spots. Its best line and series (rescueBestLine).
const C = (name, tag, more = {}) => ({ name, tag, ...more });
window.V = {
  no: 32,
  name: "Rescue Job",
  song: "enough",
  cold: { lines: ["Halfway through a bad draft.", "$7 left. Three spots open.", "Rescue it."] },
  tiles: [
    ["Take over", "Halfway"],
    ["Weak players", "Already signed"],
    ["A few dollars", "Left"],
    ["Win", "The series", "#fbbf24"],
  ],
  hook: { big: "Save a bad draft", size: 200, line: "The last GM spent $18 on two players. You get what's left." },
  steps: [
    {
      label: "Your mess",
      a: "Two signed. $18 gone.",
      cards: [C("Latrell Sprewell", "$9", { tagColor: "#f87171" }), C("Tyson Chandler", "$9", { tagColor: "#f87171" })],
      big: "$7 left for three spots",
      bigColor: "#f87171",
      b: "Not your picks. Your problem now.",
    },
    {
      label: "Their team",
      a: "They have Bird, Malone, Moncrief",
      cards: [C("Larry Bird", "$6"), C("Karl Malone", "$8"), C("Sidney Moncrief", "$6")],
      big: "And $5 for two more",
      b: "A strong team, a little money left.",
    },
    {
      label: "Still out there",
      a: "Five left on the board",
      cards: [
        C("Hakeem Olajuwon"),
        C("Giannis Antetokounmpo"),
        C("Joel Embiid"),
        C("Walt Frazier"),
        C("Chauncey Billups"),
      ],
      b: "Spend your $7 where it counts.",
    },
    {
      label: "Your moves",
      a: "$7, three spots",
      cards: [
        C("Giannis Antetokounmpo", "$4", { after: { glow: true } }),
        C("Hakeem Olajuwon", "$3", { after: { glow: true } }),
        C("Joel Embiid", "Free", { after: { glow: true } }),
      ],
      big: "Giannis $4 · Hakeem $3 · Embiid free",
      b: "Every dollar spent, every spot filled.",
    },
    {
      label: "The series",
      icon: "🛟",
      a: "Down 1–3. Won in 7.",
      b: "Rescues rank by power on the day's board.",
    },
  ],
  climax: { big: "Rescued", size: 280, stamp: "4–3" },
  win: { title: "Rescued", line: "From two $9 players to Giannis, Hakeem and Embiid.", stamp: null },
  recap: {
    title: "Job done",
    tiles: [
      ["Series", "4–3", "From 1–3 down", true],
      ["You had", "$7", "For three spots", false],
      ["Giannis", "$4", "Hakeem $3", false],
    ],
  },
  short: { hook: "Save a bad draft", line: "Take over halfway. A few dollars. Win anyway.", winLine: "Rescued in 7." },
};

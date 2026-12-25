// The Cut (group): eight GMs draft the same pool against the same CPU every round; the lowest power is cut (a
// tie goes to more money left); seven rounds to one GM (src/domain/pvp/groupGauntlet, the-cut page). An explainer
// (templates/explainer): no single played game, the cards illustrate a round's draft.
const C = (name, tag, more = {}) => ({ name, tag, ...more });
window.V = {
  no: 35,
  name: "The Cut",
  song: "never-coming-down",
  cold: { lines: ["Eight GMs. One pool.", "The lowest power is cut.", "Every round."] },
  tiles: [
    ["GMs", "8"],
    ["Same pool", "Same CPU"],
    ["Lowest power", "Cut", "#f87171"],
    ["Last one", "Standing", "#fbbf24"],
  ],
  hook: { big: "Last GM standing", size: 220, line: "Eight GMs draft the same pool. The lowest power goes home." },
  steps: [
    {
      label: "The field",
      icon: "👥",
      a: "You and seven CPU GMs",
      b: "Or your friends.",
      points: ["Rookie · Pro · Starter · All-Star", "All-NBA · Hall of Fame · Legend", "And you"],
    },
    {
      label: "Round 1",
      a: "Same pool, same CPU, every GM",
      cards: [
        C("LeBron James", "$12"),
        C("Paul Pierce", "$2"),
        C("Magic Johnson", "$3"),
        C("Patrick Ewing", "$4"),
        C("Paul Arizin", "$4"),
      ],
      big: "Your power: 93.0",
      b: "No series. Your power is the whole result.",
    },
    {
      label: "The cut",
      icon: "✂️",
      a: "The lowest power goes home",
      b: "Every GM played the same pool.",
      points: ["Lowest power: out", "Tied for last? More money left survives", "Seven GMs left"],
    },
    {
      label: "Tougher",
      icon: "📈",
      a: "The CPU gets tougher",
      b: "As the field shrinks.",
      points: ["Round 1: 8 GMs", "Round 4: 5 GMs", "Round 7: 2 GMs"],
    },
    {
      label: "Final",
      icon: "🏆",
      a: "One GM left",
      b: "Seven rounds, seven cuts.",
      points: ["25 coins every round you survive", "100 more for the last one"],
    },
  ],
  climax: { big: "Last one standing", size: 190, stamp: "Survived" },
  win: { title: "The Cut", line: "Eight GMs. Seven cuts. One left.", stamp: null },
  recap: {
    title: "Don't be last",
    tiles: [
      ["GMs", "8", "Same pool each round", true],
      ["Cut", "1", "Every round", false],
      ["Rounds", "7", "To the last one", false],
    ],
  },
  short: {
    hook: "Last GM standing",
    line: "Eight GMs, one pool. The lowest power is cut every round.",
    winLine: "One left.",
  },
};

// Higher or Lower (puzzle): the daily run of Dec 25, 2026 (src/domain/modes/higherLower, seed hl-2026-12-25), its
// first ten players, every guess right. Shown step by step (templates/explainer).
const C = (name, tag, more = {}) => ({ name, tag, ...more });
const ok = (dir) => ({ tag: `${dir} ✓`, tagColor: "#34d399" });
window.V = {
  no: 22,
  name: "Higher or Lower",
  song: "enough",
  cold: { lines: ["Pippen: 91.", "Is the next one higher or lower?", "One miss and it's over."] },
  tiles: [
    ["Shown", "One player"],
    ["Next", "Higher or lower?"],
    ["One miss", "Run over", "#f87171"],
    ["New run", "Every day", "#fbbf24"],
  ],
  hook: {
    big: "Higher or lower?",
    size: 220,
    line: "Guess if the next player is rated higher. The gaps close as you go.",
  },
  steps: [
    {
      label: "Guess 1",
      a: "Brian Shaw: 72. The next one?",
      cards: [
        C("Brian Shaw", "Shown", { tagColor: "#a3a3a3" }),
        C("Kyle Anderson", "Higher?", { reveal: true, after: ok("Higher") }),
      ],
      big: "85. Higher.",
      bigColor: "#34d399",
      b: "A 13-point gap. Early on, the gaps are wide.",
    },
    {
      label: "Guess 3",
      a: "Pippen: 91. Higher or lower?",
      cards: [
        C("Scottie Pippen", "Shown", { tagColor: "#a3a3a3" }),
        C("Willis Reed", "Lower?", { reveal: true, after: ok("Lower") }),
      ],
      big: "78. Lower.",
      bigColor: "#34d399",
      b: "Three in a row.",
    },
    {
      label: "Guess 6",
      a: "Tim Hardaway: 88",
      cards: [
        C("Tim Hardaway", "Shown", { tagColor: "#a3a3a3" }),
        C("Scott Wedman", "Lower?", { reveal: true, after: ok("Lower") }),
      ],
      big: "85. Three points apart.",
      bigColor: "#34d399",
      b: "The longer you last, the closer the ratings get.",
    },
    {
      label: "Guess 9",
      a: "Durant: 91. One more?",
      cards: [
        C("Kevin Durant", "Shown", { tagColor: "#a3a3a3" }),
        C("Austin Reaves", "Lower?", { reveal: true, after: ok("Lower") }),
      ],
      big: "85. Nine in a row.",
      bigColor: "#34d399",
      b: "Miss one and the run is over.",
    },
    {
      label: "Your streak",
      icon: "🔥",
      a: "Streak: 9",
      b: "The longest streak tops the day's board. A new run tomorrow.",
    },
  ],
  climax: { big: "Nine in a row", size: 220, stamp: "Still going" },
  win: { title: "Nine in a row", line: "72, 85, 91, 78, 84, 88, 85, 82, 91, 85.", stamp: null },
  recap: {
    title: "One more?",
    tiles: [
      ["Streak", "9", "In a row", true],
      ["Gaps", "Shrink", "The longer you last", false],
      ["Board", "Daily", "Longest streak wins", false],
    ],
  },
  short: {
    hook: "Higher or lower?",
    line: "Guess the next player's rating. One miss ends it.",
    winLine: "Nine in a row.",
  },
};

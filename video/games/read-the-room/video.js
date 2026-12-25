// Read the Room (group): 3-8 GMs bid blind on one player at a time; the middle bid wins him; every bid is shown
// before the next player; out of money, you sit out and fill up with who nobody takes (catalog, devNotes). An
// explainer (templates/explainer).
const C = (name, tag, more = {}) => ({ name, tag, ...more });
const ladder = `<span style="color:#737373">$2 · $5 · </span>$8<span style="color:#737373"> · $11 · $14</span>`;
window.V = {
  no: 37,
  name: "Read the Room",
  song: "never-coming-down",
  cold: { lines: ["Everyone bids blind.", "The middle bid wins.", "Not the highest."] },
  tiles: [
    ["GMs", "3 to 8"],
    ["One player", "At a time"],
    ["Middle bid", "Wins", "#fbbf24"],
    ["Every bid", "Shown after"],
  ],
  hook: { big: "The middle bid wins", size: 200, line: "Bid too high and you miss him. Bid too low and you miss him." },
  steps: [
    {
      label: "Blind",
      icon: "🙈",
      a: "Everyone bids blind",
      b: "One player at a time.",
      points: ["3 to 8 GMs", "Friends or CPU GMs"],
    },
    {
      label: "The ladder",
      a: "LeBron: five bids",
      cards: [C("LeBron James", "?", { after: { tag: "$8 wins", tagColor: "#34d399", glow: true } })],
      big: ladder,
      b: "Too high above, too low below. The middle gets him.",
    },
    {
      label: "Read it",
      icon: "🧠",
      a: "Read the room as you go",
      b: "Every bid is shown before the next player.",
      points: ["Who overbids?", "Who is saving up?", "Where will the middle land?"],
    },
    {
      label: "Broke",
      icon: "💸",
      a: "Out of money? Sit out.",
      b: "You fill your roster with the players nobody takes.",
    },
    { label: "Then", icon: "🏆", a: "Then the teams play it out", b: "Your draft decides where you finish." },
  ],
  climax: { big: "Not the highest", size: 200, stamp: "Middle wins" },
  win: { title: "Read the Room", line: "The middle bid wins. Every time.", stamp: null },
  recap: {
    title: "Aim for the middle",
    tiles: [
      ["GMs", "3–8", "Friends or CPUs", true],
      ["Winner", "Middle bid", "Not the highest", false],
      ["Bids", "Shown", "After every player", false],
    ],
  },
  short: {
    hook: "The middle bid wins",
    line: "Everyone bids blind. Not too high, not too low.",
    winLine: "The middle wins.",
  },
};

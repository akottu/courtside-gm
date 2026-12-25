// Sealed List (group): 2-8 GMs hand in a bid on every player before the draft; the lists settle it; everyone plays
// everyone, then the top 4 play it off (catalog, devNotes). An explainer (templates/explainer).
const C = (name, tag, more = {}) => ({ name, tag, ...more });
const lost = (by) => ({ tag: `Outbid: ${by}`, tagColor: "#f87171", dim: true });
const won = (bid) => ({ tag: `Won ${bid}`, tagColor: "#34d399", glow: true });
window.V = {
  no: 36,
  name: "Sealed List",
  song: "never-coming-down",
  cold: { lines: ["Every bid.", "Handed in before the draft.", "No changing your mind."] },
  tiles: [
    ["GMs", "2 to 8"],
    ["Bids", "All up front"],
    ["Then", "Everyone plays everyone"],
    ["Top 4", "Play it off", "#fbbf24"],
  ],
  hook: {
    big: "One list. No take-backs.",
    size: 170,
    line: "Bid on every player before the draft. The lists settle it.",
  },
  steps: [
    {
      label: "Your list",
      a: "A bid on every player",
      cards: [
        C("LeBron James", "$9"),
        C("Kobe Bryant", "$6"),
        C("Magic Johnson", "$4"),
        C("Kevin Garnett", "$3"),
        C("Patrick Ewing", "$2"),
      ],
      b: "Write it once. Then it plays itself.",
    },
    {
      label: "The reveal",
      a: "The lists settle the draft",
      cards: [
        C("LeBron James", "$9", { after: lost("$11") }),
        C("Kobe Bryant", "$6", { after: won("$6") }),
        C("Magic Johnson", "$4", { after: won("$4") }),
        C("Kevin Garnett", "$3", { after: lost("$5") }),
        C("Patrick Ewing", "$2", { after: won("$2") }),
      ],
      big: "Three won. Two outbid.",
      b: "The highest bid on each player gets him.",
    },
    {
      label: "Every team",
      icon: "🔁",
      a: "Everyone plays everyone",
      b: "A best-of-7 against every other team.",
      points: ["Most series won ranks first", "Point differential breaks ties"],
    },
    {
      label: "Top 4",
      icon: "🏆",
      a: "Then the top four play it off",
      b: "Your list got you here.",
      points: ["Friends or CPU GMs", "2 to 8 GMs"],
    },
  ],
  climax: { big: "No take-backs", size: 200, stamp: "Sealed" },
  win: { title: "Sealed List", line: "Hand it in. Let it play.", stamp: null },
  recap: {
    title: "One list",
    tiles: [
      ["GMs", "2–8", "Friends or CPUs", true],
      ["Bids", "Up front", "Every player", false],
      ["Finish", "Top 4", "Play it off", false],
    ],
  },
  short: {
    hook: "One list. No take-backs.",
    line: "Every bid handed in before the draft starts.",
    winLine: "Hand it in. Let it play.",
  },
};

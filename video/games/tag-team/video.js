// Tag Team (group): two teams of two GMs, one shared roster and budget per team, team chat, then one best-of-7;
// 125 coins to each winner (catalog, tag-team page, devNotes). An explainer (templates/explainer).
const C = (name, tag, more = {}) => ({ name, tag, ...more });
window.V = {
  no: 38,
  name: "Tag Team",
  song: "never-coming-down",
  cold: { lines: ["Two GMs a side.", "One roster. One budget.", "Bid together."] },
  tiles: [
    ["Teams", "2 GMs each"],
    ["Roster", "Shared"],
    ["Money", "Shared"],
    ["Plan", "Team chat", "#fbbf24"],
  ],
  hook: { big: "Two GMs, one team", size: 200, line: "Pool your money, plan in team chat, then a best-of-7." },
  steps: [
    {
      label: "Your team",
      icon: "🤝",
      a: "You and a teammate",
      b: "Against two more GMs.",
      points: ["One shared roster", "One shared budget", "Friends or CPU GMs"],
    },
    {
      label: "The bid",
      a: "Kobe is up",
      cards: [C("Kobe Bryant", "?", { after: { tag: "$11 · Won", tagColor: "#34d399", glow: true } })],
      big: "Your $6 + their $5 = $11",
      b: "Each of you puts money in. The team's total is the bid.",
    },
    {
      label: "Team chat",
      icon: "💬",
      a: "Plan it in team chat",
      b: "Your bids stay between you.",
      points: ["Who do we chase?", "Who do we let go?", "How much do you put in?"],
    },
    {
      label: "The series",
      icon: "🏆",
      a: "Then one best-of-7",
      b: "Win or lose together.",
      points: ["125 coins each for the winners"],
    },
  ],
  climax: { big: "Tag Team", size: 260, stamp: "Both win" },
  win: { title: "Tag Team", line: "Two GMs. One roster. One series.", stamp: null },
  recap: {
    title: "Better together",
    tiles: [
      ["Teams", "2v2", "Friends or CPUs", true],
      ["Money", "Shared", "One team total", false],
      ["Win", "125", "Coins each", false],
    ],
  },
  short: { hook: "Two GMs, one team", line: "One roster, one budget. Bid together.", winLine: "Two GMs. One series." },
};

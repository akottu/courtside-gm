// Story Mode isn't built yet: a teaser of what it is (src/domain/modes/catalog.ts, "career": build one
// franchise over seasons · trades, contracts, rivals). No gameplay is shown.
window.V = {
  no: 34,
  name: "Story Mode",
  song: "a-year-ago",
  cold: { lines: ["One franchise.", "Season after season.", "Coming soon."] },
  tiles: [
    ["One franchise", "For years"],
    ["Trades", "And contracts"],
    ["Rivals", "Who remember"],
    ["Status", "Coming soon", "#fbbf24"],
  ],
  hook: { big: "Build a dynasty", size: 240, line: "One franchise, season after season. Every move carries over." },
  seasons: [
    { icon: "📝", a: "Draft your core", b: "The players you start with are yours to keep, or not." },
    { icon: "💰", a: "Pay your stars", b: "Contracts run out. Re-sign him, or let him walk." },
    { icon: "🔁", a: "Make the trade", b: "Swap a piece you have for the piece you need." },
    { icon: "⚔️", a: "Rivals remember", b: "Beat them once and they come back for you." },
    { icon: "🏆", a: "Chase the rings", b: "One title is a season. Five is a dynasty." },
  ],
  win: { title: "Story Mode", line: "One franchise, built over seasons: trades, contracts, rivals." },
  recap: {
    label: "What's coming",
    title: "Your franchise",
    tiles: [
      ["Seasons", "Carry over", "Your roster, your money", true],
      ["Trades", "And contracts", "Keep him or move him", false],
      ["Rivals", "Remember", "Grudges last", false],
    ],
  },
  short: { hook: "Build a dynasty", line: "One franchise, season after season.", winLine: "Coming soon." },
};

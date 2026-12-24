// Made by tools/make_run.py from game.json (trailer-playoff-b3); edit overrides.json and rerun, not this file.
window.V = {
  stages: [
    {
      label: "Round of 16",
      sub: "vs (15) Lindqvist · Starter CPU",
      user: {
        PG: {
          name: "Jason Kidd",
          bid: 2,
        },
        SG: {
          name: "Hal Greer",
          bid: 0,
        },
        SF: {
          name: "Magic Johnson",
          bid: 20,
        },
        PF: {
          name: "James Worthy",
          bid: 3,
        },
        C: {
          name: "Yao Ming",
          bid: 0,
        },
      },
      cpu: {
        PG: {
          name: "Guy Rodgers",
          bid: 0,
        },
        SG: {
          name: "Jerry West",
          bid: 0,
        },
        SF: {
          name: "Andy Phillip",
          bid: 0,
        },
        PF: {
          name: "Tom Sanders",
          bid: 25,
        },
        C: {
          name: "Bob Houbregs",
          bid: 0,
        },
      },
      us: 91.8,
      cs: 85.2,
      games: [
        [140, 131],
        [134, 132],
        [134, 125],
        [134, 125],
      ],
      won: true,
      retired: null,
      signed: null,
      them: "The 15 seed",
      note: "A sweep.",
    },
    {
      label: "Quarterfinals",
      sub: "vs (10) Castellanos · All-Star CPU",
      user: {
        PG: {
          name: "Jason Kidd",
          bid: 2,
        },
        SG: {
          name: "Hal Greer",
          bid: 0,
        },
        SF: {
          name: "Magic Johnson",
          bid: 20,
        },
        PF: {
          name: "James Worthy",
          bid: 3,
        },
        C: {
          name: "Yao Ming",
          bid: 0,
        },
      },
      cpu: {
        PG: {
          name: "Maurice Cheeks",
          bid: 0,
        },
        SG: {
          name: "Walt Frazier",
          bid: 0,
        },
        SF: {
          name: "John Havlicek",
          bid: 25,
        },
        PF: {
          name: "Rick Barry",
          bid: 0,
        },
        C: {
          name: "Buddy Jeannette",
          bid: 0,
        },
      },
      us: 91.8,
      cs: 89.4,
      games: [
        [138, 128],
        [132, 131],
        [134, 129],
        [142, 137],
      ],
      won: true,
      retired: null,
      signed: null,
      them: "The 10 seed",
      note: "Another sweep.",
    },
    {
      label: "Semifinals",
      sub: "vs (11) Delgado · Hall of Fame CPU",
      user: {
        PG: {
          name: "Jason Kidd",
          bid: 2,
        },
        SG: {
          name: "Hal Greer",
          bid: 0,
        },
        SF: {
          name: "Magic Johnson",
          bid: 20,
        },
        PF: {
          name: "James Worthy",
          bid: 3,
        },
        C: {
          name: "Yao Ming",
          bid: 0,
        },
      },
      cpu: {
        PG: {
          name: "Slater Martin",
          bid: 0,
        },
        SG: {
          name: "Kobe Bryant",
          bid: 23,
        },
        SF: {
          name: "Don Nelson",
          bid: 1,
        },
        PF: {
          name: "Amar'e Stoudemire",
          bid: 0,
        },
        C: {
          name: "Vlade Divac",
          bid: 1,
        },
      },
      us: 91.8,
      cs: 89,
      games: [
        [140, 134],
        [143, 136],
        [138, 129],
        [136, 135],
      ],
      won: true,
      retired: null,
      signed: null,
      them: "The 11 seed",
      note: "Three sweeps in a row.",
    },
    {
      label: "Finals",
      sub: "vs (8) Mbeki · Rookie CPU",
      user: {
        PG: {
          name: "Jason Kidd",
          bid: 2,
        },
        SG: {
          name: "Hal Greer",
          bid: 0,
        },
        SF: {
          name: "Magic Johnson",
          bid: 20,
        },
        PF: {
          name: "James Worthy",
          bid: 3,
        },
        C: {
          name: "Yao Ming",
          bid: 0,
        },
      },
      cpu: {
        PG: {
          name: "David Thompson",
          bid: 0,
        },
        SG: {
          name: "Chris Mullin",
          bid: 21,
        },
        SF: {
          name: "Dave DeBusschere",
          bid: 4,
        },
        PF: {
          name: "Billy Cunningham",
          bid: 0,
        },
        C: {
          name: "Nate Thurmond",
          bid: 0,
        },
      },
      us: 91.8,
      cs: 89.6,
      games: [
        [141, 123],
        [138, 137],
        [131, 132],
        [135, 138],
        [139, 136],
        [135, 138],
        [136, 132],
      ],
      won: true,
      retired: null,
      signed: null,
      them: "The 8 seed",
      note: "The Finals go seven. 136–132 in Game 7.",
      stamp: "Champions",
    },
  ],
  no: 18,
  name: "Playoff Run",
  song: "winning",
  tiles: [
    ["GMs", "16"],
    ["One board", "80 players"],
    ["Then", "A bracket"],
    ["Every round", "Best of 7"],
  ],
  hook: {
    big: "16 GMs. One draft.",
    size: 200,
    line: "You and 15 CPU GMs bid on one 80-player board. Then a 16-team bracket.",
  },
  intro: {
    a: "Seeded 2nd",
    b: "Magic for $20. Worthy $3, Kidd $2. Yao and Hal Greer for $0.",
  },
  pathLen: 4,
  pathLabels: ["Round of 16", "Quarters", "Semis", "Finals"],
  win: {
    title: "Champions",
    stamp: "16–3",
    line: "Three sweeps, then a Game 7.",
  },
  recap: {
    title: "Best of 16",
    tiles: [
      ["Run", "16–3", "Four rounds", true],
      ["Magic", "$20", "Your biggest bid", false],
      ["Finals", "4–3", "Game 7: 136–132", false],
    ],
  },
  short: {
    hook: "16 GMs. One draft.",
    line: "Then a 16-team bracket.",
    winLine: "Champions, in Game 7.",
  },
  cold: {
    stage: 3,
    label: "The Finals",
    line: "Game 7: 136–132.",
    tease: "16 GMs. One draft.",
  },
};

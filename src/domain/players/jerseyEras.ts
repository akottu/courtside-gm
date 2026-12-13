import type { JerseyLook } from "./jerseyColors";
import type { JerseyDetail } from "./jerseyDesigns";

/**
 * A team's jerseys by era: a jersey's season picks the look it was actually worn in (Kobe's Lakers have side
 * panels, Magic's don't), and each era comes in the team's three kits. One kit is the one every jersey shows for
 * free; the other two are bought once per team (src/domain/progression/lockerSlots) and then dress every jersey of
 * that team in its own era's version of that kit.
 *
 * Seasons are end years, as everywhere (2009 is 2008-09).
 */
export type Kit = "home" | "away" | "alt";
export const KITS: readonly Kit[] = ["home", "away", "alt"];

export interface KitLook extends JerseyLook {
  /** The kit's color in this era, as the locker names it ("Gold", "White"). */
  name: string;
}

export interface JerseyEra {
  /** First and last season of the era (inclusive); open-ended at either end when left out. */
  from?: number;
  to?: number;
  /** What the era is known as ("Showtime", "Kobe era"). */
  label: string;
  kits: Record<Kit, KitLook>;
}

export interface TeamKits {
  /** The kit every jersey wears for free. */
  free: Kit;
  /** Oldest first, without gaps. */
  eras: JerseyEra[];
}

const W = "#FFFFFF";
const K = "#0A0A0A";
const kit = (name: string, look: JerseyLook): KitLook => ({ name, ...look });
const d = (detail: JerseyDetail) => detail;

/** Teams designed by era so far (the rest still wear JERSEY_DESIGNS and the colorways in jerseyColorways.ts). */
export const TEAM_KITS: Record<string, TeamKits> = {
  Celtics: {
    free: "away",
    eras: [
      {
        label: "Celtics",
        kits: {
          away: kit("Green", { body: "#007A33", trim: W, inner: "#BA9653", number: W, detail: d({ kind: "plain" }) }),
          home: kit("White", {
            body: W,
            trim: "#007A33",
            inner: "#BA9653",
            number: "#007A33",
            detail: d({ kind: "plain" }),
          }),
          alt: kit("Black", {
            body: "#1A1A1A",
            trim: "#007A33",
            inner: "#BA9653",
            number: W,
            detail: d({ kind: "plain" }),
          }),
        },
      },
    ],
  },
  Lakers: {
    free: "home",
    eras: [
      {
        to: 1960,
        label: "Minneapolis",
        kits: {
          home: kit("White", {
            body: W,
            trim: "#1D428A",
            inner: "#FDB927",
            number: "#1D428A",
            detail: d({ kind: "plain" }),
          }),
          away: kit("Blue", { body: "#1D428A", trim: W, inner: "#FDB927", number: W, detail: d({ kind: "plain" }) }),
          alt: kit("Gold", {
            body: "#FDB927",
            trim: "#1D428A",
            inner: W,
            number: "#1D428A",
            detail: d({ kind: "plain" }),
          }),
        },
      },
      {
        from: 1961,
        to: 1967,
        label: "Los Angeles blue",
        kits: {
          home: kit("White", { body: W, trim: "#0057B8", inner: W, number: "#0057B8", detail: d({ kind: "plain" }) }),
          away: kit("Blue", { body: "#0057B8", trim: W, inner: "#0057B8", number: W, detail: d({ kind: "plain" }) }),
          alt: kit("Powder", {
            body: "#7FB2E5",
            trim: "#0057B8",
            inner: W,
            number: W,
            numberOutline: "#0057B8",
            detail: d({ kind: "plain" }),
          }),
        },
      },
      {
        from: 1968,
        to: 1999,
        label: "Forum",
        kits: {
          home: kit("Gold", {
            body: "#FFC72C",
            trim: "#4A2A7F",
            inner: W,
            number: "#4A2A7F",
            numberOutline: W,
            detail: d({ kind: "plain" }),
          }),
          away: kit("White", {
            body: W,
            trim: "#4A2A7F",
            inner: "#FFC72C",
            number: "#4A2A7F",
            numberOutline: "#FFC72C",
            detail: d({ kind: "plain" }),
          }),
          alt: kit("Purple", {
            body: "#4A2A7F",
            trim: "#FFC72C",
            inner: W,
            number: "#FFC72C",
            numberOutline: W,
            detail: d({ kind: "plain" }),
          }),
        },
      },
      {
        from: 2000,
        to: 2017,
        label: "Kobe era",
        kits: {
          home: kit("Gold", {
            body: "#FDB927",
            trim: "#552583",
            inner: W,
            number: "#552583",
            numberOutline: W,
            detail: d({ kind: "sidePanels", color: "#552583", line: W, narrow: true }),
          }),
          away: kit("White", {
            body: W,
            trim: "#552583",
            inner: "#FDB927",
            number: "#FDB927",
            numberOutline: "#552583",
            detail: d({ kind: "sidePanels", color: "#FDB927", line: "#552583", narrow: true }),
          }),
          alt: kit("Purple", {
            body: "#552583",
            trim: "#FDB927",
            inner: W,
            number: "#FDB927",
            numberOutline: W,
            detail: d({ kind: "sidePanels", color: "#FDB927", line: W, narrow: true }),
          }),
        },
      },
      {
        from: 2018,
        label: "Modern",
        kits: {
          home: kit("Gold", {
            body: "#FDB927",
            trim: "#552583",
            inner: "#552583",
            number: "#552583",
            numberOutline: W,
            detail: d({ kind: "plain" }),
          }),
          away: kit("White", {
            body: W,
            trim: "#552583",
            inner: "#FDB927",
            number: "#552583",
            numberOutline: "#FDB927",
            detail: d({ kind: "plain" }),
          }),
          alt: kit("Purple", {
            body: "#552583",
            trim: "#FDB927",
            inner: "#FDB927",
            number: W,
            numberOutline: "#FDB927",
            detail: d({ kind: "plain" }),
          }),
        },
      },
    ],
  },
  "76ers": {
    free: "away",
    eras: [
      {
        to: 1997,
        label: "Classic",
        kits: {
          away: kit("Blue", {
            body: "#006BB6",
            trim: "#ED174C",
            inner: W,
            number: W,
            numberOutline: "#ED174C",
            detail: d({ kind: "plain" }),
          }),
          home: kit("White", {
            body: W,
            trim: "#006BB6",
            inner: "#ED174C",
            number: "#ED174C",
            numberOutline: "#006BB6",
            detail: d({ kind: "plain" }),
          }),
          alt: kit("Red", {
            body: "#ED174C",
            trim: "#006BB6",
            inner: W,
            number: W,
            numberOutline: "#006BB6",
            detail: d({ kind: "plain" }),
          }),
        },
      },
      {
        from: 1998,
        to: 2009,
        label: "Answer era",
        kits: {
          away: kit("Black", {
            body: "#1A1A1A",
            trim: "#C4A962",
            inner: "#C8102E",
            number: W,
            numberOutline: "#006BB6",
            detail: d({ kind: "sidePanels", color: "#006BB6", line: "#C4A962", narrow: true }),
          }),
          home: kit("White", {
            body: W,
            trim: "#1A1A1A",
            inner: "#006BB6",
            number: "#1A1A1A",
            numberOutline: "#C4A962",
            detail: d({ kind: "sidePanels", color: "#1A1A1A", line: "#C4A962", narrow: true }),
          }),
          alt: kit("Blue", {
            body: "#006BB6",
            trim: "#1A1A1A",
            inner: "#C4A962",
            number: W,
            numberOutline: "#1A1A1A",
            detail: d({ kind: "sidePanels", color: "#1A1A1A", line: "#C8102E", narrow: true }),
          }),
        },
      },
      {
        from: 2010,
        label: "Modern",
        kits: {
          away: kit("Blue", {
            body: "#006BB6",
            trim: "#ED174C",
            inner: W,
            number: W,
            detail: d({ kind: "starBand", band: "#ED174C", stars: W }),
          }),
          home: kit("White", {
            body: W,
            trim: "#006BB6",
            inner: "#ED174C",
            number: "#006BB6",
            detail: d({ kind: "starBand", band: "#006BB6", stars: W }),
          }),
          alt: kit("Red", {
            body: "#ED174C",
            trim: "#006BB6",
            inner: W,
            number: W,
            detail: d({ kind: "starBand", band: "#006BB6", stars: W }),
          }),
        },
      },
    ],
  },
  Suns: {
    free: "away",
    eras: [
      {
        to: 1992,
        label: "Classic",
        kits: {
          away: kit("Purple", {
            body: "#4B2E83",
            trim: "#E56020",
            inner: W,
            number: W,
            numberOutline: "#E56020",
            detail: d({ kind: "plain" }),
          }),
          home: kit("White", {
            body: W,
            trim: "#4B2E83",
            inner: "#E56020",
            number: "#4B2E83",
            numberOutline: "#E56020",
            detail: d({ kind: "plain" }),
          }),
          alt: kit("Orange", {
            body: "#E56020",
            trim: "#4B2E83",
            inner: W,
            number: W,
            numberOutline: "#4B2E83",
            detail: d({ kind: "plain" }),
          }),
        },
      },
      {
        from: 1993,
        to: 2000,
        label: "Sunburst",
        kits: {
          away: kit("Purple", {
            body: "#1D1160",
            trim: "#E56020",
            inner: K,
            number: W,
            numberOutline: "#E56020",
            detail: d({ kind: "sunStreak", sun: "#E56020", streak: "#F9AD1B" }),
          }),
          home: kit("White", {
            body: W,
            trim: "#1D1160",
            inner: "#E56020",
            number: "#1D1160",
            numberOutline: "#E56020",
            detail: d({ kind: "sunStreak", sun: "#E56020", streak: "#1D1160" }),
          }),
          alt: kit("Black", {
            body: "#1A1A1A",
            trim: "#E56020",
            inner: "#1D1160",
            number: W,
            numberOutline: "#E56020",
            detail: d({ kind: "sunStreak", sun: "#E56020", streak: "#F9AD1B" }),
          }),
        },
      },
      {
        from: 2001,
        to: 2013,
        label: "Seven seconds",
        kits: {
          away: kit("Purple", {
            body: "#1D1160",
            trim: "#E56020",
            inner: W,
            number: W,
            numberOutline: "#E56020",
            detail: d({ kind: "sidePanels", color: "#E56020", line: K, narrow: true }),
          }),
          home: kit("White", {
            body: W,
            trim: "#1D1160",
            inner: "#E56020",
            number: "#1D1160",
            numberOutline: "#E56020",
            detail: d({ kind: "sidePanels", color: "#1D1160", line: "#E56020", narrow: true }),
          }),
          alt: kit("Orange", {
            body: "#E56020",
            trim: "#1D1160",
            inner: W,
            number: W,
            numberOutline: "#1D1160",
            detail: d({ kind: "sidePanels", color: "#1D1160", line: W, narrow: true }),
          }),
        },
      },
      {
        from: 2014,
        label: "Modern",
        kits: {
          away: kit("Purple", {
            body: "#1D1160",
            trim: "#E56020",
            inner: "#F9AD1B",
            number: W,
            detail: d({ kind: "sideStripes", outer: "#E56020", inner: "#F9AD1B" }),
          }),
          home: kit("White", {
            body: W,
            trim: "#1D1160",
            inner: "#E56020",
            number: "#1D1160",
            detail: d({ kind: "sideStripes", outer: "#E56020", inner: "#F9AD1B" }),
          }),
          alt: kit("Orange", {
            body: "#E56020",
            trim: "#1D1160",
            inner: "#F9AD1B",
            number: W,
            detail: d({ kind: "sideStripes", outer: "#1D1160", inner: "#F9AD1B" }),
          }),
        },
      },
    ],
  },
  Warriors: {
    free: "away",
    eras: [
      {
        to: 1971,
        label: "The City",
        kits: {
          away: kit("Gold", {
            body: "#FDB927",
            trim: "#003DA5",
            inner: W,
            number: "#003DA5",
            detail: d({ kind: "plain" }),
          }),
          home: kit("White", {
            body: W,
            trim: "#003DA5",
            inner: "#FDB927",
            number: "#003DA5",
            detail: d({ kind: "plain" }),
          }),
          alt: kit("Blue", {
            body: "#003DA5",
            trim: "#FDB927",
            inner: W,
            number: "#FDB927",
            detail: d({ kind: "plain" }),
          }),
        },
      },
      {
        from: 1972,
        to: 1997,
        label: "Golden State",
        kits: {
          away: kit("Royal", {
            body: "#1D428A",
            trim: "#FFC72C",
            inner: W,
            number: "#FFC72C",
            numberOutline: W,
            detail: d({ kind: "plain" }),
          }),
          home: kit("White", {
            body: W,
            trim: "#1D428A",
            inner: "#FFC72C",
            number: "#1D428A",
            numberOutline: "#FFC72C",
            detail: d({ kind: "plain" }),
          }),
          alt: kit("Gold", {
            body: "#FFC72C",
            trim: "#1D428A",
            inner: W,
            number: "#1D428A",
            numberOutline: W,
            detail: d({ kind: "plain" }),
          }),
        },
      },
      {
        from: 1998,
        to: 2010,
        label: "Thunder",
        kits: {
          away: kit("Navy", {
            body: "#041E42",
            trim: "#FFC72C",
            inner: "#E56020",
            number: W,
            numberOutline: "#E56020",
            detail: d({ kind: "sidePanels", color: "#E56020", line: "#FFC72C", narrow: true }),
          }),
          home: kit("White", {
            body: W,
            trim: "#041E42",
            inner: "#E56020",
            number: "#041E42",
            numberOutline: "#FFC72C",
            detail: d({ kind: "sidePanels", color: "#041E42", line: "#E56020", narrow: true }),
          }),
          alt: kit("Orange", {
            body: "#E56020",
            trim: "#041E42",
            inner: "#FFC72C",
            number: W,
            numberOutline: "#041E42",
            detail: d({ kind: "sidePanels", color: "#041E42", line: "#FFC72C", narrow: true }),
          }),
        },
      },
      {
        from: 2011,
        label: "Dubs",
        kits: {
          away: kit("Royal", {
            body: "#1D428A",
            trim: "#FFC72C",
            inner: "#FFC72C",
            number: W,
            numberOutline: "#FFC72C",
            detail: d({ kind: "plain" }),
          }),
          home: kit("White", {
            body: W,
            trim: "#1D428A",
            inner: "#FFC72C",
            number: "#1D428A",
            numberOutline: "#FFC72C",
            detail: d({ kind: "plain" }),
          }),
          alt: kit("Gold", {
            body: "#FFC72C",
            trim: "#1D428A",
            inner: "#1D428A",
            number: "#1D428A",
            numberOutline: W,
            detail: d({ kind: "plain" }),
          }),
        },
      },
    ],
  },
  Bucks: {
    free: "away",
    eras: [
      {
        to: 1993,
        label: "Classic",
        kits: {
          away: kit("Green", {
            body: "#00843D",
            trim: W,
            inner: "#C8102E",
            number: W,
            numberOutline: "#C8102E",
            detail: d({ kind: "plain" }),
          }),
          home: kit("White", {
            body: W,
            trim: "#00843D",
            inner: "#C8102E",
            number: "#00843D",
            numberOutline: "#C8102E",
            detail: d({ kind: "plain" }),
          }),
          alt: kit("Red", {
            body: "#C8102E",
            trim: W,
            inner: "#00843D",
            number: W,
            numberOutline: "#00843D",
            detail: d({ kind: "plain" }),
          }),
        },
      },
      {
        from: 1994,
        to: 2006,
        label: "Purple",
        kits: {
          away: kit("Purple", {
            body: "#4B2E83",
            trim: "#00843D",
            inner: "#A2AAAD",
            number: W,
            numberOutline: "#00843D",
            detail: d({ kind: "sidePanels", color: "#00843D", line: "#A2AAAD", narrow: true }),
          }),
          home: kit("White", {
            body: W,
            trim: "#4B2E83",
            inner: "#00843D",
            number: "#4B2E83",
            numberOutline: "#00843D",
            detail: d({ kind: "sidePanels", color: "#4B2E83", line: "#00843D", narrow: true }),
          }),
          alt: kit("Green", {
            body: "#00843D",
            trim: "#4B2E83",
            inner: "#A2AAAD",
            number: W,
            numberOutline: "#4B2E83",
            detail: d({ kind: "sidePanels", color: "#4B2E83", line: "#A2AAAD", narrow: true }),
          }),
        },
      },
      {
        from: 2007,
        to: 2015,
        label: "Hunter",
        kits: {
          away: kit("Hunter", {
            body: "#0B3D2C",
            trim: "#C8102E",
            inner: "#A2AAAD",
            number: W,
            numberOutline: "#C8102E",
            detail: d({ kind: "sideStripes", outer: "#C8102E", inner: "#A2AAAD" }),
          }),
          home: kit("White", {
            body: W,
            trim: "#0B3D2C",
            inner: "#C8102E",
            number: "#0B3D2C",
            numberOutline: "#C8102E",
            detail: d({ kind: "sideStripes", outer: "#0B3D2C", inner: "#C8102E" }),
          }),
          alt: kit("Red", {
            body: "#C8102E",
            trim: "#0B3D2C",
            inner: W,
            number: W,
            numberOutline: "#0B3D2C",
            detail: d({ kind: "sideStripes", outer: "#0B3D2C", inner: W }),
          }),
        },
      },
      {
        from: 2016,
        label: "Cream City",
        kits: {
          away: kit("Green", {
            body: "#00471B",
            trim: "#EEE1C6",
            inner: "#0077C0",
            number: "#EEE1C6",
            detail: d({ kind: "sidePanels", color: "#EEE1C6", narrow: true }),
          }),
          home: kit("Cream", {
            body: "#EEE1C6",
            trim: "#00471B",
            inner: "#0077C0",
            number: "#00471B",
            detail: d({ kind: "sidePanels", color: "#00471B", narrow: true }),
          }),
          alt: kit("Black", {
            body: "#1A1A1A",
            trim: "#EEE1C6",
            inner: "#00471B",
            number: "#EEE1C6",
            detail: d({ kind: "sidePanels", color: "#00471B", narrow: true }),
          }),
        },
      },
    ],
  },
  Spurs: {
    free: "away",
    eras: [
      {
        to: 1989,
        label: "Iceman",
        kits: {
          away: kit("Black", {
            body: "#1A1A1A",
            trim: "#C4CED4",
            inner: W,
            number: W,
            numberOutline: "#C4CED4",
            detail: d({ kind: "plain" }),
          }),
          home: kit("White", {
            body: W,
            trim: K,
            inner: "#C4CED4",
            number: K,
            numberOutline: "#C4CED4",
            detail: d({ kind: "plain" }),
          }),
          alt: kit("Silver", {
            body: "#C4CED4",
            trim: K,
            inner: W,
            number: K,
            numberOutline: W,
            detail: d({ kind: "plain" }),
          }),
        },
      },
      {
        from: 1990,
        to: 2002,
        label: "Fiesta",
        kits: {
          away: kit("Black", {
            body: "#1A1A1A",
            trim: "#C4CED4",
            inner: W,
            number: W,
            numberOutline: "#C4CED4",
            detail: d({ kind: "fiestaStripes", colors: ["#00B2A9", "#EF426F", "#FF8200"] }),
          }),
          home: kit("White", {
            body: W,
            trim: K,
            inner: "#C4CED4",
            number: K,
            numberOutline: "#C4CED4",
            detail: d({ kind: "fiestaStripes", colors: ["#00B2A9", "#EF426F", "#FF8200"] }),
          }),
          alt: kit("Silver", {
            body: "#C4CED4",
            trim: K,
            inner: W,
            number: K,
            numberOutline: W,
            detail: d({ kind: "fiestaStripes", colors: ["#00B2A9", "#EF426F", "#FF8200"] }),
          }),
        },
      },
      {
        from: 2003,
        label: "Big Fundamental",
        kits: {
          away: kit("Black", {
            body: "#1A1A1A",
            trim: "#C4CED4",
            inner: W,
            number: W,
            numberOutline: "#C4CED4",
            detail: d({ kind: "sidePanels", color: "#C4CED4", line: W, narrow: true }),
          }),
          home: kit("White", {
            body: W,
            trim: K,
            inner: "#C4CED4",
            number: K,
            numberOutline: "#C4CED4",
            detail: d({ kind: "sidePanels", color: K, line: "#C4CED4" }),
          }),
          alt: kit("Silver", {
            body: "#C4CED4",
            trim: K,
            inner: W,
            number: K,
            numberOutline: W,
            detail: d({ kind: "sidePanels", color: K, line: W }),
          }),
        },
      },
    ],
  },
  Knicks: {
    free: "away",
    eras: [
      {
        to: 1997,
        label: "Garden classic",
        kits: {
          away: kit("Blue", {
            body: "#006BB6",
            trim: "#F58426",
            inner: W,
            number: W,
            numberOutline: "#F58426",
            detail: d({ kind: "sideStripes", outer: "#F58426", inner: W }),
          }),
          home: kit("White", {
            body: W,
            trim: "#006BB6",
            inner: "#F58426",
            number: "#006BB6",
            numberOutline: "#F58426",
            detail: d({ kind: "sideStripes", outer: "#F58426", inner: "#006BB6" }),
          }),
          alt: kit("Orange", {
            body: "#F58426",
            trim: "#006BB6",
            inner: W,
            number: W,
            numberOutline: "#006BB6",
            detail: d({ kind: "sideStripes", outer: "#006BB6", inner: W }),
          }),
        },
      },
      {
        from: 1998,
        to: 2012,
        label: "Black trim",
        kits: {
          away: kit("Blue", {
            body: "#006BB6",
            trim: "#F58426",
            inner: K,
            number: W,
            numberOutline: K,
            detail: d({ kind: "sidePanels", color: K, line: "#F58426" }),
          }),
          home: kit("White", {
            body: W,
            trim: "#006BB6",
            inner: K,
            number: "#006BB6",
            numberOutline: "#F58426",
            detail: d({ kind: "sidePanels", color: "#006BB6", line: "#F58426", narrow: true }),
          }),
          alt: kit("Black", {
            body: "#1A1A1A",
            trim: "#F58426",
            inner: "#006BB6",
            number: W,
            numberOutline: "#F58426",
            detail: d({ kind: "sidePanels", color: "#006BB6", line: "#F58426", narrow: true }),
          }),
        },
      },
      {
        from: 2013,
        label: "Modern",
        kits: {
          away: kit("Blue", {
            body: "#006BB6",
            trim: "#F58426",
            inner: W,
            number: W,
            detail: d({ kind: "sideStripes", outer: "#F58426", inner: "#F58426" }),
          }),
          home: kit("White", {
            body: W,
            trim: "#006BB6",
            inner: "#F58426",
            number: "#006BB6",
            detail: d({ kind: "sideStripes", outer: "#F58426", inner: "#F58426" }),
          }),
          alt: kit("Black", {
            body: "#1A1A1A",
            trim: "#F58426",
            inner: "#006BB6",
            number: W,
            detail: d({ kind: "sideStripes", outer: "#006BB6", inner: "#F58426" }),
          }),
        },
      },
    ],
  },
  Pacers: {
    free: "away",
    eras: [
      {
        to: 1990,
        label: "ABA",
        kits: {
          away: kit("Blue", {
            body: "#0057B8",
            trim: "#FDBB30",
            inner: W,
            number: "#FDBB30",
            numberOutline: W,
            detail: d({ kind: "plain" }),
          }),
          home: kit("White", {
            body: W,
            trim: "#0057B8",
            inner: "#FDBB30",
            number: "#0057B8",
            numberOutline: "#FDBB30",
            detail: d({ kind: "plain" }),
          }),
          alt: kit("Gold", {
            body: "#FDBB30",
            trim: "#0057B8",
            inner: W,
            number: "#0057B8",
            numberOutline: W,
            detail: d({ kind: "plain" }),
          }),
        },
      },
      {
        from: 1991,
        to: 1997,
        label: "Pinstripes",
        kits: {
          away: kit("Navy", {
            body: "#002D62",
            trim: "#FDBB30",
            inner: "#BEC0C2",
            number: "#FDBB30",
            numberOutline: "#002D62",
            detail: d({ kind: "pinstripes", color: "#FDBB30" }),
          }),
          home: kit("White", {
            body: W,
            trim: "#002D62",
            inner: "#FDBB30",
            number: "#002D62",
            numberOutline: W,
            detail: d({ kind: "pinstripes", color: "#FDBB30" }),
          }),
          alt: kit("Gold", {
            body: "#FDBB30",
            trim: "#002D62",
            inner: W,
            number: "#002D62",
            numberOutline: "#FDBB30",
            detail: d({ kind: "pinstripes", color: "#002D62" }),
          }),
        },
      },
      {
        from: 1998,
        to: 2005,
        label: "Reggie",
        kits: {
          away: kit("Navy", {
            body: "#002D62",
            trim: "#FDBB30",
            inner: W,
            number: W,
            numberOutline: "#FDBB30",
            detail: d({ kind: "sidePanels", color: "#FDBB30", line: W, narrow: true }),
          }),
          home: kit("White", {
            body: W,
            trim: "#002D62",
            inner: "#FDBB30",
            number: "#002D62",
            numberOutline: "#FDBB30",
            detail: d({ kind: "sidePanels", color: "#002D62", line: "#FDBB30", narrow: true }),
          }),
          alt: kit("Gold", {
            body: "#FDBB30",
            trim: "#002D62",
            inner: W,
            number: "#002D62",
            numberOutline: W,
            detail: d({ kind: "sidePanels", color: "#002D62", line: W, narrow: true }),
          }),
        },
      },
      {
        from: 2006,
        label: "Modern",
        kits: {
          away: kit("Navy", {
            body: "#002D62",
            trim: "#FDBB30",
            inner: "#BEC0C2",
            number: "#FDBB30",
            numberOutline: W,
            detail: d({ kind: "sideStripes", outer: "#FDBB30", inner: "#BEC0C2" }),
          }),
          home: kit("White", {
            body: W,
            trim: "#002D62",
            inner: "#FDBB30",
            number: "#002D62",
            numberOutline: "#FDBB30",
            detail: d({ kind: "sideStripes", outer: "#FDBB30", inner: "#002D62" }),
          }),
          alt: kit("Gold", {
            body: "#FDBB30",
            trim: "#002D62",
            inner: W,
            number: "#002D62",
            numberOutline: W,
            detail: d({ kind: "sideStripes", outer: "#002D62", inner: W }),
          }),
        },
      },
    ],
  },
  Pistons: {
    free: "away",
    eras: [
      {
        to: 1996,
        label: "Bad Boys",
        kits: {
          away: kit("Blue", {
            body: "#1D42BA",
            trim: "#C8102E",
            inner: W,
            number: W,
            numberOutline: "#C8102E",
            detail: d({ kind: "plain" }),
          }),
          home: kit("White", {
            body: W,
            trim: "#1D42BA",
            inner: "#C8102E",
            number: "#1D42BA",
            numberOutline: "#C8102E",
            detail: d({ kind: "plain" }),
          }),
          alt: kit("Red", {
            body: "#C8102E",
            trim: "#1D42BA",
            inner: W,
            number: W,
            numberOutline: "#1D42BA",
            detail: d({ kind: "plain" }),
          }),
        },
      },
      {
        from: 1997,
        to: 2001,
        label: "Teal",
        kits: {
          away: kit("Teal", {
            body: "#00827F",
            trim: K,
            inner: "#8B2131",
            number: W,
            numberOutline: "#8B2131",
            detail: d({ kind: "sidePanels", color: K, line: "#8B2131", jagged: true }),
          }),
          home: kit("White", {
            body: W,
            trim: "#00827F",
            inner: "#8B2131",
            number: "#00827F",
            numberOutline: K,
            detail: d({ kind: "sidePanels", color: "#00827F", line: K, jagged: true }),
          }),
          alt: kit("Black", {
            body: "#1A1A1A",
            trim: "#00827F",
            inner: "#8B2131",
            number: W,
            numberOutline: "#00827F",
            detail: d({ kind: "sidePanels", color: "#00827F", jagged: true }),
          }),
        },
      },
      {
        from: 2002,
        to: 2017,
        label: "Goin' to work",
        kits: {
          away: kit("Blue", {
            body: "#1D42BA",
            trim: "#C8102E",
            inner: W,
            number: W,
            numberOutline: "#C8102E",
            detail: d({ kind: "sidePanels", color: "#C8102E", line: W, narrow: true }),
          }),
          home: kit("White", {
            body: W,
            trim: "#1D42BA",
            inner: "#C8102E",
            number: "#1D42BA",
            numberOutline: "#C8102E",
            detail: d({ kind: "sidePanels", color: "#1D42BA", line: "#C8102E", narrow: true }),
          }),
          alt: kit("Red", {
            body: "#C8102E",
            trim: "#1D42BA",
            inner: W,
            number: W,
            numberOutline: "#1D42BA",
            detail: d({ kind: "sidePanels", color: "#1D42BA", line: W, narrow: true }),
          }),
        },
      },
      {
        from: 2018,
        label: "Modern",
        kits: {
          away: kit("Blue", {
            body: "#1D42BA",
            trim: "#C8102E",
            inner: W,
            number: W,
            numberOutline: "#C8102E",
            detail: d({ kind: "rainbowBand", colors: ["#C8102E", W, "#C8102E"] }),
          }),
          home: kit("White", {
            body: W,
            trim: "#1D42BA",
            inner: "#C8102E",
            number: "#1D42BA",
            numberOutline: "#C8102E",
            detail: d({ kind: "rainbowBand", colors: ["#C8102E", "#1D42BA", "#C8102E"] }),
          }),
          alt: kit("Red", {
            body: "#C8102E",
            trim: "#1D42BA",
            inner: W,
            number: W,
            numberOutline: "#1D42BA",
            detail: d({ kind: "rainbowBand", colors: [W, "#1D42BA", W] }),
          }),
        },
      },
    ],
  },
};

/** A team's era for a season: the era it falls in, the latest era without a season, or null for a team without eras. */
export function jerseyEra(team: string, season?: number): JerseyEra | null {
  const kits = Object.prototype.hasOwnProperty.call(TEAM_KITS, team) ? TEAM_KITS[team] : undefined;
  if (!kits) return null;
  if (season === undefined) return kits.eras[kits.eras.length - 1];
  return (
    kits.eras.find((e) => (e.from === undefined || season >= e.from) && (e.to === undefined || season <= e.to)) ??
    kits.eras[kits.eras.length - 1]
  );
}

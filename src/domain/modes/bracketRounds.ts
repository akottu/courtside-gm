/** A round's name: in full over a desktop column, short on a phone's tab so every tab fits the same width. */
export const roundLabel = (total: number, ri: number, short = false) =>
  total - ri === 1
    ? "Final"
    : total - ri === 2
      ? short
        ? "Semis"
        : "Semifinals"
      : total - ri === 3
        ? short
          ? "Quarters"
          : "Quarterfinals"
        : `${short ? "Rd" : "Round"} of ${2 ** (total - ri)}`;

/**
 * The puzzles: no draft, a few minutes, a new one every day, made to share.
 * The one list behind the home page's Today's puzzles and anything else that
 * shows them together.
 */
export interface PuzzleInfo {
  id: string;
  name: string;
  href: string;
  /** An icon name (src/components/ui/iconPaths). */
  icon: string;
  /** One line on what today's one is. */
  tagline: string;
}

export const PUZZLES: PuzzleInfo[] = [
  {
    id: "perfect-team",
    name: "Perfect Team",
    href: "/perfect-team",
    icon: "extension",
    tagline: "Best five for $25 · rated",
  },
  {
    id: "higher-lower",
    name: "Higher or Lower",
    href: "/higher-lower",
    icon: "height",
    tagline: "How long can your streak go?",
  },
  {
    id: "beat-the-number",
    name: "Beat the Number",
    href: "/beat-the-number",
    icon: "golf_course",
    tagline: "Beat the target team, under par",
  },
  {
    id: "rescue-job",
    name: "Rescue Job",
    href: "/rescue-job",
    icon: "medical_services",
    tagline: "Save a bad draft halfway in",
  },
];

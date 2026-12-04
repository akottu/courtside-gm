/** The profile rules (db/schema/01-profiles.sql): a GM name or username has 2 to 24 characters. */
export const GM_NAME_MIN = 2;
export const GM_NAME_MAX = 24;

const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

/**
 * "Anish Kottu" -> "anishk" — the default GM name / username. Lowercase letters and digits,
 * first name + last initial, GM_NAME_MIN to GM_NAME_MAX characters: a name with too little
 * left (blank, one letter, no Latin letters) is padded with "gm", a long one is cut.
 */
export function shortName(full: string): string {
  const parts = full.trim().split(/\s+/).filter(Boolean);
  const first = plain(parts[0] ?? "");
  const initial = parts.length > 1 ? plain(parts[parts.length - 1]).slice(0, 1) : "";
  const name = first.slice(0, GM_NAME_MAX - initial.length) + initial;
  return name.length < GM_NAME_MIN ? `${name}gm` : name;
}

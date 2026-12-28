/** Name suffixes that aren't a surname: "Marcus Morris Sr." is Morris. */
const SUFFIXES = new Set(["jr", "jr.", "sr", "sr.", "ii", "iii", "iv", "v"]);

/** A player's surname for a tight spot: the last word that isn't a suffix ("Morris", not "Sr."). */
export function surname(name: string): string {
  const words = name.trim().split(/\s+/);
  for (let i = words.length - 1; i > 0; i--) if (!SUFFIXES.has(words[i].toLowerCase())) return words[i];
  return words[words.length - 1] ?? name;
}

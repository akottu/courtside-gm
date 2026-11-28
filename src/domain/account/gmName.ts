/** "Anish Kottu" -> "anishk" — the default GM name / username. Lowercase, first name + last initial. */
export function shortName(full: string): string {
  const parts = full.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return (parts[0] ?? "gm").toLowerCase().replace(/[^a-z0-9]/g, "");
  const first = parts[0].toLowerCase().replace(/[^a-z0-9]/g, "");
  const lastInitial = parts[parts.length - 1][0].toLowerCase();
  return first + lastInitial;
}

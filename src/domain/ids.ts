/**
 * Whether `id` has the shape of a database row id (a UUID): matches, groups and saved
 * games. Anything else can't be one, so a lookup by it is "not found" without asking
 * the database (which would refuse it with an error instead).
 */
export function isUuid(id: unknown): id is string {
  return typeof id === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
}

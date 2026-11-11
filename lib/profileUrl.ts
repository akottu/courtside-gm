/**
 * Returns the best profile URL for a user.
 * Prefers /u/username when available, falls back to /profile/uuid.
 */
export function profileUrl(userId: string, username?: string | null): string {
  if (username) return `/u/${username}`;
  return `/profile/${userId}`;
}

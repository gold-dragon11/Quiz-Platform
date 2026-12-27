import { createHash, timingSafeEqual } from 'node:crypto';

/**
 * How a refresh token is kept in the database (docs/06-backend/security.md §5).
 *
 * SHA-256, and deliberately not the Argon2 that passwords get. Argon2 is slow
 * and memory-hungry on purpose: a password is short enough to guess, so each
 * guess must cost something. A refresh token is a JWT signed with a secret of
 * at least 32 characters; whoever holds the table cannot enumerate candidates
 * whatever a guess costs. The slowness bought nothing and was paid twice on
 * every page load, about three seconds on a small instance.
 *
 * The prefix names the algorithm, so the next change can tell the rows apart.
 */
const PREFIX = 'sha256:';

export function hashRefreshToken(token: string): string {
  return PREFIX + createHash('sha256').update(token).digest('hex');
}

/** Constant-time, and false for anything this module did not write. */
export function matchesRefreshTokenHash(
  storedHash: string,
  token: string,
): boolean {
  const stored = Buffer.from(storedHash);
  const presented = Buffer.from(hashRefreshToken(token));
  return (
    stored.length === presented.length && timingSafeEqual(stored, presented)
  );
}

import {
  hashRefreshToken,
  matchesRefreshTokenHash,
} from './refresh-token-hash';

describe('refresh token hash', () => {
  const token = 'header.payload.signature';

  it('matches its own token and no other', () => {
    const stored = hashRefreshToken(token);
    expect(matchesRefreshTokenHash(stored, token)).toBe(true);
    expect(matchesRefreshTokenHash(stored, `${token}x`)).toBe(false);
  });

  it('keeps the token itself out of what is stored', () => {
    expect(hashRefreshToken(token)).toMatch(/^sha256:[0-9a-f]{64}$/);
  });

  it('refuses a stored value it did not write, without throwing', () => {
    for (const stored of ['', token, 'sha256:', '$argon2id$v=19$abc']) {
      expect(matchesRefreshTokenHash(stored, token)).toBe(false);
    }
  });
});

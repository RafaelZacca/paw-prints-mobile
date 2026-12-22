/**
 * JWT-shaped tokens for specs. They are unsigned: the app only checks the
 * shape and `exp` of a stored token, and the API is mocked in specs.
 */

const nowInSeconds = () => Math.floor(Date.now() / 1000);

/** An unsigned JWT-shaped token with the given payload. */
export const jwtWith = (payload: unknown): string => {
  const encode = (value: unknown) =>
    btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode(payload)}.sig`;
};

/** A token that expires in 30 days, like the ones the API issues. */
export const usableJwt = (): string =>
  jwtWith({ sub: '1', exp: nowInSeconds() + 30 * 24 * 60 * 60 });

/** A token that expired a minute ago. */
export const expiredJwt = (): string => jwtWith({ sub: '1', exp: nowInSeconds() - 60 });

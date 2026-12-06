import { createHash, scryptSync, timingSafeEqual } from 'crypto';

// Password protection for /leads-management.
// The repository is public, so the password itself is never stored here. We keep:
//   SALT      random salt for scrypt
//   VERIFIER  sha256(scrypt(password, SALT))
// After a correct password, the browser gets scrypt(password, SALT) in an httpOnly cookie.
// Forging that cookie requires the real password, because only its sha256 is public.
// To change the password run: node scripts/hash-leads-password.mjs '<new password>'
// and paste the printed values below (or set LEADS_SALT / LEADS_VERIFIER on the server).
const SALT = process.env.LEADS_SALT || '70bdda44fb1b2bbcf0cf1b33edecbdfa';
const VERIFIER = process.env.LEADS_VERIFIER || '6f49aad880e74c0c6645e998c540b3447152176cc6abcf49e6cb695da87baf0c';

export const LEADS_COOKIE = 'larsva_leads';
export const LEADS_COOKIE_MAX_AGE = 60 * 60 * 12; // stay signed in for 12 hours

const sha256 = (value: string) => createHash('sha256').update(value).digest();

function matchesVerifier(token: string): boolean {
  if (!/^[0-9a-f]{64}$/.test(token)) return false;
  return timingSafeEqual(sha256(token), Buffer.from(VERIFIER, 'hex'));
}

/** Returns the session token when the password is right, otherwise null. */
export function tokenForPassword(password: string): string | null {
  if (typeof password !== 'string' || password.length === 0 || password.length > 200) return null;
  const token = scryptSync(password, SALT, 32, { N: 16384, r: 8, p: 1 }).toString('hex');
  return matchesVerifier(token) ? token : null;
}

export function isValidSession(token: string | undefined): boolean {
  return typeof token === 'string' && matchesVerifier(token);
}

// Slow down password guessing: 8 wrong attempts per IP per 15 minutes.
const attempts = new Map<string, { count: number; resetAt: number }>();
const MAX_ATTEMPTS = 8;
const WINDOW_MS = 15 * 60 * 1000;

export function tooManyAttempts(ip: string): boolean {
  const entry = attempts.get(ip);
  return !!entry && Date.now() < entry.resetAt && entry.count >= MAX_ATTEMPTS;
}

export function recordFailedAttempt(ip: string): void {
  const now = Date.now();
  const entry = attempts.get(ip);
  if (!entry || now > entry.resetAt) attempts.set(ip, { count: 1, resetAt: now + WINDOW_MS });
  else entry.count += 1;
}

export function clearAttempts(ip: string): void {
  attempts.delete(ip);
}

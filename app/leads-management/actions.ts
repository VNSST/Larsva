'use server';

import { cookies, headers } from 'next/headers';
import {
  LEADS_COOKIE,
  LEADS_COOKIE_MAX_AGE,
  clearAttempts,
  recordFailedAttempt,
  tokenForPassword,
  tooManyAttempts,
} from '@/lib/leadsAuth';

export type LoginState = { error?: string };

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const ip = ((await headers()).get('x-forwarded-for') || 'unknown').split(',')[0].trim();
  if (tooManyAttempts(ip)) {
    return { error: 'Too many attempts. Please wait 15 minutes and try again.' };
  }

  const token = tokenForPassword(String(formData.get('password') ?? ''));
  if (!token) {
    recordFailedAttempt(ip);
    return { error: 'Incorrect password.' };
  }

  clearAttempts(ip);
  (await cookies()).set(LEADS_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/leads-management',
    maxAge: LEADS_COOKIE_MAX_AGE,
  });
  return {};
}

export async function logout(): Promise<void> {
  (await cookies()).delete({ name: LEADS_COOKIE, path: '/leads-management' });
}

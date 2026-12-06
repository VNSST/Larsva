'use server';

import { cookies, headers } from 'next/headers';
import {
  LEADS_COOKIE,
  LEADS_COOKIE_MAX_AGE,
  clearAttempts,
  isValidSession,
  recordFailedAttempt,
  tokenForPassword,
  tooManyAttempts,
} from '@/lib/leadsAuth';
import { addNote, deleteLead, listLeads, saveLead, storageKind } from '@/lib/leads/store';
import { describeGoogleKey } from '@/lib/googleKey';
import type { Lead, LeadInput, StorageKind } from '@/lib/leads/types';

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

/* ---------------- Leads data (every action requires a valid session) ---------------- */


async function requireSession() {
  if (!isValidSession((await cookies()).get(LEADS_COOKIE)?.value)) {
    throw new Error('Not signed in');
  }
}

function describe(e: unknown): string {
  const err = e as { message?: string; code?: number | string; response?: { data?: { error?: { message?: string } | string; error_description?: string } } };
  const data = err?.response?.data;
  const detail =
    (typeof data?.error === 'object' && data.error?.message) || data?.error_description || (typeof data?.error === 'string' && data.error) || err?.message || 'unknown error';
  const keyHint = /DECODER|PEM|private key|ERR_OSSL/i.test(String(detail)) ? ` — GOOGLE_PRIVATE_KEY looks like: ${describeGoogleKey()}` : '';
  return `${detail}${err?.code ? ` (${err.code})` : ''}`.slice(0, 300) + keyHint;
}

export type Result<T> = { ok: true; data: T } | { ok: false; error: string };

async function run<T>(fn: () => Promise<T>): Promise<Result<T>> {
  try {
    await requireSession();
    return { ok: true, data: await fn() };
  } catch (e) {
    console.error('Leads action failed:', e);
    if (e instanceof Error && e.message === 'Not signed in') {
      return { ok: false, error: 'Your session has ended. Please sign in again.' };
    }
    // Only signed-in users reach this point, so it is safe to say what went wrong (e.g. a Google Sheets permission error).
    return { ok: false, error: `Something went wrong: ${describe(e)}` };
  }
}

export async function fetchLeads(): Promise<Result<{ leads: Lead[]; storage: StorageKind }>> {
  return run(async () => ({ leads: await listLeads(), storage: storageKind() }));
}

export async function saveLeadAction(input: LeadInput): Promise<Result<Lead>> {
  return run(() => saveLead(input));
}

export async function addNoteAction(id: string, text: string): Promise<Result<Lead>> {
  return run(() => addNote(id, text));
}

export async function deleteLeadAction(id: string): Promise<Result<null>> {
  return run(async () => {
    await deleteLead(id);
    return null;
  });
}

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

export type Result<T> = { ok: true; data: T } | { ok: false; error: string };

async function run<T>(fn: () => Promise<T>): Promise<Result<T>> {
  try {
    await requireSession();
    return { ok: true, data: await fn() };
  } catch (e) {
    console.error('Leads action failed:', e);
    return { ok: false, error: e instanceof Error && e.message === 'Not signed in' ? 'Your session has ended. Please sign in again.' : 'Something went wrong. Please try again.' };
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

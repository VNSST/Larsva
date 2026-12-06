import type { Lead } from '@/lib/leads/types';

const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const inrCompact = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', notation: 'compact', maximumFractionDigits: 1 });

export const money = (n: number | null | undefined) => (n === null || n === undefined ? '—' : inr.format(n));
export const moneyShort = (n: number) => inrCompact.format(n);

/** Today's date in India as YYYY-MM-DD. */
export function todayIST(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
}

export function niceDate(d: string): string {
  if (!d) return '';
  const [y, m, day] = d.split('-').map(Number);
  return new Date(y, m - 1, day).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function niceDateTime(iso: string): string {
  return new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
}

export const isOpen = (l: Lead) => l.stage !== 'converted' && l.stage !== 'not_converted';

export type FollowUpState = 'overdue' | 'today' | 'upcoming' | null;
export function followUpState(l: Lead, today = todayIST()): FollowUpState {
  if (!l.nextFollowUp || !isOpen(l)) return null;
  if (l.nextFollowUp < today) return 'overdue';
  if (l.nextFollowUp === today) return 'today';
  return 'upcoming';
}

export const dealValue = (l: Lead) => l.finalPrice ?? l.quotedPrice ?? 0;

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('') || '?';

/** Builds a CSV of all leads (opens in Excel or Google Sheets). */
export function toCsv(leads: Lead[]): string {
  const cols: [string, (l: Lead) => string | number | null][] = [
    ['Name', (l) => l.name], ['Email', (l) => l.email], ['Company', (l) => l.company], ['Mobile', (l) => l.mobile],
    ['Source', (l) => l.source], ['Stage', (l) => l.stage], ['Services', (l) => l.services.join('; ')],
    ['Description', (l) => l.description], ['Timeframe', (l) => l.timeframe], ['Deadline', (l) => l.deadline],
    ['Next follow-up', (l) => l.nextFollowUp], ['Quoted price', (l) => l.quotedPrice], ['Final price', (l) => l.finalPrice],
    ['Amount paid', (l) => l.amountPaid], ['Payment status', (l) => l.paymentStatus], ['Payment notes', (l) => l.paymentNotes],
    ['Free support (months)', (l) => l.supportFreeMonths], ['Support billing', (l) => l.supportBilling], ['Support amount', (l) => l.supportAmount],
    ['Handled by', (l) => l.handledBy], ['Delivered by', (l) => l.deliveredBy],
    ['Quotation links', (l) => l.quotations.map((q) => `${q.label || 'Quote'}: ${q.url}`).join(' | ')],
    ['Emails', (l) => l.emails.map((e) => `${e.date} ${e.subject} ${e.link}`.trim()).join(' | ')],
    ['Created', (l) => l.createdAt], ['Updated', (l) => l.updatedAt],
  ];
  const esc = (v: string | number | null) => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [cols.map((c) => c[0]).join(','), ...leads.map((l) => cols.map(([, f]) => esc(f(l))).join(','))].join('\n');
}

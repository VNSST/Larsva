'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  PAYMENT_STATUSES,
  SERVICES,
  SOURCES,
  STAGES,
  SUPPORT_BILLING,
  emptyLead,
  type Lead,
  type LeadInput,
} from '@/lib/leads/types';
import { addNoteAction, deleteLeadAction, saveLeadAction } from './actions';
import { money, niceDateTime, todayIST } from './format';

type Props = {
  lead: Lead | null; // null = new lead
  people: string[];
  onClose: () => void;
  onSaved: (lead: Lead, close: boolean) => void;
  onDeleted: (id: string) => void;
};

const uid = () => Math.random().toString(36).slice(2, 10);

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-t border-[var(--color-line)] px-5 py-5 md:px-6">
      <h3 className="mb-4 font-display text-xs font-bold uppercase tracking-[0.08em] text-[var(--color-ink-2)]">{title}</h3>
      {children}
    </section>
  );
}

function Field({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <label className={`block ${wide ? 'sm:col-span-2' : ''}`}>
      <span className="mb-1.5 block text-sm font-semibold text-[var(--color-ink)]">{label}</span>
      {children}
    </label>
  );
}

const input = 'form-input !min-h-[44px] !py-2.5 text-[0.95rem]';

export default function LeadDrawer({ lead, people, onClose, onSaved, onDeleted }: Props) {
  const [form, setForm] = useState<LeadInput>(() => (lead ? { ...lead } : emptyLead()));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [activity, setActivity] = useState(lead?.activity ?? []);
  const panelRef = useRef<HTMLDivElement>(null);

  // Escape closes; focus the panel for keyboard and screen-reader users.
  useEffect(() => {
    panelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const set = <K extends keyof LeadInput>(key: K, value: LeadInput[K]) => setForm((f) => ({ ...f, [key]: value }));
  const numberValue = (v: number | null) => (v === null ? '' : String(v));
  const toNumber = (v: string) => (v === '' ? null : Number(v));

  const balance =
    form.finalPrice !== null || form.quotedPrice !== null
      ? Math.max(0, (form.finalPrice ?? form.quotedPrice ?? 0) - (form.amountPaid ?? 0))
      : null;

  async function save() {
    if (!form.name.trim()) {
      setError('Please add the lead’s name.');
      return;
    }
    setSaving(true);
    setError(null);
    const res = await saveLeadAction(form);
    setSaving(false);
    if (!res.ok) return setError(res.error);
    onSaved(res.data, true);
  }

  async function remove() {
    if (!lead || !window.confirm(`Delete ${lead.name}? This cannot be undone.`)) return;
    setSaving(true);
    const res = await deleteLeadAction(lead.id);
    setSaving(false);
    if (!res.ok) return setError(res.error);
    onDeleted(lead.id);
  }

  async function postNote() {
    if (!lead || !note.trim()) return;
    const res = await addNoteAction(lead.id, note);
    if (!res.ok) return setError(res.error);
    setActivity(res.data.activity);
    setNote('');
    onSaved(res.data, false);
  }

  return (
    <div className="fixed inset-0 z-[60] flex justify-end" role="dialog" aria-modal="true" aria-labelledby="drawer-title">
      <button type="button" aria-label="Close" className="absolute inset-0 bg-[rgba(7,11,36,0.55)] backdrop-blur-[2px]" onClick={onClose} />
      <div ref={panelRef} tabIndex={-1} className="relative flex h-full w-full max-w-[720px] flex-col bg-white shadow-2xl outline-none">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 bg-[var(--color-dark)] px-5 py-5 text-white md:px-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#7DE8F5]">{lead ? 'Edit lead' : 'New lead'}</p>
            <h2 id="drawer-title" className="mt-1 text-2xl font-bold">{form.name || 'Untitled lead'}</h2>
            {form.company && <p className="text-sm text-white/70">{form.company}</p>}
          </div>
          <button type="button" onClick={onClose} className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-white/80 hover:bg-white/10" aria-label="Close">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          {/* Stage strip */}
          <div className="flex gap-1.5 overflow-x-auto px-5 py-4 md:px-6" role="radiogroup" aria-label="Stage">
            {STAGES.map((s) => (
              <button
                key={s.id}
                type="button"
                role="radio"
                aria-checked={form.stage === s.id}
                onClick={() => set('stage', s.id)}
                className={`shrink-0 rounded-full border px-3 py-1.5 text-sm font-semibold transition-colors ${
                  form.stage === s.id ? `stage-pill stage-${s.id} border-transparent` : 'border-[var(--color-line)] text-[var(--color-ink-2)] hover:border-[var(--color-ink-2)]'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          <Section title="Contact">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Name *"><input className={input} value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="Full name" /></Field>
              <Field label="Company"><input className={input} value={form.company} onChange={(e) => set('company', e.target.value)} placeholder="Company name" /></Field>
              <Field label="Email"><input className={input} type="email" value={form.email} onChange={(e) => set('email', e.target.value)} placeholder="name@company.com" /></Field>
              <Field label="Mobile"><input className={input} type="tel" value={form.mobile} onChange={(e) => set('mobile', e.target.value)} placeholder="+91 98765 43210" /></Field>
            </div>
          </Section>

          <Section title="Requirement">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Lead generated through">
                <input className={input} list="lead-sources" value={form.source} onChange={(e) => set('source', e.target.value)} placeholder="Website form, Referral…" />
                <datalist id="lead-sources">{SOURCES.map((s) => <option key={s} value={s} />)}</datalist>
              </Field>
              <Field label="Timeframe"><input className={input} value={form.timeframe} onChange={(e) => set('timeframe', e.target.value)} placeholder="e.g. 4 weeks, ASAP, Q1 2027" /></Field>
              <div className="sm:col-span-2">
                <span className="mb-1.5 block text-sm font-semibold">Service type</span>
                <div className="flex flex-wrap gap-2">
                  {SERVICES.map((s) => {
                    const on = form.services.includes(s.id);
                    return (
                      <button
                        key={s.id}
                        type="button"
                        aria-pressed={on}
                        onClick={() => set('services', on ? form.services.filter((x) => x !== s.id) : [...form.services, s.id])}
                        className={`rounded-full border px-3.5 py-1.5 text-sm font-semibold transition-colors ${
                          on ? 'border-[#0891B2] bg-[var(--color-accent-soft)] text-[var(--color-accent)]' : 'border-[var(--color-line)] text-[var(--color-ink-2)] hover:border-[var(--color-ink-2)]'
                        }`}
                      >
                        {on && '✓ '}{s.label}
                      </button>
                    );
                  })}
                </div>
              </div>
              <Field label="Description" wide>
                <textarea className={`${input} !min-h-[96px]`} rows={4} value={form.description} onChange={(e) => set('description', e.target.value)} placeholder="What do they need? Any context from the call." />
              </Field>
              <Field label="Deadline"><input className={input} type="date" value={form.deadline} onChange={(e) => set('deadline', e.target.value)} /></Field>
              <Field label="Next follow-up">
                <div className="flex gap-2">
                  <input className={input} type="date" value={form.nextFollowUp} onChange={(e) => set('nextFollowUp', e.target.value)} />
                  <button type="button" className="btn btn-outline btn-sm shrink-0" onClick={() => set('nextFollowUp', todayIST())}>Today</button>
                </div>
              </Field>
            </div>
          </Section>

          <Section title="Quote & payment">
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Quoted price (₹)"><input className={input} type="number" min={0} inputMode="decimal" value={numberValue(form.quotedPrice)} onChange={(e) => set('quotedPrice', toNumber(e.target.value))} /></Field>
              <Field label="Final price (₹)"><input className={input} type="number" min={0} inputMode="decimal" value={numberValue(form.finalPrice)} onChange={(e) => set('finalPrice', toNumber(e.target.value))} /></Field>
              <Field label="Amount paid (₹)"><input className={input} type="number" min={0} inputMode="decimal" value={numberValue(form.amountPaid)} onChange={(e) => set('amountPaid', toNumber(e.target.value))} /></Field>
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field label="Payment status">
                <select className={input} value={form.paymentStatus} onChange={(e) => set('paymentStatus', e.target.value as LeadInput['paymentStatus'])}>
                  {PAYMENT_STATUSES.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
                </select>
              </Field>
              <div className="card-glow flex flex-col justify-center px-4 py-2.5">
                <span className="text-xs font-semibold uppercase tracking-wide text-[var(--color-ink-2)]">Balance due</span>
                <span className="font-display text-xl font-bold">{money(balance)}</span>
              </div>
              <Field label="Payment details" wide>
                <input className={input} value={form.paymentNotes} onChange={(e) => set('paymentNotes', e.target.value)} placeholder="e.g. 50% advance by UPI on 12 Dec, invoice #24" />
              </Field>
            </div>
          </Section>

          <Section title="Support after launch">
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Free support (months)"><input className={input} type="number" min={0} value={numberValue(form.supportFreeMonths)} onChange={(e) => set('supportFreeMonths', toNumber(e.target.value))} /></Field>
              <Field label="Paid support">
                <select className={input} value={form.supportBilling} onChange={(e) => set('supportBilling', e.target.value as LeadInput['supportBilling'])}>
                  {SUPPORT_BILLING.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}
                </select>
              </Field>
              <Field label={`Amount${form.supportBilling === 'monthly' ? ' / month' : form.supportBilling === 'annually' ? ' / year' : ''} (₹)`}>
                <input className={input} type="number" min={0} disabled={form.supportBilling === 'none'} value={numberValue(form.supportAmount)} onChange={(e) => set('supportAmount', toNumber(e.target.value))} />
              </Field>
            </div>
          </Section>

          <Section title="Team">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Lead handled by">
                <input className={input} list="lead-people" value={form.handledBy} onChange={(e) => set('handledBy', e.target.value)} placeholder="Name" />
              </Field>
              <Field label="Task delivered by">
                <input className={input} list="lead-people" value={form.deliveredBy} onChange={(e) => set('deliveredBy', e.target.value)} placeholder="Name" />
              </Field>
              <datalist id="lead-people">{people.map((p) => <option key={p} value={p} />)}</datalist>
            </div>
          </Section>

          <Section title="Quotation links">
            <div className="flex flex-col gap-3">
              {form.quotations.map((q, i) => (
                <div key={q.id} className="card-muted grid gap-2 p-3 sm:grid-cols-[1fr_1.6fr_110px_auto] sm:items-center">
                  <input className={input} placeholder="Label, e.g. Quote v2" value={q.label} onChange={(e) => set('quotations', form.quotations.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} />
                  <input className={input} placeholder="https://… (Google Doc, PDF)" value={q.url} onChange={(e) => set('quotations', form.quotations.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)))} />
                  <input className={input} type="number" min={0} placeholder="₹" value={numberValue(q.amount)} onChange={(e) => set('quotations', form.quotations.map((x, j) => (j === i ? { ...x, amount: toNumber(e.target.value) } : x)))} />
                  <div className="flex gap-1">
                    {q.url && <a href={q.url} target="_blank" rel="noopener noreferrer" className="btn btn-outline btn-sm !px-3" aria-label="Open quotation">Open</a>}
                    <button type="button" className="btn btn-outline btn-sm !px-3" aria-label="Remove quotation" onClick={() => set('quotations', form.quotations.filter((_, j) => j !== i))}>✕</button>
                  </div>
                </div>
              ))}
              <button type="button" className="link-arrow self-start" onClick={() => set('quotations', [...form.quotations, { id: uid(), date: todayIST(), label: '', url: '', amount: null }])}>
                + Add quotation link
              </button>
            </div>
          </Section>

          <Section title="Emails">
            <div className="flex flex-col gap-3">
              {form.emails.map((m, i) => (
                <div key={m.id} className="card-muted grid gap-2 p-3 sm:grid-cols-[150px_1fr_auto] sm:items-center">
                  <input className={input} type="date" value={m.date} onChange={(e) => set('emails', form.emails.map((x, j) => (j === i ? { ...x, date: e.target.value } : x)))} />
                  <input className={input} placeholder="Subject, e.g. Proposal sent" value={m.subject} onChange={(e) => set('emails', form.emails.map((x, j) => (j === i ? { ...x, subject: e.target.value } : x)))} />
                  <button type="button" className="btn btn-outline btn-sm !px-3" aria-label="Remove email" onClick={() => set('emails', form.emails.filter((_, j) => j !== i))}>✕</button>
                  <input className={`${input} sm:col-span-3`} placeholder="Link to the email thread (optional)" value={m.link} onChange={(e) => set('emails', form.emails.map((x, j) => (j === i ? { ...x, link: e.target.value } : x)))} />
                </div>
              ))}
              <div className="flex flex-wrap items-center gap-4">
                <button type="button" className="link-arrow" onClick={() => set('emails', [...form.emails, { id: uid(), date: todayIST(), subject: '', link: '', note: '' }])}>
                  + Log an email
                </button>
                {form.email && (
                  <a className="link-arrow" href={`mailto:${form.email}?subject=${encodeURIComponent('Larsva – your requirement')}`}>
                    ✉ Email {form.name.split(' ')[0] || 'lead'}
                  </a>
                )}
              </div>
            </div>
          </Section>

          {lead && (
            <Section title="Activity">
              <div className="flex gap-2">
                <input className={input} placeholder="Add a note, e.g. Called, will decide by Friday" value={note} onChange={(e) => setNote(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), postNote())} />
                <button type="button" className="btn btn-outline btn-sm shrink-0" onClick={postNote} disabled={!note.trim()}>Add</button>
              </div>
              <ol className="mt-5 flex flex-col gap-3 border-l-2 border-[var(--color-line)] pl-4">
                {[...activity].reverse().map((a) => (
                  <li key={a.id} className="relative">
                    <span className={`absolute -left-[23px] top-1.5 h-3 w-3 rounded-full border-2 border-white ${a.auto ? 'bg-[#94A3B8]' : 'bg-gradient-to-br from-[var(--color-brand-cyan)] to-[var(--color-brand-green)]'}`} aria-hidden="true" />
                    <p className={a.auto ? 'text-sm text-[var(--color-ink-2)]' : 'text-[0.95rem]'}>{a.text}</p>
                    <p className="text-xs text-[var(--color-ink-2)]">{niceDateTime(a.at)}</p>
                  </li>
                ))}
              </ol>
            </Section>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center gap-3 border-t border-[var(--color-line)] bg-white px-5 py-4 md:px-6">
          {error && <p role="alert" className="w-full text-sm text-red-700">{error}</p>}
          <button type="button" className="btn btn-primary" onClick={save} disabled={saving}>{saving ? 'Saving…' : lead ? 'Save changes' : 'Create lead'}</button>
          <button type="button" className="btn btn-outline" onClick={onClose} disabled={saving}>Cancel</button>
          {lead && (
            <button type="button" className="ml-auto text-sm font-semibold text-red-700 hover:underline" onClick={remove} disabled={saving}>Delete lead</button>
          )}
        </div>
      </div>
    </div>
  );
}

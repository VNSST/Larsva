'use client';

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  PAYMENT_STATUSES,
  SERVICES,
  SOURCES,
  STAGES,
  SUPPORT_BILLING,
  emptyLead,
  type Lead,
  type LeadInput,
  type Stage,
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

/* ---------------- pages and when they appear ---------------- */

type PageId = 'contact' | 'followup' | 'quote' | 'payment' | 'delivery' | 'activity';

const PAGES: { id: PageId; label: string; hint: string }[] = [
  { id: 'contact', label: 'Contact', hint: 'Who is this lead?' },
  { id: 'followup', label: 'Follow-up', hint: 'When to call back and who owns it' },
  { id: 'quote', label: 'Quote', hint: 'What we quoted and the timeframe' },
  { id: 'payment', label: 'Payment', hint: 'Money agreed and received' },
  { id: 'delivery', label: 'Delivery', hint: 'Who delivers and the support plan' },
  { id: 'activity', label: 'Activity', hint: 'Notes, emails and history' },
];

const stageIndex = (s: Stage) => STAGES.findIndex((x) => x.id === s);

/** Pages shown for a stage. Later stages keep the earlier pages so nothing already entered is hidden. */
function pagesFor(stage: Stage, form: LeadInput, isNew: boolean): PageId[] {
  if (isNew) return ['contact'];
  if (stage === 'not_converted') {
    const hadQuote = form.quotedPrice !== null || form.quotations.length > 0;
    return ['contact', 'followup', ...(hadQuote ? (['quote'] as PageId[]) : []), 'activity'];
  }
  const i = stageIndex(stage);
  const list: PageId[] = ['contact'];
  if (i >= stageIndex('contacted')) list.push('followup');
  if (i >= stageIndex('quoted')) list.push('quote');
  if (i >= stageIndex('payment_pending')) list.push('payment');
  if (stage === 'converted') list.push('delivery');
  list.push('activity');
  return list;
}

/** The page that matters most at each stage, opened first. */
const LANDING: Record<Stage, PageId> = {
  new: 'contact',
  contacted: 'followup',
  follow_up: 'followup',
  quoted: 'quote',
  payment_pending: 'payment',
  converted: 'delivery',
  not_converted: 'activity',
};

/* ---------------- small building blocks ---------------- */

const uid = () => Math.random().toString(36).slice(2, 10);
const input = 'form-input !min-h-[46px] !py-2.5 text-[0.95rem]';

function Field({ label, children, wide, hint }: { label: string; children: ReactNode; wide?: boolean; hint?: string }) {
  return (
    <label className={`block ${wide ? 'sm:col-span-2' : ''}`}>
      <span className="mb-1.5 block text-sm font-semibold text-[var(--color-ink)]">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-[var(--color-ink-2)]">{hint}</span>}
    </label>
  );
}

function SourcePicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const known = SOURCES.includes(value);
  const [custom, setCustom] = useState(!known && value !== '');
  return (
    <div>
      <span className="mb-1.5 block text-sm font-semibold">Lead generated through</span>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Lead generated through">
        {SOURCES.map((s) => {
          const on = !custom && value === s;
          return (
            <button
              key={s}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => {
                if (s === 'Other') {
                  setCustom(true);
                  onChange(known ? '' : value);
                } else {
                  setCustom(false);
                  onChange(s);
                }
              }}
              className={`rounded-full border px-3.5 py-1.5 text-sm font-semibold transition-colors ${
                on || (s === 'Other' && custom)
                  ? 'border-[#0891B2] bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                  : 'border-[var(--color-line)] text-[var(--color-ink-2)] hover:border-[var(--color-ink-2)]'
              }`}
            >
              {s}
            </button>
          );
        })}
      </div>
      {custom && (
        <input className={`${input} mt-3`} autoFocus placeholder="Where did this lead come from?" value={value === 'Other' ? '' : value} onChange={(e) => onChange(e.target.value)} />
      )}
    </div>
  );
}

/* ---------------- drawer ---------------- */

export default function LeadDrawer({ lead, people, onClose, onSaved, onDeleted }: Props) {
  const isNew = !lead;
  const [form, setForm] = useState<LeadInput>(() => (lead ? { ...lead } : emptyLead()));
  const [page, setPage] = useState<PageId>(() => (lead ? LANDING[lead.stage] : 'contact'));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [activity, setActivity] = useState(lead?.activity ?? []);
  const panelRef = useRef<HTMLDivElement>(null);
  const firstFieldRef = useRef<HTMLInputElement>(null);

  const pages = useMemo(() => pagesFor(form.stage, form, isNew), [form, isNew]);
  const current = pages.includes(page) ? page : pages[0];
  const pos = pages.indexOf(current);

  useEffect(() => {
    (isNew ? firstFieldRef.current : panelRef.current)?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose, isNew]);

  const set = <K extends keyof LeadInput>(key: K, value: LeadInput[K]) => setForm((f) => ({ ...f, [key]: value }));
  const numberValue = (v: number | null) => (v === null ? '' : String(v));
  const toNumber = (v: string) => (v === '' ? null : Number(v));

  // Moving the stage forward opens the page for that stage.
  function changeStage(stage: Stage) {
    set('stage', stage);
    setPage(LANDING[stage]);
  }

  const balance =
    form.finalPrice !== null || form.quotedPrice !== null
      ? Math.max(0, (form.finalPrice ?? form.quotedPrice ?? 0) - (form.amountPaid ?? 0))
      : null;

  async function save() {
    if (!form.name.trim()) {
      setPage('contact');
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

  const meta = PAGES.find((p) => p.id === current)!;

  return (
    <div className="fixed inset-0 z-[60] flex justify-end" role="dialog" aria-modal="true" aria-labelledby="drawer-title">
      <button type="button" aria-label="Close" className="absolute inset-0 bg-[rgba(7,11,36,0.55)] backdrop-blur-[2px]" onClick={onClose} />
      <div ref={panelRef} tabIndex={-1} className="relative flex h-full w-full max-w-[640px] flex-col bg-white shadow-2xl outline-none">
        {/* Header */}
        <div className="bg-[var(--color-dark)] px-5 pb-4 pt-5 text-white md:px-7">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#7DE8F5]">{isNew ? 'New lead' : 'Lead'}</p>
              <h2 id="drawer-title" className="mt-1 truncate text-2xl font-bold">{form.name || 'Untitled lead'}</h2>
              {form.company && <p className="truncate text-sm text-white/70">{form.company}</p>}
            </div>
            <button type="button" onClick={onClose} className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-white/80 hover:bg-white/10" aria-label="Close">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
            </button>
          </div>

          {/* Stage: where this lead is in the pipeline */}
          {!isNew && (
            <label className="mt-4 flex items-center gap-3">
              <span className="text-sm text-white/70">Stage</span>
              <span className="relative flex-1">
                <select
                  value={form.stage}
                  onChange={(e) => changeStage(e.target.value as Stage)}
                  className={`stage-pill stage-${form.stage} w-full appearance-none rounded-lg border-0 py-2.5 pl-3 pr-9 font-display text-sm font-bold`}
                  aria-label="Stage"
                >
                  {STAGES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                </select>
                <svg className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="M3 4.5L6 7.5L9 4.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
              </span>
            </label>
          )}
        </div>

        {/* Page tabs */}
        {pages.length > 1 && (
          <nav className="flex gap-1 overflow-x-auto border-b border-[var(--color-line)] px-3 md:px-5" role="tablist" aria-label="Lead pages">
            {pages.map((id, i) => {
              const p = PAGES.find((x) => x.id === id)!;
              const on = id === current;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  onClick={() => setPage(id)}
                  className={`relative shrink-0 px-3 py-3.5 text-sm font-semibold transition-colors ${on ? 'text-[var(--color-ink)]' : 'text-[var(--color-ink-2)] hover:text-[var(--color-ink)]'}`}
                >
                  <span className={`mr-1.5 inline-flex h-5 w-5 items-center justify-center rounded-full text-[0.7rem] ${on ? 'bg-[var(--color-dark)] text-white' : 'bg-[var(--color-bg-alt)]'}`}>{i + 1}</span>
                  {p.label}
                  {on && <span className="absolute inset-x-2 bottom-0 h-[3px] rounded-full bg-gradient-to-r from-[var(--color-brand-cyan)] to-[var(--color-brand-green)]" />}
                </button>
              );
            })}
          </nav>
        )}

        {/* Current page */}
        <div className="flex-1 overflow-y-auto px-5 py-6 md:px-7" role="tabpanel" aria-label={meta.label}>
          <p className="mb-5 text-sm text-[var(--color-ink-2)]">{isNew ? 'Just the basics for now. You can add the rest as the lead moves forward.' : meta.hint}</p>

          {current === 'contact' && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Name *">
                <input ref={firstFieldRef} className={input} value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="Full name" />
              </Field>
              <Field label="Company"><input className={input} value={form.company} onChange={(e) => set('company', e.target.value)} placeholder="Company name" /></Field>
              <Field label="Email"><input className={input} type="email" value={form.email} onChange={(e) => set('email', e.target.value)} placeholder="name@company.com" /></Field>
              <Field label="Mobile"><input className={input} type="tel" value={form.mobile} onChange={(e) => set('mobile', e.target.value)} placeholder="+91 98765 43210" /></Field>
              <div className="sm:col-span-2">
                <SourcePicker value={form.source} onChange={(v) => set('source', v)} />
              </div>
              <Field label="Description" wide>
                <textarea className={`${input} !min-h-[96px]`} rows={3} value={form.description} onChange={(e) => set('description', e.target.value)} placeholder="What do they need? Anything useful from the first conversation." />
              </Field>
            </div>
          )}

          {current === 'followup' && (
            <div className="grid gap-4 sm:grid-cols-2">
              {form.description && (
                <div className="card-muted px-4 py-3 sm:col-span-2">
                  <span className="text-xs font-semibold uppercase tracking-wide text-[var(--color-ink-2)]">Description</span>
                  <p className="mt-1 line-clamp-3 whitespace-pre-line text-[0.95rem]">{form.description}</p>
                  <button type="button" className="mt-1 text-sm font-semibold text-[var(--color-accent)] hover:underline" onClick={() => setPage('contact')}>Edit on Contact</button>
                </div>
              )}
              <Field label="Next follow-up">
                <input className={input} type="date" value={form.nextFollowUp} onChange={(e) => set('nextFollowUp', e.target.value)} />
                <span className="mt-2 flex flex-wrap gap-1.5">
                  {[['Today', 0], ['Tomorrow', 1], ['In 3 days', 3], ['Next week', 7]].map(([label, days]) => (
                    <button
                      key={label}
                      type="button"
                      className="rounded-md border border-[var(--color-line)] px-2 py-1 text-xs font-semibold text-[var(--color-ink-2)] hover:border-[var(--color-ink-2)]"
                      onClick={() => {
                        const d = new Date(`${todayIST()}T00:00:00`);
                        d.setDate(d.getDate() + Number(days));
                        set('nextFollowUp', d.toLocaleDateString('en-CA'));
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </span>
              </Field>
              <Field label="Lead handled by">
                <input className={input} list="lead-people" value={form.handledBy} onChange={(e) => set('handledBy', e.target.value)} placeholder="Name" />
              </Field>
            </div>
          )}

          {current === 'quote' && (
            <div className="flex flex-col gap-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Quoted amount (₹)">
                  <input className={input} type="number" min={0} inputMode="decimal" value={numberValue(form.quotedPrice)} onChange={(e) => set('quotedPrice', toNumber(e.target.value))} placeholder="e.g. 150000" />
                </Field>
                <Field label="Timeframe">
                  <input className={input} value={form.timeframe} onChange={(e) => set('timeframe', e.target.value)} placeholder="e.g. 6 weeks" />
                </Field>
              </div>
              <div>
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
                        className={`rounded-full border px-3.5 py-1.5 text-sm font-semibold transition-colors ${on ? 'border-[#0891B2] bg-[var(--color-accent-soft)] text-[var(--color-accent)]' : 'border-[var(--color-line)] text-[var(--color-ink-2)] hover:border-[var(--color-ink-2)]'}`}
                      >
                        {on && '✓ '}{s.label}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div>
                <span className="mb-1.5 block text-sm font-semibold">Quote details</span>
                <div className="flex flex-col gap-2">
                  {form.quotations.map((q, i) => (
                    <div key={q.id} className="grid gap-2 sm:grid-cols-[1fr_1.5fr_auto]">
                      <input className={input} placeholder="e.g. Quote v1" value={q.label} onChange={(e) => set('quotations', form.quotations.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} aria-label="Quote name" />
                      <input className={input} placeholder="Link to the quote (Google Doc, PDF)" value={q.url} onChange={(e) => set('quotations', form.quotations.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)))} aria-label="Quote link" />
                      <div className="flex gap-1">
                        {q.url && <a href={/^https?:\/\//.test(q.url) ? q.url : `https://${q.url}`} target="_blank" rel="noopener noreferrer" className="btn btn-outline btn-sm !px-3">Open</a>}
                        <button type="button" className="btn btn-outline btn-sm !px-3" aria-label="Remove quote" onClick={() => set('quotations', form.quotations.filter((_, j) => j !== i))}>✕</button>
                      </div>
                    </div>
                  ))}
                  <button type="button" className="link-arrow self-start" onClick={() => set('quotations', [...form.quotations, { id: uid(), date: todayIST(), label: `Quote v${form.quotations.length + 1}`, url: '', amount: form.quotedPrice }])}>
                    + Add a quote link
                  </button>
                </div>
              </div>
            </div>
          )}

          {current === 'payment' && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Final price (₹)" hint={form.quotedPrice !== null ? `Quoted ${money(form.quotedPrice)}` : undefined}>
                <input className={input} type="number" min={0} inputMode="decimal" value={numberValue(form.finalPrice)} onChange={(e) => set('finalPrice', toNumber(e.target.value))} />
              </Field>
              <Field label="Amount received (₹)">
                <input className={input} type="number" min={0} inputMode="decimal" value={numberValue(form.amountPaid)} onChange={(e) => set('amountPaid', toNumber(e.target.value))} />
              </Field>
              <Field label="Payment status">
                <select className={input} value={form.paymentStatus} onChange={(e) => set('paymentStatus', e.target.value as LeadInput['paymentStatus'])}>
                  {PAYMENT_STATUSES.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
                </select>
              </Field>
              <div className="card-glow flex flex-col justify-center px-4 py-3">
                <span className="text-xs font-semibold uppercase tracking-wide text-[var(--color-ink-2)]">Balance due</span>
                <span className="font-display text-2xl font-bold">{money(balance)}</span>
              </div>
              <Field label="Payment details" wide>
                <input className={input} value={form.paymentNotes} onChange={(e) => set('paymentNotes', e.target.value)} placeholder="e.g. 50% advance by UPI on 12 Dec, invoice #24" />
              </Field>
            </div>
          )}

          {current === 'delivery' && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Task delivered by" wide>
                <input className={input} list="lead-people" value={form.deliveredBy} onChange={(e) => set('deliveredBy', e.target.value)} placeholder="Name" />
              </Field>
              <Field label="Free support (months)">
                <input className={input} type="number" min={0} value={numberValue(form.supportFreeMonths)} onChange={(e) => set('supportFreeMonths', toNumber(e.target.value))} />
              </Field>
              <Field label="Paid support after that">
                <select className={input} value={form.supportBilling} onChange={(e) => set('supportBilling', e.target.value as LeadInput['supportBilling'])}>
                  {SUPPORT_BILLING.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}
                </select>
              </Field>
              {form.supportBilling !== 'none' && (
                <Field label={`Support amount ${form.supportBilling === 'monthly' ? 'per month' : 'per year'} (₹)`}>
                  <input className={input} type="number" min={0} value={numberValue(form.supportAmount)} onChange={(e) => set('supportAmount', toNumber(e.target.value))} />
                </Field>
              )}
            </div>
          )}

          {current === 'activity' && lead && (
            <div className="flex flex-col gap-6">
              <div>
                <span className="mb-1.5 block text-sm font-semibold">Add a note</span>
                <div className="flex gap-2">
                  <input className={input} placeholder="e.g. Called, will decide by Friday" value={note} onChange={(e) => setNote(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), postNote())} />
                  <button type="button" className="btn btn-outline btn-sm shrink-0" onClick={postNote} disabled={!note.trim()}>Add</button>
                </div>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-sm font-semibold">Emails</span>
                  {form.email && (
                    <a className="text-sm font-semibold text-[var(--color-accent)] hover:underline" href={`mailto:${form.email}?subject=${encodeURIComponent('Larsva – your requirement')}`}>
                      ✉ Write to {form.name.split(' ')[0] || 'lead'}
                    </a>
                  )}
                </div>
                <div className="flex flex-col gap-2">
                  {form.emails.map((m, i) => (
                    <div key={m.id} className="grid gap-2 sm:grid-cols-[140px_1fr_auto]">
                      <input className={input} type="date" value={m.date} onChange={(e) => set('emails', form.emails.map((x, j) => (j === i ? { ...x, date: e.target.value } : x)))} aria-label="Email date" />
                      <input className={input} placeholder="Subject, e.g. Proposal sent" value={m.subject} onChange={(e) => set('emails', form.emails.map((x, j) => (j === i ? { ...x, subject: e.target.value } : x)))} aria-label="Email subject" />
                      <button type="button" className="btn btn-outline btn-sm !px-3" aria-label="Remove email" onClick={() => set('emails', form.emails.filter((_, j) => j !== i))}>✕</button>
                    </div>
                  ))}
                  <button type="button" className="link-arrow self-start" onClick={() => set('emails', [...form.emails, { id: uid(), date: todayIST(), subject: '', link: '', note: '' }])}>
                    + Log an email
                  </button>
                </div>
              </div>

              <div>
                <span className="mb-3 block text-sm font-semibold">History</span>
                <ol className="flex flex-col gap-3 border-l-2 border-[var(--color-line)] pl-4">
                  {[...activity].reverse().map((a) => (
                    <li key={a.id} className="relative">
                      <span className={`absolute -left-[23px] top-1.5 h-3 w-3 rounded-full border-2 border-white ${a.auto ? 'bg-[#94A3B8]' : 'bg-gradient-to-br from-[var(--color-brand-cyan)] to-[var(--color-brand-green)]'}`} aria-hidden="true" />
                      <p className={a.auto ? 'text-sm text-[var(--color-ink-2)]' : 'text-[0.95rem]'}>{a.text}</p>
                      <p className="text-xs text-[var(--color-ink-2)]">{niceDateTime(a.at)}</p>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          )}

          <datalist id="lead-people">{people.map((p) => <option key={p} value={p} />)}</datalist>
        </div>

        {/* Footer: page navigation and save */}
        <div className="border-t border-[var(--color-line)] bg-white px-5 py-4 md:px-7">
          {error && <p role="alert" className="mb-3 text-sm text-red-700">{error}</p>}
          <div className="flex items-center gap-3">
            {pos > 0 && (
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setPage(pages[pos - 1])}>← {PAGES.find((p) => p.id === pages[pos - 1])!.label}</button>
            )}
            {lead && pos === 0 && (
              <button type="button" className="text-sm font-semibold text-red-700 hover:underline" onClick={remove} disabled={saving}>Delete</button>
            )}
            <div className="ml-auto flex items-center gap-3">
              {pos < pages.length - 1 && (
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setPage(pages[pos + 1])}>{PAGES.find((p) => p.id === pages[pos + 1])!.label} →</button>
              )}
              <button type="button" className="btn btn-primary btn-sm" onClick={save} disabled={saving}>
                {saving ? 'Saving…' : isNew ? 'Create lead' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

'use client';

import Image from 'next/image';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { SERVICES, STAGES, serviceLabel, stageLabel, type Lead, type Stage, type StorageKind } from '@/lib/leads/types';
import { fetchLeads, logout, saveLeadAction } from './actions';
import LeadDrawer from './LeadDrawer';
import { dealValue, followUpState, initials, isOpen, money, moneyShort, niceDate, todayIST, toCsv } from './format';

type View = 'board' | 'list';
type SortKey = 'updated' | 'name' | 'value' | 'followUp';

function FollowUpBadge({ lead }: { lead: Lead }) {
  const state = followUpState(lead);
  if (!state) return null;
  const styles = {
    overdue: 'bg-red-50 text-red-700 border-red-200',
    today: 'bg-amber-50 text-amber-800 border-amber-200',
    upcoming: 'bg-[var(--color-bg-alt)] text-[var(--color-ink-2)] border-[var(--color-line)]',
  }[state];
  const text = state === 'overdue' ? `Overdue · ${niceDate(lead.nextFollowUp)}` : state === 'today' ? 'Follow up today' : `Follow up ${niceDate(lead.nextFollowUp)}`;
  return <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold ${styles}`}>{text}</span>;
}

function Avatar({ name }: { name: string }) {
  if (!name) return null;
  return (
    <span title={`Handled by ${name}`} className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-[var(--color-brand-cyan)] to-[var(--color-brand-green)] text-[0.7rem] font-bold text-[var(--color-dark)]">
      {initials(name)}
    </span>
  );
}

export default function LeadsApp() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [storage, setStorage] = useState<StorageKind>('sheets');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<View>('board');
  const [query, setQuery] = useState('');
  const [stageFilter, setStageFilter] = useState<Stage | 'all'>('all');
  const [serviceFilter, setServiceFilter] = useState('all');
  const [ownerFilter, setOwnerFilter] = useState('all');
  const [dueOnly, setDueOnly] = useState(false);
  const [sort, setSort] = useState<SortKey>('updated');
  const [editing, setEditing] = useState<Lead | 'new' | null>(null);
  const [dragOver, setDragOver] = useState<Stage | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetchLeads();
    setLoading(false);
    if (!res.ok) return setError(res.error);
    setError(null);
    setLeads(res.data.leads);
    setStorage(res.data.storage);
  }, []);

  useEffect(() => {
    load();
    try {
      const v = localStorage.getItem('leads-view');
      if (v === 'board' || v === 'list') setView(v);
    } catch {
      /* storage unavailable */
    }
  }, [load]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  const chooseView = (v: View) => {
    setView(v);
    try {
      localStorage.setItem('leads-view', v);
    } catch {
      /* storage unavailable */
    }
  };

  const people = useMemo(
    () => [...new Set(leads.flatMap((l) => [l.handledBy, l.deliveredBy]).filter(Boolean))].sort(),
    [leads],
  );

  /* ---------- numbers ---------- */
  const stats = useMemo(() => {
    const today = todayIST();
    const open = leads.filter(isOpen);
    const converted = leads.filter((l) => l.stage === 'converted');
    const closed = converted.length + leads.filter((l) => l.stage === 'not_converted').length;
    const pending = leads
      .filter((l) => l.stage === 'converted' || l.stage === 'payment_pending')
      .reduce((sum, l) => sum + Math.max(0, dealValue(l) - (l.amountPaid ?? 0)), 0);
    return {
      total: leads.length,
      openCount: open.length,
      pipeline: open.reduce((s, l) => s + (l.quotedPrice ?? 0), 0),
      convertedCount: converted.length,
      revenue: converted.reduce((s, l) => s + dealValue(l), 0),
      rate: closed ? Math.round((converted.length / closed) * 100) : null,
      due: open.filter((l) => l.nextFollowUp && l.nextFollowUp <= today).length,
      pending,
    };
  }, [leads]);

  const byStage = useMemo(() => Object.fromEntries(STAGES.map((s) => [s.id, leads.filter((l) => l.stage === s.id).length])), [leads]);

  /* ---------- filtering ---------- */
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const today = todayIST();
    const list = leads.filter((l) => {
      if (stageFilter !== 'all' && l.stage !== stageFilter) return false;
      if (serviceFilter !== 'all' && !l.services.includes(serviceFilter as Lead['services'][number])) return false;
      if (ownerFilter !== 'all' && l.handledBy !== ownerFilter && l.deliveredBy !== ownerFilter) return false;
      if (dueOnly && !(isOpen(l) && l.nextFollowUp && l.nextFollowUp <= today)) return false;
      if (!q) return true;
      return [l.name, l.email, l.company, l.mobile, l.description, l.source, l.handledBy, l.deliveredBy].some((v) => v.toLowerCase().includes(q));
    });
    const sorted = [...list];
    if (sort === 'name') sorted.sort((a, b) => a.name.localeCompare(b.name));
    if (sort === 'value') sorted.sort((a, b) => dealValue(b) - dealValue(a));
    if (sort === 'followUp') sorted.sort((a, b) => (a.nextFollowUp || '9999').localeCompare(b.nextFollowUp || '9999'));
    if (sort === 'updated') sorted.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    return sorted;
  }, [leads, query, stageFilter, serviceFilter, ownerFilter, dueOnly, sort]);

  const anyFilter = query || stageFilter !== 'all' || serviceFilter !== 'all' || ownerFilter !== 'all' || dueOnly;

  /* ---------- actions ---------- */
  function upsert(lead: Lead) {
    setLeads((ls) => (ls.some((l) => l.id === lead.id) ? ls.map((l) => (l.id === lead.id ? lead : l)) : [lead, ...ls]));
  }

  async function moveTo(lead: Lead, stage: Stage) {
    if (lead.stage === stage) return;
    const previous = lead;
    upsert({ ...lead, stage }); // optimistic
    const res = await saveLeadAction({ ...lead, stage });
    if (!res.ok) {
      upsert(previous);
      setToast(res.error);
      return;
    }
    upsert(res.data);
    setToast(`${lead.name} moved to ${stageLabel(stage)}`);
  }

  function exportCsv() {
    const blob = new Blob([toCsv(filtered)], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `larsva-leads-${todayIST()}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  const kpis = [
    { label: 'Total leads', value: String(stats.total), hint: `${stats.openCount} open` },
    { label: 'Open pipeline', value: moneyShort(stats.pipeline), hint: 'quoted, not yet closed' },
    { label: 'Converted', value: String(stats.convertedCount), hint: stats.rate === null ? 'no closed leads yet' : `${stats.rate}% win rate` },
    { label: 'Revenue won', value: moneyShort(stats.revenue), hint: `${moneyShort(stats.pending)} still to collect` },
    { label: 'Follow-ups due', value: String(stats.due), hint: 'today or overdue', alert: stats.due > 0 },
  ];

  return (
    <div className="min-h-screen bg-[var(--color-bg-alt)]">
      {/* App bar */}
      <header className="sticky top-0 z-40 bg-[var(--color-dark)] text-white">
        <div className="mx-auto flex h-16 max-w-[1500px] items-center gap-3 px-4 md:px-6">
          <Image src="/images/larsva-logo.png" alt="Larsva" width={36} height={36} className="h-9 w-9 rounded-md" />
          <div className="mr-auto leading-tight">
            <h1 className="font-display text-base font-bold">Leads</h1>
            <p className="text-xs text-white/60">Larsva pipeline</p>
          </div>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setEditing('new')}>+ New lead</button>
          <form action={logout}>
            <button type="submit" className="inline-flex h-11 items-center rounded-lg px-2 text-sm font-semibold text-white/75 hover:bg-white/10 hover:text-white sm:px-3">Sign out</button>
          </form>
        </div>
      </header>

      <main className="mx-auto max-w-[1500px] px-4 pb-16 pt-6 md:px-6">
        {storage === 'file' && (
          <p className="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <b>Saving to a local file.</b> Google Sheets isn’t connected here, so leads are stored on this server only and may be lost when the site is redeployed.
            Set GOOGLE_CLIENT_EMAIL, GOOGLE_PRIVATE_KEY and GOOGLE_SHEET_ID to store them in a “Leads” tab of your Google Sheet.
          </p>
        )}
        {error && (
          <p role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error} <button type="button" className="font-semibold underline" onClick={load}>Retry</button>
          </p>
        )}

        {/* KPIs */}
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
          {kpis.map((k) => (
            <li key={k.label} className={`card px-5 py-4 ${k.alert ? '!border-red-200' : ''}`}>
              <p className="text-sm font-medium text-[var(--color-ink-2)]">{k.label}</p>
              <p className={`mt-1 font-display text-2xl font-bold tracking-tight md:text-[1.75rem] ${k.alert ? 'text-red-700' : ''}`}>{loading ? '…' : k.value}</p>
              <p className="mt-0.5 text-xs text-[var(--color-ink-2)]">{k.hint}</p>
            </li>
          ))}
        </ul>

        {/* Pipeline bar */}
        {leads.length > 0 && (
          <div className="card mt-4 px-5 py-4">
            <div className="flex h-3 overflow-hidden rounded-full bg-[var(--color-bg-alt)]" aria-hidden="true">
              {STAGES.map((s) => byStage[s.id] > 0 && (
                <span key={s.id} className={`stage-bar stage-${s.id}`} style={{ width: `${(byStage[s.id] / leads.length) * 100}%` }} title={`${s.label}: ${byStage[s.id]}`} />
              ))}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={() => setStageFilter('all')} className={`rounded-full border px-3 py-1 text-sm font-semibold ${stageFilter === 'all' ? 'border-[var(--color-ink)] bg-[var(--color-ink)] text-white' : 'border-[var(--color-line)] text-[var(--color-ink-2)]'}`}>
                All · {leads.length}
              </button>
              {STAGES.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  aria-pressed={stageFilter === s.id}
                  onClick={() => setStageFilter(stageFilter === s.id ? 'all' : s.id)}
                  className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-sm font-semibold ${stageFilter === s.id ? 'border-[var(--color-ink)] text-[var(--color-ink)]' : 'border-[var(--color-line)] text-[var(--color-ink-2)]'}`}
                >
                  <span className={`stage-dot stage-${s.id}`} aria-hidden="true" />
                  {s.label} · {byStage[s.id]}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Toolbar */}
        <div className="mt-5 flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <svg className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--color-ink-2)]" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
            <input type="search" className="form-input !min-h-[46px] !pl-10" placeholder="Search name, company, email, phone…" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search leads" />
          </div>
          <div className="flex flex-wrap gap-2">
            <select className="form-input !min-h-[46px] !w-auto" value={serviceFilter} onChange={(e) => setServiceFilter(e.target.value)} aria-label="Filter by service">
              <option value="all">All services</option>
              {SERVICES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select>
            <select className="form-input !min-h-[46px] !w-auto" value={ownerFilter} onChange={(e) => setOwnerFilter(e.target.value)} aria-label="Filter by person">
              <option value="all">Everyone</option>
              {people.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
            <button type="button" aria-pressed={dueOnly} onClick={() => setDueOnly(!dueOnly)} className={`btn btn-sm ${dueOnly ? 'btn-primary' : 'btn-outline'}`}>
              Due follow-ups{stats.due ? ` · ${stats.due}` : ''}
            </button>
            {view === 'list' && (
              <select className="form-input !min-h-[46px] !w-auto" value={sort} onChange={(e) => setSort(e.target.value as SortKey)} aria-label="Sort">
                <option value="updated">Recently updated</option>
                <option value="followUp">Next follow-up</option>
                <option value="value">Highest value</option>
                <option value="name">Name A–Z</option>
              </select>
            )}
            <div className="inline-flex rounded-[10px] border border-[var(--color-line)] bg-white p-1" role="tablist" aria-label="View">
              {(['board', 'list'] as View[]).map((v) => (
                <button key={v} type="button" role="tab" aria-selected={view === v} onClick={() => chooseView(v)} className={`rounded-md px-3 py-1.5 text-sm font-semibold capitalize ${view === v ? 'bg-[var(--color-dark)] text-white' : 'text-[var(--color-ink-2)]'}`}>
                  {v}
                </button>
              ))}
            </div>
            <button type="button" className="btn btn-outline btn-sm" onClick={exportCsv} disabled={!filtered.length}>Export CSV</button>
          </div>
        </div>

        {anyFilter && (
          <p className="mt-3 text-sm text-[var(--color-ink-2)]">
            Showing {filtered.length} of {leads.length} leads ·{' '}
            <button type="button" className="font-semibold text-[var(--color-accent)] underline" onClick={() => { setQuery(''); setStageFilter('all'); setServiceFilter('all'); setOwnerFilter('all'); setDueOnly(false); }}>
              Clear filters
            </button>
          </p>
        )}

        {/* Empty state */}
        {!loading && leads.length === 0 && !error && (
          <div className="card mt-6 flex flex-col items-center px-6 py-16 text-center">
            <p className="font-display text-2xl font-bold">No leads yet</p>
            <p className="mt-2 max-w-[440px] text-[var(--color-ink-2)]">Add your first lead, or wait for the next “Book a demo” request: website submissions appear here automatically.</p>
            <button type="button" className="btn btn-primary mt-6" onClick={() => setEditing('new')}>+ Add a lead</button>
          </div>
        )}

        {/* Board */}
        {leads.length > 0 && view === 'board' && (
          <div className="mt-5 flex gap-4 overflow-x-auto pb-4">
            {STAGES.filter((s) => stageFilter === 'all' || s.id === stageFilter).map((s) => {
              const column = filtered.filter((l) => l.stage === s.id);
              const value = column.reduce((sum, l) => sum + dealValue(l), 0);
              return (
                <section
                  key={s.id}
                  aria-label={`${s.label}, ${column.length} leads`}
                  onDragOver={(e) => { e.preventDefault(); setDragOver(s.id); }}
                  onDragLeave={() => setDragOver((d) => (d === s.id ? null : d))}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragOver(null);
                    const lead = leads.find((l) => l.id === e.dataTransfer.getData('text/plain'));
                    if (lead) moveTo(lead, s.id);
                  }}
                  className={`flex w-[290px] shrink-0 flex-col rounded-2xl border-2 bg-[#E9F1F5] p-3 transition-colors ${dragOver === s.id ? 'border-[#0891B2] bg-[var(--color-accent-soft)]' : 'border-transparent'}`}
                >
                  <div className="mb-3 flex items-center justify-between px-1">
                    <h2 className="flex items-center gap-2 font-display text-sm font-bold">
                      <span className={`stage-dot stage-${s.id}`} aria-hidden="true" />
                      {s.label}
                      <span className="rounded-full bg-white px-2 text-xs text-[var(--color-ink-2)]">{column.length}</span>
                    </h2>
                    {value > 0 && <span className="text-xs font-semibold text-[var(--color-ink-2)]">{moneyShort(value)}</span>}
                  </div>
                  <ul className="flex min-h-[80px] flex-col gap-2.5">
                    {column.map((l) => (
                      <li key={l.id}>
                        <article
                          draggable
                          onDragStart={(e) => e.dataTransfer.setData('text/plain', l.id)}
                          className="group cursor-grab rounded-xl border border-[var(--color-line)] bg-white p-3.5 shadow-[0_1px_2px_rgba(11,18,48,0.06)] transition-shadow hover:shadow-[0_10px_24px_-14px_rgba(11,18,48,0.35)] active:cursor-grabbing"
                        >
                          <button type="button" onClick={() => setEditing(l)} className="block w-full text-left">
                            <p className="font-display font-bold leading-snug">{l.name}</p>
                            {l.company && <p className="text-sm text-[var(--color-ink-2)]">{l.company}</p>}
                          </button>
                          {l.services.length > 0 && (
                            <div className="mt-2 flex flex-wrap gap-1">
                              {l.services.map((sv) => <span key={sv} className="rounded-md bg-[var(--color-bg-alt)] px-1.5 py-0.5 text-[0.7rem] font-semibold text-[var(--color-ink-2)]">{serviceLabel(sv)}</span>)}
                            </div>
                          )}
                          <div className="mt-2.5 flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold">{l.quotedPrice !== null || l.finalPrice !== null ? money(dealValue(l)) : ''}</span>
                            <Avatar name={l.handledBy} />
                          </div>
                          <div className="mt-2 flex items-center justify-between gap-2">
                            <FollowUpBadge lead={l} />
                            {/* Keyboard and touch friendly alternative to dragging */}
                            <select
                              aria-label={`Move ${l.name} to stage`}
                              value={l.stage}
                              onChange={(e) => moveTo(l, e.target.value as Stage)}
                              className="ml-auto rounded-md border border-transparent bg-transparent py-0.5 text-xs font-semibold text-[var(--color-ink-2)] hover:border-[var(--color-line)]"
                            >
                              {STAGES.map((st) => <option key={st.id} value={st.id}>{st.label}</option>)}
                            </select>
                          </div>
                        </article>
                      </li>
                    ))}
                    {column.length === 0 && <li className="rounded-xl border-2 border-dashed border-[#CFDCE5] px-3 py-6 text-center text-xs text-[var(--color-ink-2)]">Drop a lead here</li>}
                  </ul>
                </section>
              );
            })}
          </div>
        )}

        {/* List */}
        {leads.length > 0 && view === 'list' && (
          <div className="card mt-5 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] text-left text-sm">
                <thead className="bg-[var(--color-bg-alt)] text-xs uppercase tracking-wide text-[var(--color-ink-2)]">
                  <tr>
                    {['Lead', 'Stage', 'Services', 'Source', 'Value', 'Paid', 'Handled by', 'Delivered by', 'Follow-up'].map((h) => (
                      <th key={h} scope="col" className="px-4 py-3 font-semibold">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((l) => (
                    <tr key={l.id} className="cursor-pointer border-t border-[var(--color-line)] hover:bg-[#F7FBFD]" onClick={() => setEditing(l)}>
                      <td className="px-4 py-3">
                        <button type="button" className="text-left" onClick={(e) => { e.stopPropagation(); setEditing(l); }}>
                          <span className="block font-display font-bold">{l.name}</span>
                          <span className="block text-[var(--color-ink-2)]">{[l.company, l.email || l.mobile].filter(Boolean).join(' · ')}</span>
                        </button>
                      </td>
                      <td className="px-4 py-3"><span className={`stage-pill stage-${l.stage} rounded-full px-2.5 py-1 text-xs font-semibold`}>{stageLabel(l.stage)}</span></td>
                      <td className="px-4 py-3 text-[var(--color-ink-2)]">{l.services.map(serviceLabel).join(', ') || '—'}</td>
                      <td className="px-4 py-3 text-[var(--color-ink-2)]">{l.source || '—'}</td>
                      <td className="px-4 py-3 font-semibold">{l.quotedPrice !== null || l.finalPrice !== null ? money(dealValue(l)) : '—'}</td>
                      <td className="px-4 py-3">{money(l.amountPaid)}</td>
                      <td className="px-4 py-3">{l.handledBy || '—'}</td>
                      <td className="px-4 py-3">{l.deliveredBy || '—'}</td>
                      <td className="px-4 py-3"><FollowUpBadge lead={l} /></td>
                    </tr>
                  ))}
                  {filtered.length === 0 && (
                    <tr><td colSpan={9} className="px-4 py-10 text-center text-[var(--color-ink-2)]">No leads match these filters.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>

      {editing && (
        <LeadDrawer
          key={editing === 'new' ? 'new' : editing.id}
          lead={editing === 'new' ? null : editing}
          people={people}
          onClose={() => setEditing(null)}
          onSaved={(lead, close) => {
            upsert(lead);
            if (close) {
              setEditing(null);
              setToast(`Saved ${lead.name}`);
            }
          }}
          onDeleted={(id) => {
            setLeads((ls) => ls.filter((l) => l.id !== id));
            setEditing(null);
            setToast('Lead deleted');
          }}
        />
      )}

      {toast && (
        <div role="status" className="fixed bottom-5 left-1/2 z-[70] -translate-x-1/2 rounded-xl bg-[var(--color-dark)] px-4 py-3 text-sm font-semibold text-white shadow-xl">
          {toast}
        </div>
      )}
    </div>
  );
}

// Storage for the leads manager.
// Default: a JSON file on the server. In production it lives in ~/larsva-data/, outside the
// deployed site folder, so redeploys don't wipe it; each write also keeps a backup copy.
// Set LEADS_DATA_FILE to choose another path.
// Optional: set LEADS_STORAGE=sheets (plus GOOGLE_CLIENT_EMAIL, GOOGLE_PRIVATE_KEY, GOOGLE_SHEET_ID)
// to keep leads in a "Leads" tab of a Google Sheet instead.
import { randomUUID } from 'crypto';
import { promises as fs } from 'fs';
import os from 'os';
import path from 'path';
import { google, type sheets_v4 } from 'googleapis';
import { googlePrivateKey } from '../googleKey';
import {
  PAYMENT_STATUSES,
  SERVICES,
  STAGES,
  SUPPORT_BILLING,
  stageLabel,
  type Activity,
  type EmailLog,
  type Lead,
  type LeadInput,
  type Quotation,
  type StorageKind,
} from './types';

export type { StorageKind };

const TAB = process.env.LEADS_SHEET_TAB || 'Leads';
const HEADER = [
  'ID', 'Created', 'Updated', 'Name', 'Email', 'Company', 'Mobile', 'Source', 'Stage', 'Services',
  'Quoted price', 'Handled by', 'Delivered by', 'Next follow-up', 'Data (do not edit)',
];
const LAST_COL = 'O';

/* ---------------- validation ---------------- */

const str = (v: unknown, max = 500) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const date = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '');
const num = (v: unknown) => {
  if (v === null || v === '' || v === undefined) return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 && n < 1e12 ? Math.round(n * 100) / 100 : null;
};
const oneOf = <T extends string>(v: unknown, list: readonly { id: T }[], fallback: T): T =>
  list.some((x) => x.id === v) ? (v as T) : fallback;
const url = (v: unknown) => {
  const s = str(v, 2000);
  return /^https?:\/\//i.test(s) ? s : s ? `https://${s}` : '';
};

function cleanInput(input: LeadInput): Omit<LeadInput, 'id'> {
  return {
    name: str(input.name, 120),
    email: str(input.email, 200),
    company: str(input.company, 160),
    mobile: str(input.mobile, 40),
    source: str(input.source, 80),
    description: str(input.description, 5000),
    stage: oneOf(input.stage, STAGES, 'new'),
    services: Array.isArray(input.services)
      ? [...new Set(input.services.filter((s) => SERVICES.some((x) => x.id === s)))]
      : [],
    timeframe: str(input.timeframe, 120),
    deadline: date(input.deadline),
    nextFollowUp: date(input.nextFollowUp),
    quotedPrice: num(input.quotedPrice),
    finalPrice: num(input.finalPrice),
    amountPaid: num(input.amountPaid),
    paymentStatus: oneOf(input.paymentStatus, PAYMENT_STATUSES, 'not_started'),
    paymentNotes: str(input.paymentNotes, 1000),
    supportFreeMonths: num(input.supportFreeMonths),
    supportBilling: oneOf(input.supportBilling, SUPPORT_BILLING, 'none'),
    supportAmount: num(input.supportAmount),
    handledBy: str(input.handledBy, 80),
    deliveredBy: str(input.deliveredBy, 80),
    emails: (Array.isArray(input.emails) ? input.emails : []).slice(0, 200).map(
      (e): EmailLog => ({ id: str(e.id, 60) || randomUUID(), date: date(e.date), subject: str(e.subject, 200), link: url(e.link), note: str(e.note, 1000) }),
    ),
    quotations: (Array.isArray(input.quotations) ? input.quotations : []).slice(0, 100).map(
      (q): Quotation => ({ id: str(q.id, 60) || randomUUID(), date: date(q.date), label: str(q.label, 160), url: url(q.url), amount: num(q.amount) }),
    ),
  };
}

/** Fills in any fields missing from older saved rows. */
function normalise(raw: Partial<Lead>): Lead {
  const base = cleanInput(raw as LeadInput);
  return {
    ...base,
    id: str(raw.id, 60),
    createdAt: str(raw.createdAt, 40) || new Date().toISOString(),
    updatedAt: str(raw.updatedAt, 40) || new Date().toISOString(),
    activity: Array.isArray(raw.activity) ? (raw.activity as Activity[]).slice(-500) : [],
  };
}

/* ---------------- backends ---------------- */

interface Backend {
  kind: StorageKind;
  list(): Promise<Lead[]>;
  insert(lead: Lead): Promise<void>;
  update(lead: Lead): Promise<void>;
  remove(id: string): Promise<void>;
}

function sheetsConfigured() {
  return process.env.LEADS_STORAGE === 'sheets' && !!(process.env.GOOGLE_CLIENT_EMAIL && process.env.GOOGLE_PRIVATE_KEY && process.env.GOOGLE_SHEET_ID);
}

function sheetsBackend(): Backend {
  const spreadsheetId = process.env.GOOGLE_SHEET_ID as string;
  const auth = new google.auth.GoogleAuth({
    credentials: {
      client_email: process.env.GOOGLE_CLIENT_EMAIL,
      private_key: googlePrivateKey(),
    },
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
  });
  const sheets = google.sheets({ version: 'v4', auth });
  let sheetIdCache: number | null = null;

  // Creates the "Leads" tab with a header row the first time it is needed.
  async function sheetId(): Promise<number> {
    if (sheetIdCache !== null) return sheetIdCache;
    const meta = await sheets.spreadsheets.get({ spreadsheetId, fields: 'sheets.properties' });
    const found = meta.data.sheets?.find((s) => s.properties?.title === TAB)?.properties?.sheetId;
    if (found !== undefined && found !== null) return (sheetIdCache = found);
    const res = await sheets.spreadsheets.batchUpdate({
      spreadsheetId,
      requestBody: { requests: [{ addSheet: { properties: { title: TAB, gridProperties: { frozenRowCount: 1 } } } }] },
    });
    const id = res.data.replies?.[0]?.addSheet?.properties?.sheetId ?? 0;
    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range: `${TAB}!A1:${LAST_COL}1`,
      valueInputOption: 'RAW',
      requestBody: { values: [HEADER] },
    });
    return (sheetIdCache = id);
  }

  const toRow = (l: Lead) => [
    l.id, l.createdAt, l.updatedAt, l.name, l.email, l.company, l.mobile, l.source, stageLabel(l.stage),
    l.services.join(', '), l.quotedPrice ?? '', l.handledBy, l.deliveredBy, l.nextFollowUp, JSON.stringify(l),
  ];

  async function rows(): Promise<{ lead: Lead; row: number }[]> {
    await sheetId();
    const res = await sheets.spreadsheets.values.get({ spreadsheetId, range: `${TAB}!A2:${LAST_COL}` });
    const out: { lead: Lead; row: number }[] = [];
    (res.data.values || []).forEach((r: unknown[], i: number) => {
      const json = r[14];
      if (typeof json !== 'string' || !json) return;
      try {
        out.push({ lead: normalise(JSON.parse(json)), row: i + 2 });
      } catch {
        /* skip rows edited by hand into invalid JSON */
      }
    });
    return out;
  }

  async function rowOf(id: string) {
    const found = (await rows()).find((r) => r.lead.id === id);
    if (!found) throw new Error('Lead not found');
    return found.row;
  }

  return {
    kind: 'sheets',
    list: async () => (await rows()).map((r) => r.lead),
    async insert(lead) {
      await sheetId();
      await sheets.spreadsheets.values.append({
        spreadsheetId,
        range: `${TAB}!A:${LAST_COL}`,
        valueInputOption: 'RAW',
        insertDataOption: 'INSERT_ROWS',
        requestBody: { values: [toRow(lead)] },
      });
    },
    async update(lead) {
      const row = await rowOf(lead.id);
      await sheets.spreadsheets.values.update({
        spreadsheetId,
        range: `${TAB}!A${row}:${LAST_COL}${row}`,
        valueInputOption: 'RAW',
        requestBody: { values: [toRow(lead)] },
      });
    },
    async remove(id) {
      const row = await rowOf(id);
      const request: sheets_v4.Schema$Request = {
        deleteDimension: { range: { sheetId: await sheetId(), dimension: 'ROWS', startIndex: row - 1, endIndex: row } },
      };
      await sheets.spreadsheets.batchUpdate({ spreadsheetId, requestBody: { requests: [request] } });
    },
  };
}

function fileBackend(): Backend {
  const file =
    process.env.LEADS_DATA_FILE ||
    (process.env.NODE_ENV === 'production'
      ? path.join(os.homedir(), 'larsva-data', 'leads.json')
      : path.join(process.cwd(), '.data', 'leads.json'));
  async function read(): Promise<Lead[]> {
    try {
      return (JSON.parse(await fs.readFile(file, 'utf8')) as Partial<Lead>[]).map(normalise);
    } catch {
      return [];
    }
  }
  async function write(leads: Lead[]) {
    await fs.mkdir(path.dirname(file), { recursive: true });
    const tmp = `${file}.${process.pid}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(leads, null, 2));
    await fs.copyFile(file, `${file.replace(/\.json$/, '')}.backup.json`).catch(() => undefined); // previous version
    await fs.rename(tmp, file); // atomic replace
  }
  return {
    kind: 'file',
    list: read,
    insert: async (lead) => write([...(await read()), lead]),
    update: async (lead) => write((await read()).map((l) => (l.id === lead.id ? lead : l))),
    remove: async (id) => write((await read()).filter((l) => l.id !== id)),
  };
}

const backend = (): Backend => (sheetsConfigured() ? sheetsBackend() : fileBackend());

// One write at a time per server process, so two quick saves can't overwrite each other.
let queue: Promise<unknown> = Promise.resolve();
function serial<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.then(fn, fn);
  queue = run.catch(() => undefined);
  return run;
}

/* ---------------- public API ---------------- */

export function storageKind(): StorageKind {
  return sheetsConfigured() ? 'sheets' : 'file';
}

export async function listLeads(): Promise<Lead[]> {
  const leads = await backend().list();
  return leads.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

function log(text: string, auto = true): Activity {
  return { id: randomUUID(), at: new Date().toISOString(), text, auto };
}

/** Creates or updates a lead, logging stage, price and owner changes to its activity timeline. */
export function saveLead(input: LeadInput): Promise<Lead> {
  return serial(async () => {
    const b = backend();
    const clean = cleanInput(input);
    const now = new Date().toISOString();
    if (!input.id) {
      const lead: Lead = { ...clean, id: randomUUID(), createdAt: now, updatedAt: now, activity: [log(`Lead created (${stageLabel(clean.stage)})`)] };
      await b.insert(lead);
      return lead;
    }
    const existing = (await b.list()).find((l) => l.id === input.id);
    if (!existing) throw new Error('Lead not found');
    const changes: Activity[] = [];
    if (existing.stage !== clean.stage) changes.push(log(`Stage: ${stageLabel(existing.stage)} → ${stageLabel(clean.stage)}`));
    if (existing.quotedPrice !== clean.quotedPrice && clean.quotedPrice !== null) changes.push(log(`Quoted price set to ₹${clean.quotedPrice.toLocaleString('en-IN')}`));
    if (existing.handledBy !== clean.handledBy && clean.handledBy) changes.push(log(`Handled by ${clean.handledBy}`));
    if (existing.deliveredBy !== clean.deliveredBy && clean.deliveredBy) changes.push(log(`Delivery assigned to ${clean.deliveredBy}`));
    if (existing.paymentStatus !== clean.paymentStatus) changes.push(log(`Payment: ${PAYMENT_STATUSES.find((p) => p.id === clean.paymentStatus)?.label}`));
    const lead: Lead = { ...existing, ...clean, updatedAt: now, activity: [...existing.activity, ...changes] };
    await b.update(lead);
    return lead;
  });
}

export function addNote(id: string, text: string): Promise<Lead> {
  return serial(async () => {
    const note = str(text, 2000);
    if (!note) throw new Error('Note is empty');
    const b = backend();
    const existing = (await b.list()).find((l) => l.id === id);
    if (!existing) throw new Error('Lead not found');
    const lead: Lead = { ...existing, updatedAt: new Date().toISOString(), activity: [...existing.activity, log(note, false)] };
    await b.update(lead);
    return lead;
  });
}

export function deleteLead(id: string): Promise<void> {
  return serial(() => backend().remove(id));
}

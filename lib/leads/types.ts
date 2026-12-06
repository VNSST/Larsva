// Shared types and option lists for the leads manager.

export type StorageKind = 'sheets' | 'file';

export const STAGES = [
  { id: 'new', label: 'New' },
  { id: 'contacted', label: 'Contacted' },
  { id: 'follow_up', label: 'To follow up' },
  { id: 'quoted', label: 'Quoted' },
  { id: 'payment_pending', label: 'Payment pending' },
  { id: 'converted', label: 'Converted' },
  { id: 'not_converted', label: 'Not converted' },
] as const;
export type Stage = (typeof STAGES)[number]['id'];

export const SERVICES = [
  { id: 'website', label: 'Website' },
  { id: 'webapp', label: 'Web app' },
  { id: 'ai_automation', label: 'AI automation' },
  { id: 'hiring', label: 'Hiring solutions' },
  { id: 'training', label: 'Training' },
  { id: 'other', label: 'Other' },
] as const;
export type Service = (typeof SERVICES)[number]['id'];

export const SOURCES = ['Website form', 'Meta Ads', 'Google Ads', 'Referral', 'LinkedIn', 'Instagram', 'WhatsApp', 'Cold outreach', 'Event', 'Other'];

export const PAYMENT_STATUSES = [
  { id: 'not_started', label: 'Not started' },
  { id: 'advance_paid', label: 'Advance paid' },
  { id: 'partially_paid', label: 'Partially paid' },
  { id: 'paid', label: 'Fully paid' },
] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number]['id'];

export const SUPPORT_BILLING = [
  { id: 'none', label: 'No paid support' },
  { id: 'monthly', label: 'Monthly' },
  { id: 'annually', label: 'Annually' },
] as const;
export type SupportBilling = (typeof SUPPORT_BILLING)[number]['id'];

export interface EmailLog {
  id: string;
  date: string; // YYYY-MM-DD
  subject: string;
  link: string; // e.g. Gmail thread link
  note: string;
}

export interface Quotation {
  id: string;
  date: string;
  label: string;
  url: string;
  amount: number | null;
}

export interface Activity {
  id: string;
  at: string; // ISO timestamp
  text: string;
  auto: boolean; // true for changes the system logged itself
}

export interface Lead {
  id: string;
  createdAt: string;
  updatedAt: string;
  // Contact
  name: string;
  email: string;
  company: string;
  mobile: string;
  // Lead
  source: string;
  description: string;
  stage: Stage;
  services: Service[];
  timeframe: string;
  deadline: string; // YYYY-MM-DD or ''
  nextFollowUp: string; // YYYY-MM-DD or ''
  // Money
  quotedPrice: number | null;
  finalPrice: number | null;
  amountPaid: number | null;
  paymentStatus: PaymentStatus;
  paymentNotes: string;
  // Support
  supportFreeMonths: number | null;
  supportBilling: SupportBilling;
  supportAmount: number | null;
  // Team
  handledBy: string;
  deliveredBy: string;
  // Records
  emails: EmailLog[];
  quotations: Quotation[];
  activity: Activity[];
}

export type LeadInput = Omit<Lead, 'id' | 'createdAt' | 'updatedAt' | 'activity'> & { id?: string };

export const stageLabel = (id: string) => STAGES.find((s) => s.id === id)?.label ?? id;
export const serviceLabel = (id: string) => SERVICES.find((s) => s.id === id)?.label ?? id;

export function emptyLead(): LeadInput {
  return {
    name: '',
    email: '',
    company: '',
    mobile: '',
    source: '',
    description: '',
    stage: 'new',
    services: [],
    timeframe: '',
    deadline: '',
    nextFollowUp: '',
    quotedPrice: null,
    finalPrice: null,
    amountPaid: null,
    paymentStatus: 'not_started',
    paymentNotes: '',
    supportFreeMonths: null,
    supportBilling: 'none',
    supportAmount: null,
    handledBy: '',
    deliveredBy: '',
    emails: [],
    quotations: [],
  };
}

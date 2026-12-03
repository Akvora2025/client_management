import type {
  ClientStatus,
  InvoiceStatus,
  LinkType,
  NoteType,
  ServiceStatus,
} from "./db/schema";

export const CURRENCIES = [
  { code: "INR", label: "Indian Rupee (₹)" },
  { code: "USD", label: "US Dollar ($)" },
  { code: "EUR", label: "Euro (€)" },
  { code: "GBP", label: "British Pound (£)" },
  { code: "AED", label: "UAE Dirham (AED)" },
  { code: "SGD", label: "Singapore Dollar (S$)" },
  { code: "AUD", label: "Australian Dollar (A$)" },
  { code: "CAD", label: "Canadian Dollar (C$)" },
] as const;

export const CLIENT_STATUSES: ClientStatus[] = [
  "lead",
  "active",
  "paused",
  "completed",
  "archived",
];

export const CLIENT_STATUS_LABEL: Record<ClientStatus, string> = {
  lead: "Lead",
  active: "Active",
  paused: "Paused",
  completed: "Completed",
  archived: "Archived",
};

export const CLIENT_STATUS_TONE: Record<ClientStatus, string> = {
  lead: "info",
  active: "success",
  paused: "warning",
  completed: "neutral",
  archived: "danger",
};

export const SERVICE_STATUSES: ServiceStatus[] = [
  "active",
  "completed",
  "paused",
];

export const SERVICE_STATUS_LABEL: Record<ServiceStatus, string> = {
  active: "Active",
  completed: "Completed",
  paused: "Paused",
};

export const SERVICE_STATUS_TONE: Record<ServiceStatus, string> = {
  active: "success",
  completed: "neutral",
  paused: "warning",
};

export const LINK_TYPES: LinkType[] = [
  "repository",
  "deployment",
  "live_url",
  "domain",
  "hosting",
  "other",
];

export const LINK_TYPE_LABEL: Record<LinkType, string> = {
  repository: "Repository",
  deployment: "Deployment",
  live_url: "Live URL",
  domain: "Domain",
  hosting: "Hosting",
  other: "Other",
};

export const LINK_TYPE_PLACEHOLDER: Record<LinkType, string> = {
  repository: "https://github.com/username/repo",
  deployment: "https://vercel.com/team/project",
  live_url: "https://clientwebsite.com",
  domain: "https://registrar.com/domain",
  hosting: "https://console.hosting.com",
  other: "https://…",
};

export const INVOICE_STATUSES: InvoiceStatus[] = [
  "paid",
  "pending",
  "partially_paid",
  "overdue",
];

export const INVOICE_STATUS_LABEL: Record<InvoiceStatus, string> = {
  paid: "Paid",
  pending: "Pending",
  partially_paid: "Partially paid",
  overdue: "Overdue",
};

export const INVOICE_STATUS_TONE: Record<InvoiceStatus, string> = {
  paid: "success",
  pending: "warning",
  partially_paid: "info",
  overdue: "danger",
};

export const NOTE_TYPES: NoteType[] = [
  "note",
  "call",
  "email",
  "meeting",
  "task",
];

export const NOTE_TYPE_LABEL: Record<NoteType, string> = {
  note: "Note",
  call: "Call",
  email: "Email",
  meeting: "Meeting",
  task: "Task",
};

export const PAYMENT_METHODS = [
  "UPI",
  "Bank transfer",
  "Credit card",
  "Debit card",
  "PayPal",
  "Cash",
  "Other",
];

export const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: "dashboard" },
  { href: "/clients", label: "Clients", icon: "clients" },
  { href: "/services", label: "Services", icon: "services" },
  { href: "/audit", label: "Activity", icon: "activity" },
  { href: "/settings", label: "Settings", icon: "settings" },
] as const;

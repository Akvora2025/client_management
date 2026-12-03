import type {
  ClientStatus,
  InvoiceKind,
  InvoiceStatus,
  LinkType,
  NoteType,
  ServiceStatus,
} from "./db/schema";

export type ServiceOption = {
  id: string;
  name: string;
  defaultPrice: string;
  active: boolean;
  category: string | null;
};

export type ClientServiceView = {
  id: string;
  serviceId: string;
  serviceName: string;
  price: string;
  status: ServiceStatus;
  expiresOn: string | null;
};

export type ClientRowView = {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  location: string | null;
  notes: string | null;
  status: ClientStatus;
  tags: string[];
  services: ClientServiceView[];
  total: number;
  collected: number;
  outstanding: number;
  createdAt: string;
};

export type ClientFormValues = {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  location: string | null;
  notes: string | null;
  status: ClientStatus;
  tags: string[];
  services: ClientServiceView[];
};

export type ContactView = {
  id: string;
  name: string;
  role: string | null;
  phone: string | null;
  email: string | null;
  isPrimary: boolean;
};

export type ProjectLinkView = {
  id: string;
  type: LinkType;
  platform: string | null;
  label: string;
  url: string | null;
  notes: string | null;
  expiresOn: string | null;
};

export type CredentialView = {
  id: string;
  platform: string;
  loginEmail: string | null;
  username: string | null;
  url: string | null;
  notes: string | null;
  lastRotatedAt: string | null;
};

export type InvoiceItemView = {
  serviceId: string | null;
  name: string;
  price: string;
};

export type InvoiceView = {
  id: string;
  kind: InvoiceKind;
  amount: string;
  advancePaid: string;
  pendingAmount: string;
  currency: string;
  status: InvoiceStatus;
  items: InvoiceItemView[];
  dueDate: string | null;
  paidOn: string | null;
  method: string | null;
  reference: string | null;
  notes: string | null;
  createdAt: string;
  sentAt: string | null;
  sentTo: string | null;
};

export type NoteView = {
  id: string;
  type: NoteType;
  title: string | null;
  body: string;
  occurredAt: string;
};

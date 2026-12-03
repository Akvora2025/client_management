import { relations, sql } from "drizzle-orm";
import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

/* -------------------------------------------------------------------------- */
/*                                   Enums                                    */
/* -------------------------------------------------------------------------- */

export const clientStatusEnum = pgEnum("client_status", [
  "lead",
  "active",
  "paused",
  "completed",
  "archived",
]);

export const serviceStatusEnum = pgEnum("service_status", [
  "active",
  "completed",
  "paused",
]);

export const linkTypeEnum = pgEnum("link_type", [
  "repository",
  "deployment",
  "live_url",
  "domain",
  "hosting",
  "other",
]);

export const invoiceStatusEnum = pgEnum("invoice_status", [
  "paid",
  "pending",
  "partially_paid",
  "overdue",
]);

export const invoiceKindEnum = pgEnum("invoice_kind", ["invoice", "quotation"]);

export const noteTypeEnum = pgEnum("note_type", [
  "note",
  "call",
  "email",
  "meeting",
  "task",
]);

/* -------------------------------------------------------------------------- */
/*                                   Tables                                   */
/* -------------------------------------------------------------------------- */

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const clients = pgTable(
  "clients",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    phone: text("phone"),
    email: text("email"),
    location: text("location"),
    notes: text("notes"),
    status: clientStatusEnum("status").notNull().default("active"),
    tags: jsonb("tags").$type<string[]>().notNull().default(sql`'[]'::jsonb`),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("clients_name_idx").on(table.name),
    index("clients_status_idx").on(table.status),
  ],
);

export const contacts = pgTable("contacts", {
  id: uuid("id").primaryKey().defaultRandom(),
  clientId: uuid("client_id")
    .notNull()
    .references(() => clients.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  role: text("role"),
  phone: text("phone"),
  email: text("email"),
  isPrimary: boolean("is_primary").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const services = pgTable("services", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull().unique(),
  category: text("category"),
  defaultPrice: numeric("default_price", { precision: 12, scale: 2 })
    .notNull()
    .default("0"),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const clientServices = pgTable(
  "client_services",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id, { onDelete: "cascade" }),
    serviceId: uuid("service_id")
      .notNull()
      .references(() => services.id, { onDelete: "restrict" }),
    price: numeric("price", { precision: 12, scale: 2 })
      .notNull()
      .default("0"),
    status: serviceStatusEnum("status").notNull().default("active"),
    startedOn: date("started_on"),
    expiresOn: date("expires_on"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("client_services_client_idx").on(table.clientId),
    index("client_services_expires_idx").on(table.expiresOn),
  ],
);

export const projectLinks = pgTable(
  "project_links",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id, { onDelete: "cascade" }),
    type: linkTypeEnum("type").notNull().default("other"),
    platform: text("platform"),
    label: text("label").notNull(),
    url: text("url"),
    notes: text("notes"),
    expiresOn: date("expires_on"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("project_links_client_idx").on(table.clientId)],
);

export const credentials = pgTable(
  "credentials",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id, { onDelete: "cascade" }),
    platform: text("platform").notNull(),
    loginEmail: text("login_email"),
    username: text("username"),
    passwordCipher: text("password_cipher").notNull(),
    passwordIv: text("password_iv").notNull(),
    passwordTag: text("password_tag").notNull(),
    url: text("url"),
    notes: text("notes"),
    lastRotatedAt: timestamp("last_rotated_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("credentials_client_idx").on(table.clientId)],
);

export const invoices = pgTable(
  "invoices",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id, { onDelete: "cascade" }),
    kind: invoiceKindEnum("kind").notNull().default("invoice"),
    amount: numeric("amount", { precision: 12, scale: 2 })
      .notNull()
      .default("0"),
    advancePaid: numeric("advance_paid", { precision: 12, scale: 2 })
      .notNull()
      .default("0"),
    pendingAmount: numeric("pending_amount", { precision: 12, scale: 2 })
      .notNull()
      .default("0"),
    currency: text("currency").notNull().default("INR"),
    status: invoiceStatusEnum("status").notNull().default("pending"),
    items: jsonb("items").$type<InvoiceItem[]>().notNull().default([]),
    pdfBase64: text("pdf_base64"),
    dueDate: date("due_date"),
    paidOn: date("paid_on"),
    method: text("method"),
    reference: text("reference"),
    notes: text("notes"),
    sentAt: timestamp("sent_at", { withTimezone: true }),
    sentTo: text("sent_to"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("invoices_client_idx").on(table.clientId),
    index("invoices_status_idx").on(table.status),
  ],
);

export const clientNotes = pgTable(
  "client_notes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id, { onDelete: "cascade" }),
    type: noteTypeEnum("type").notNull().default("note"),
    title: text("title"),
    body: text("body").notNull(),
    occurredAt: timestamp("occurred_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("client_notes_client_idx").on(table.clientId)],
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    actorEmail: text("actor_email"),
    action: text("action").notNull(),
    entity: text("entity").notNull(),
    entityId: text("entity_id"),
    summary: text("summary").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("audit_logs_created_idx").on(table.createdAt)],
);

export const settings = pgTable("settings", {
  id: integer("id").primaryKey().default(1),
  appName: text("app_name").notNull().default("Akvora"),
  companyName: text("company_name").notNull().default("Akvora"),
  companyEmail: text("company_email").default("contactakvora@gmail.com"),
  companyWebsite: text("company_website").default("akvora.in"),
  logoUrl: text("logo_url").default("/logo.png"),
  whatsappNumber: text("whatsapp_number"),
  currency: text("currency").notNull().default("INR"),
  smtpHost: text("smtp_host"),
  smtpPort: integer("smtp_port").default(587),
  smtpUser: text("smtp_user"),
  smtpPassCipher: text("smtp_pass_cipher"),
  smtpPassIv: text("smtp_pass_iv"),
  smtpPassTag: text("smtp_pass_tag"),
  smtpFrom: text("smtp_from"),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/* -------------------------------------------------------------------------- */
/*                                 Relations                                  */
/* -------------------------------------------------------------------------- */

export const clientsRelations = relations(clients, ({ many }) => ({
  contacts: many(contacts),
  clientServices: many(clientServices),
  projectLinks: many(projectLinks),
  credentials: many(credentials),
  invoices: many(invoices),
  timeline: many(clientNotes),
}));

export const contactsRelations = relations(contacts, ({ one }) => ({
  client: one(clients, {
    fields: [contacts.clientId],
    references: [clients.id],
  }),
}));

export const servicesRelations = relations(services, ({ many }) => ({
  clientServices: many(clientServices),
}));

export const clientServicesRelations = relations(clientServices, ({ one }) => ({
  client: one(clients, {
    fields: [clientServices.clientId],
    references: [clients.id],
  }),
  service: one(services, {
    fields: [clientServices.serviceId],
    references: [services.id],
  }),
}));

export const projectLinksRelations = relations(projectLinks, ({ one }) => ({
  client: one(clients, {
    fields: [projectLinks.clientId],
    references: [clients.id],
  }),
}));

export const credentialsRelations = relations(credentials, ({ one }) => ({
  client: one(clients, {
    fields: [credentials.clientId],
    references: [clients.id],
  }),
}));

export const invoicesRelations = relations(invoices, ({ one }) => ({
  client: one(clients, {
    fields: [invoices.clientId],
    references: [clients.id],
  }),
}));

export const clientNotesRelations = relations(clientNotes, ({ one }) => ({
  client: one(clients, {
    fields: [clientNotes.clientId],
    references: [clients.id],
  }),
}));

/* -------------------------------------------------------------------------- */
/*                                   Types                                    */
/* -------------------------------------------------------------------------- */

export type User = typeof users.$inferSelect;
export type Client = typeof clients.$inferSelect;
export type Contact = typeof contacts.$inferSelect;
export type Service = typeof services.$inferSelect;
export type ClientService = typeof clientServices.$inferSelect;
export type ProjectLink = typeof projectLinks.$inferSelect;
export type Credential = typeof credentials.$inferSelect;
export type Invoice = typeof invoices.$inferSelect;
export type ClientNote = typeof clientNotes.$inferSelect;
export type AuditLog = typeof auditLogs.$inferSelect;
export type Settings = typeof settings.$inferSelect;

export type ClientStatus = (typeof clientStatusEnum.enumValues)[number];
export type ServiceStatus = (typeof serviceStatusEnum.enumValues)[number];
export type LinkType = (typeof linkTypeEnum.enumValues)[number];
export type InvoiceStatus = (typeof invoiceStatusEnum.enumValues)[number];
export type InvoiceKind = (typeof invoiceKindEnum.enumValues)[number];
export type NoteType = (typeof noteTypeEnum.enumValues)[number];

export type InvoiceItem = {
  serviceId: string | null;
  name: string;
  price: string;
};

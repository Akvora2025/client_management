import "server-only";

import { cache } from "react";
import { unstable_cache } from "next/cache";
import { eq } from "drizzle-orm";

import { getDb } from "./db";
import { settings } from "./db/schema";

export type AppSettings = {
  id: number;
  appName: string;
  companyName: string;
  companyEmail: string | null;
  companyWebsite: string | null;
  logoUrl: string | null;
  whatsappNumber: string | null;
  currency: string;
  smtpHost: string | null;
  smtpPort: number | null;
  smtpUser: string | null;
  smtpPassCipher: string | null;
  smtpPassIv: string | null;
  smtpPassTag: string | null;
  smtpFrom: string | null;
  updatedAt: Date;
};

const DEFAULTS: AppSettings = {
  id: 1,
  appName: "Akvora",
  companyName: "Akvora",
  companyEmail: "contactakvora@gmail.com",
  companyWebsite: "akvora.in",
  logoUrl: "/logo.png",
  whatsappNumber: null,
  currency: "INR",
  smtpHost: null,
  smtpPort: 587,
  smtpUser: null,
  smtpPassCipher: null,
  smtpPassIv: null,
  smtpPassTag: null,
  smtpFrom: null,
  updatedAt: new Date(),
};

const fetchSettingsUncached = async (): Promise<AppSettings> => {
  const db = getDb();
  const [row] = await db
    .select()
    .from(settings)
    .where(eq(settings.id, 1))
    .limit(1);

  if (row) return row;

  const [created] = await db
    .insert(settings)
    .values({ id: 1 })
    .onConflictDoNothing()
    .returning();

  return created ?? DEFAULTS;
};

const fetchSettingsCached =
  typeof unstable_cache === "function"
    ? unstable_cache(fetchSettingsUncached, ["app-settings"], {
        revalidate: 60,
        tags: ["settings"],
      })
    : fetchSettingsUncached;

export const getSettings = cache(async (): Promise<AppSettings> => {
  const row = await fetchSettingsCached();
  return {
    ...row,
    updatedAt:
      row.updatedAt instanceof Date ? row.updatedAt : new Date(row.updatedAt),
  };
});

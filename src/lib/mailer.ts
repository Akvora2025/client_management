import "server-only";

import nodemailer from "nodemailer";

import { decryptSecret } from "./crypto";
import { getSettings } from "./settings";

export type SmtpConfig = {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
};

/**
 * SMTP settings saved in the app take priority over environment variables.
 * The password is stored encrypted and decrypted only when sending.
 */
export async function getSmtpConfig(): Promise<SmtpConfig | null> {
  const settings = await getSettings();

  const host = settings.smtpHost || process.env.SMTP_HOST || "";
  const port = settings.smtpPort ?? Number(process.env.SMTP_PORT || 587);
  const user = settings.smtpUser || process.env.SMTP_USER || "";

  let pass = "";
  if (settings.smtpPassCipher && settings.smtpPassIv && settings.smtpPassTag) {
    try {
      pass = decryptSecret({
        cipher: settings.smtpPassCipher,
        iv: settings.smtpPassIv,
        tag: settings.smtpPassTag,
      });
    } catch {
      pass = "";
    }
  }
  if (!pass) pass = process.env.SMTP_PASS || "";

  const from = settings.smtpFrom || process.env.SMTP_FROM || user;

  if (!host || !user || !pass) return null;

  return {
    host,
    port: Number.isFinite(port) ? port : 587,
    secure: port === 465,
    user,
    pass,
    from,
  };
}

export function createMailTransport(config: SmtpConfig) {
  return nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    auth: { user: config.user, pass: config.pass },
  });
}

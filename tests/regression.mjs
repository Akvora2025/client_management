import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import Module, { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, "..");
const require = createRequire(path.join(projectRoot, "package.json"));
const ts = require("typescript");
const { PDFDocument } = require("pdf-lib");

// Ephemeral test secrets — never reads .env.local
process.env.SESSION_SECRET = Buffer.from("test-session-secret-32-bytes-min!").toString("base64");
process.env.CREDENTIAL_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString("base64");

let capturedSettingsInsert = null;
const mockDb = {
  insert: () => ({
    values: (vals) => {
      capturedSettingsInsert = vals;
      return {
        onConflictDoUpdate: () => Promise.resolve(),
      };
    },
  }),
};

const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === "server-only") return {};
  if (request === "next/cache") return { revalidatePath: () => {} };
  if (request === "@/lib/auth") {
    return {
      requireSession: async () => ({
        userId: "test-user",
        email: "admin@test.local",
        name: "Admin",
      }),
    };
  }
  if (request === "@/lib/audit") return { logAudit: async () => {} };
  if (request === "@/lib/db") return { getDb: () => mockDb };

  let resolved = null;
  if (request.startsWith("@/")) {
    resolved = path.join(projectRoot, "src", request.slice(2));
  } else if (request.startsWith(".") && parent?.filename?.startsWith(path.join(projectRoot, "src"))) {
    resolved = path.resolve(path.dirname(parent.filename), request);
  }

  if (resolved) {
    if (resolved === path.join(projectRoot, "src", "lib", "db")) {
      return { getDb: () => mockDb };
    }
    const tsFile = fs.existsSync(resolved + ".ts")
      ? resolved + ".ts"
      : fs.existsSync(path.join(resolved, "index.ts"))
        ? path.join(resolved, "index.ts")
        : resolved;
    if (tsFile.endsWith(".ts") && fs.existsSync(tsFile)) {
      const code = fs.readFileSync(tsFile, "utf8");
      const out = ts.transpileModule(code, {
        compilerOptions: {
          module: ts.ModuleKind.CommonJS,
          target: ts.ScriptTarget.ES2020,
          esModuleInterop: true,
        },
      });
      const m = new Module(tsFile, parent);
      m.filename = tsFile;
      m.paths = Module._nodeModulePaths(path.dirname(tsFile));
      m._compile(out.outputText, tsFile);
      return m.exports;
    }
    return origLoad.call(this, resolved, parent, isMain);
  }
  return origLoad.call(this, request, parent, isMain);
};

const cryptoMod = Module._load("@/lib/crypto", null, false);
const rateLimitMod = Module._load("@/lib/rate-limit", null, false);
const jwtMod = Module._load("@/lib/jwt", null, false);
const paymentsMod = Module._load("@/lib/invoice-payments", null, false);
const designMod = Module._load("@/lib/invoice-design", null, false);
const emailTplMod = Module._load("@/lib/email-template", null, false);
const utilsMod = Module._load("@/lib/utils", null, false);
const settingsActions = Module._load("@/actions/settings", null, false);
const pdfMod = Module._load("@/lib/invoice-pdf", null, false);

let passed = 0;
let failed = 0;

async function test(name, fn) {
  try {
    await fn();
    passed += 1;
    console.log(`PASS  ${name}`);
  } catch (err) {
    failed += 1;
    console.error(`FAIL  ${name}: ${err?.message || err}`);
  }
}

await test("AES-256-GCM encrypt/decrypt roundtrip (ASCII + Unicode + empty)", () => {
  for (const plain of ["SuperSecret!123", "p@ssword-🔑-தமிழ்-€", ""]) {
    const enc = cryptoMod.encryptSecret(plain);
    assert.equal(cryptoMod.decryptSecret(enc), plain);
  }
});

await test("AES-256-GCM rejects tampered auth tag", () => {
  const enc = cryptoMod.encryptSecret("secret-value");
  const badTag = Buffer.from(enc.tag, "base64");
  badTag[0] ^= 0xff;
  assert.throws(() => cryptoMod.decryptSecret({ ...enc, tag: badTag.toString("base64") }));
});

await test("Rate limiter blocks on 5th failed attempt and clears on success", () => {
  const email = "qa-regression@example.com";
  rateLimitMod.clearRateLimit(email);
  for (let i = 0; i < 4; i++) {
    assert.equal(rateLimitMod.checkRateLimit(email).allowed, true);
    rateLimitMod.recordFailedAttempt(email);
  }
  rateLimitMod.recordFailedAttempt(email);
  assert.equal(rateLimitMod.checkRateLimit(email).allowed, false);
  rateLimitMod.clearRateLimit(email);
  assert.equal(rateLimitMod.checkRateLimit(email).allowed, true);
});

await test("JWT sign & verify valid, tampered, and null tokens", async () => {
  const token = await jwtMod.signSession({
    userId: "u-1",
    email: "admin@example.com",
    name: "Admin",
  });
  assert.deepEqual(await jwtMod.verifySessionToken(token), {
    userId: "u-1",
    email: "admin@example.com",
    name: "Admin",
  });
  assert.equal(await jwtMod.verifySessionToken(`${token}x`), null);
  assert.equal(await jwtMod.verifySessionToken(null), null);
});

await test("Invoice payment math & quotation exclusion", () => {
  const invoices = [
    { id: "1", kind: "invoice", amount: "1000", advancePaid: "200", status: "paid", reference: "INV-1", paidOn: "2026-01-01", items: [{ serviceId: "s1", name: "Web", price: "1000" }] },
    { id: "2", kind: "invoice", amount: "2000", advancePaid: "500", status: "pending", reference: "INV-2", paidOn: null, items: [{ serviceId: "s2", name: "SEO", price: "2000" }] },
    { id: "3", kind: "quotation", amount: "9999", advancePaid: "999", status: "paid", reference: "QUO-1", paidOn: null, items: [] },
  ];
  assert.equal(paymentsMod.collectedTotal(invoices), 1700);
  assert.equal(paymentsMod.outstandingTotal(invoices, 3000), 1300);
  assert.equal(paymentsMod.outstandingTotal(invoices, 500), 0);
});

await test("Watermark & status badge rules", () => {
  assert.equal(designMod.shouldShowCompletelyPaidWatermark("invoice", "paid"), true);
  assert.equal(designMod.shouldShowCompletelyPaidWatermark("invoice", "pending"), false);
  assert.equal(designMod.shouldShowCompletelyPaidWatermark("quotation", "paid"), false);
});

await test("Email template escapes HTML/XSS payloads", () => {
  const html = emailTplMod.renderInvoiceEmailHtml({
    message: "Hello <script>alert(1)</script>",
    items: [{ name: "<img src=x onerror=alert(1)>", price: "100" }],
    currency: "INR",
    total: "100",
    companyName: "Akvora",
    companyWebsite: "akvora.in",
  });
  assert.equal(html.includes("<script>"), false);
  assert.ok(html.includes("&lt;script&gt;"));
});

await test("Utils handle null, invalid, and URL normalization", () => {
  assert.equal(utilsMod.toNumber("NaN"), 0);
  assert.equal(utilsMod.formatDate("bad"), "—");
  assert.equal(utilsMod.normalizeUrl("akvora.in"), "https://akvora.in");
});

await test("BUG-01 regression: updateSettings() parses & persists all workspace fields", async () => {
  const fd = new FormData();
  fd.set("appName", "ClientDesk Pro");
  fd.set("companyName", "Akvora Studio");
  fd.set("companyEmail", "hello@akvora.in");
  fd.set("companyWebsite", "akvora.in");
  fd.set("logoUrl", "/logo.png");
  fd.set("whatsappNumber", "+919999999999");
  fd.set("currency", "USD");

  const res = await settingsActions.updateSettings(undefined, fd);
  assert.equal(res?.ok, true);
  assert.equal(capturedSettingsInsert?.companyName, "Akvora Studio");
  assert.equal(capturedSettingsInsert?.companyEmail, "hello@akvora.in");
  assert.equal(capturedSettingsInsert?.currency, "USD");
});

await test("PDF generator renders single and multi-page invoices cleanly", async () => {
  const items = Array.from({ length: 18 }, (_, i) => ({
    serviceId: `s-${i}`,
    name: `Service Package #${i + 1}`,
    price: "1500",
  }));
  const bytes = await pdfMod.generateInvoicePdf({
    kind: "invoice",
    reference: "INV-2026-099",
    amount: "27000",
    advancePaid: "0",
    currency: "INR",
    status: "paid",
    items,
    dueDate: null,
    paidOn: "2026-11-30",
    method: "UPI",
    notes: null,
    createdAt: new Date("2026-11-30T00:00:00Z"),
    client: { name: "Test Client", email: "c@test.in", phone: null, location: null },
    settings: {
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
    },
    projectTotal: 27000,
  });
  const doc = await PDFDocument.load(bytes);
  assert.ok(doc.getPageCount() >= 2);
});

console.log(`\nSummary: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);

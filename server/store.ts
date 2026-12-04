import crypto from "crypto";
import fs from "fs";
import path from "path";
import { initializeApp, getApps, getApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import type { Request, Response, NextFunction } from "express";
import firebaseConfig from "../firebase-applet-config.json";

// Shared Firebase Client SDK (for public create operations allowed by firestore.rules)
const firebaseApp = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
export const db = getFirestore(
  firebaseApp,
  firebaseConfig.firestoreDatabaseId || "ai-studio-careerpilotai-59c4ee05-4166-4815-aaa4-b8fc7644a2f9"
);

export const ADMIN_EMAIL = "rajthakare0826@gmail.com";

const DATA_DIR = path.resolve(process.cwd(), "server", ".data");
const INTEGRATIONS_FILE = path.join(DATA_DIR, "integrations.json");
const CONTACTS_FILE = path.join(DATA_DIR, "contacts.json");
const ADMIN_AUTH_FILE = path.join(DATA_DIR, "admin.json");

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  }
}

function readJsonFile<T>(filePath: string, fallback: T): T {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    const raw = fs.readFileSync(filePath, "utf8");
    return JSON.parse(raw) as T;
  } catch (err) {
    console.error(`Failed to read ${path.basename(filePath)}:`, err);
    return fallback;
  }
}

function writeJsonFile(filePath: string, data: unknown): void {
  ensureDataDir();
  const tmpPath = `${filePath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), { mode: 0o600, encoding: "utf8" });
  fs.renameSync(tmpPath, filePath);
}

// ---------------------------------------------------------------------------
// Integration Config Storage (Microsoft & Google OAuth)
// ---------------------------------------------------------------------------
export interface StoredMicrosoftConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  accessToken?: string;
  refreshToken?: string;
  expiresAt?: number;
  connectedEmail?: string;
  connectedName?: string;
  excelFilePath?: string;
  excelTableId?: string;
}

export interface StoredGoogleConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  accessToken?: string;
  refreshToken?: string;
  expiresAt?: number;
  connectedEmail?: string;
  connectedName?: string;
  spreadsheetId?: string;
  spreadsheetName?: string;
}

interface IntegrationsStore {
  microsoft?: StoredMicrosoftConfig;
  google?: StoredGoogleConfig;
}

export function getStoredMicrosoftConfig(): StoredMicrosoftConfig | null {
  const store = readJsonFile<IntegrationsStore>(INTEGRATIONS_FILE, {});
  return store.microsoft || null;
}

export function saveStoredMicrosoftConfig(update: Partial<StoredMicrosoftConfig>): void {
  const store = readJsonFile<IntegrationsStore>(INTEGRATIONS_FILE, {});
  const current: StoredMicrosoftConfig = store.microsoft || {
    clientId: "",
    clientSecret: "",
    redirectUri: "",
    excelFilePath: "/CareerPilot_Inquiries.xlsx",
    excelTableId: "Table1",
  };
  store.microsoft = { ...current, ...update };
  writeJsonFile(INTEGRATIONS_FILE, store);
}

export function clearStoredMicrosoftConfig(): void {
  const store = readJsonFile<IntegrationsStore>(INTEGRATIONS_FILE, {});
  store.microsoft = {
    clientId: "",
    clientSecret: "",
    redirectUri: "",
    accessToken: "",
    refreshToken: "",
    expiresAt: 0,
    connectedEmail: "",
    connectedName: "",
    excelFilePath: "/CareerPilot_Inquiries.xlsx",
    excelTableId: "Table1",
  };
  writeJsonFile(INTEGRATIONS_FILE, store);
}

export function getStoredGoogleConfig(): StoredGoogleConfig | null {
  const store = readJsonFile<IntegrationsStore>(INTEGRATIONS_FILE, {});
  return store.google || null;
}

export function saveStoredGoogleConfig(update: Partial<StoredGoogleConfig>): void {
  const store = readJsonFile<IntegrationsStore>(INTEGRATIONS_FILE, {});
  const current: StoredGoogleConfig = store.google || {
    clientId: "",
    clientSecret: "",
    redirectUri: "",
    spreadsheetName: "CareerPilot_Inquiries",
  };
  store.google = { ...current, ...update };
  writeJsonFile(INTEGRATIONS_FILE, store);
}

export function clearStoredGoogleConfig(): void {
  const store = readJsonFile<IntegrationsStore>(INTEGRATIONS_FILE, {});
  store.google = {
    clientId: "",
    clientSecret: "",
    redirectUri: "",
    accessToken: "",
    refreshToken: "",
    expiresAt: 0,
    connectedEmail: "",
    connectedName: "",
    spreadsheetId: "",
    spreadsheetName: "CareerPilot_Inquiries",
  };
  writeJsonFile(INTEGRATIONS_FILE, store);
}

// ---------------------------------------------------------------------------
// Server-side Contact Inquiry Store (Fallback & Sync Source)
// ---------------------------------------------------------------------------
export type ContactStatus = "New" | "In Progress" | "Answered" | "Resolved" | "Closed";
export const ALLOWED_CONTACT_STATUSES: ContactStatus[] = ["New", "In Progress", "Answered", "Resolved", "Closed"];

export interface StoredContactRecord {
  id: string;
  fullName: string;
  email: string;
  subject: string;
  message: string;
  dateTime: string;
  timestamp: number;
  status: ContactStatus;
}

export function getStoredContacts(): StoredContactRecord[] {
  const list = readJsonFile<StoredContactRecord[]>(CONTACTS_FILE, []);
  return Array.isArray(list) ? list : [];
}

export function addStoredContact(record: Omit<StoredContactRecord, "id"> & { id?: string }): StoredContactRecord {
  const list = getStoredContacts();
  const entry: StoredContactRecord = {
    id: record.id || crypto.randomUUID(),
    fullName: record.fullName,
    email: record.email,
    subject: record.subject,
    message: record.message,
    dateTime: record.dateTime,
    timestamp: record.timestamp,
    status: record.status,
  };
  list.unshift(entry);
  writeJsonFile(CONTACTS_FILE, list.slice(0, 500));
  return entry;
}

export function updateStoredContactStatus(idOrEmailMsg: { id?: string; email?: string; message?: string }, status: ContactStatus): boolean {
  const list = getStoredContacts();
  let updated = false;
  for (const item of list) {
    if (
      (idOrEmailMsg.id && item.id === idOrEmailMsg.id) ||
      (idOrEmailMsg.email && idOrEmailMsg.message && item.email === idOrEmailMsg.email && item.message === idOrEmailMsg.message)
    ) {
      item.status = status;
      updated = true;
    }
  }
  if (updated) {
    writeJsonFile(CONTACTS_FILE, list);
  }
  return updated;
}

// ---------------------------------------------------------------------------
// OAuth CSRF State Store (10-minute TTL, one-time consumption)
// ---------------------------------------------------------------------------
interface OAuthStateEntry {
  provider: "microsoft" | "google";
  redirectUri: string;
  appOrigin: string;
  createdAt: number;
}

const oauthStateStore = new Map<string, OAuthStateEntry>();
const OAUTH_STATE_TTL_MS = 10 * 60 * 1000;

export function createOAuthState(
  provider: "microsoft" | "google",
  redirectUri: string,
  appOrigin: string
): string {
  const now = Date.now();
  for (const [k, v] of oauthStateStore.entries()) {
    if (now - v.createdAt > OAUTH_STATE_TTL_MS) {
      oauthStateStore.delete(k);
    }
  }
  const state = crypto.randomBytes(24).toString("hex");
  oauthStateStore.set(state, { provider, redirectUri, appOrigin, createdAt: now });
  return state;
}

export function consumeOAuthState(
  state: string,
  provider: "microsoft" | "google"
): OAuthStateEntry | null {
  if (!state) return null;
  const entry = oauthStateStore.get(state);
  oauthStateStore.delete(state);
  if (!entry) return null;
  if (entry.provider !== provider) return null;
  if (Date.now() - entry.createdAt > OAUTH_STATE_TTL_MS) return null;
  return entry;
}

// ---------------------------------------------------------------------------
// Admin Authentication (Firebase ID Token + Server Passcode / First-Run Claim)
// ---------------------------------------------------------------------------
const SESSION_SECRET = process.env.ADMIN_SESSION_SECRET || crypto.randomBytes(32).toString("hex");
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

interface AdminAuthStore {
  passcodeHash?: string; // format: saltHex:hashHex
  claimedAt?: number;
}

function getEnvPasscode(): string {
  return (process.env.ADMIN_PASSCODE || "").trim();
}

function hashPasscode(passcode: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(passcode, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

function verifyScryptHash(passcode: string, stored: string): boolean {
  const parts = stored.split(":");
  if (parts.length !== 2) return false;
  const [salt, hashHex] = parts;
  const derived = crypto.scryptSync(passcode, salt, 64);
  const expected = Buffer.from(hashHex, "hex");
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function constantTimeEquals(a: string, b: string): boolean {
  const da = crypto.createHash("sha256").update(a).digest();
  const dbHash = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(da, dbHash);
}

export function getAdminSetupStatus(): {
  envConfigured: boolean;
  hasClaimedPasscode: boolean;
  needsFirstRunSetup: boolean;
} {
  const envConfigured = getEnvPasscode().length > 0;
  const store = readJsonFile<AdminAuthStore>(ADMIN_AUTH_FILE, {});
  const hasClaimedPasscode = Boolean(store.passcodeHash);
  return {
    envConfigured,
    hasClaimedPasscode,
    needsFirstRunSetup: !envConfigured && !hasClaimedPasscode,
  };
}

export function claimFirstRunAdminPasscode(passcode: string): { ok: boolean; error?: string } {
  if (getEnvPasscode().length > 0) {
    return { ok: false, error: "Admin passcode is already configured via environment variables." };
  }
  const store = readJsonFile<AdminAuthStore>(ADMIN_AUTH_FILE, {});
  if (store.passcodeHash) {
    return { ok: false, error: "Admin passcode has already been claimed." };
  }
  const trimmed = String(passcode || "").trim();
  if (trimmed.length < 8) {
    return { ok: false, error: "Passcode must be at least 8 characters." };
  }
  writeJsonFile(ADMIN_AUTH_FILE, {
    passcodeHash: hashPasscode(trimmed),
    claimedAt: Date.now(),
  });
  return { ok: true };
}

export function verifyAdminPasscode(passcode: string): boolean {
  const candidate = String(passcode || "").trim();
  if (!candidate) return false;

  const envPasscode = getEnvPasscode();
  if (envPasscode.length > 0) {
    return constantTimeEquals(candidate, envPasscode);
  }

  const store = readJsonFile<AdminAuthStore>(ADMIN_AUTH_FILE, {});
  if (!store.passcodeHash) return false;
  return verifyScryptHash(candidate, store.passcodeHash);
}

export function issueAdminSessionToken(subject: string): string {
  const payload = {
    sub: subject,
    role: "admin",
    iat: Date.now(),
    exp: Date.now() + SESSION_TTL_MS,
    nonce: crypto.randomBytes(8).toString("hex"),
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(encodedPayload)
    .digest("base64url");
  return `nxa.${encodedPayload}.${sig}`;
}

export function verifyAdminSessionToken(token: string): { valid: boolean; subject?: string } {
  if (!token || !token.startsWith("nxa.")) return { valid: false };
  const parts = token.split(".");
  if (parts.length !== 3) return { valid: false };
  const [, encodedPayload, providedSig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(encodedPayload)
    .digest("base64url");
  if (!constantTimeEquals(providedSig, expectedSig)) return { valid: false };

  try {
    const payload = JSON.parse(Buffer.from(encodedPayload, "base64url").toString("utf8"));
    if (payload.role !== "admin" || typeof payload.exp !== "number" || Date.now() > payload.exp) {
      return { valid: false };
    }
    return { valid: true, subject: String(payload.sub || "admin") };
  } catch {
    return { valid: false };
  }
}

// Google x509 cert cache for Firebase ID Token signature verification
let cachedCerts: Record<string, string> = {};
let certsExpiresAt = 0;

async function getFirebasePublicCerts(): Promise<Record<string, string>> {
  if (Date.now() < certsExpiresAt && Object.keys(cachedCerts).length > 0) {
    return cachedCerts;
  }
  const resp = await fetch(
    "https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com"
  );
  if (!resp.ok) {
    throw new Error("Failed to fetch Firebase verification certificates.");
  }
  const cacheControl = resp.headers.get("cache-control") || "";
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSec = maxAgeMatch ? parseInt(maxAgeMatch[1], 10) : 3600;
  cachedCerts = (await resp.json()) as Record<string, string>;
  certsExpiresAt = Date.now() + maxAgeSec * 1000;
  return cachedCerts;
}

export async function verifyFirebaseAdminIdToken(
  idToken: string
): Promise<{ valid: boolean; email?: string }> {
  try {
    const parts = idToken.split(".");
    if (parts.length !== 3) return { valid: false };
    const [headerB64, payloadB64, sigB64] = parts;
    const header = JSON.parse(Buffer.from(headerB64, "base64url").toString("utf8"));
    const payload = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));

    if (header.alg !== "RS256" || typeof header.kid !== "string") return { valid: false };

    const certs = await getFirebasePublicCerts();
    const certPem = certs[header.kid];
    if (!certPem) return { valid: false };

    const verifier = crypto.createVerify("RSA-SHA256");
    verifier.update(`${headerB64}.${payloadB64}`);
    verifier.end();
    const sigBuffer = Buffer.from(sigB64, "base64url");
    if (!verifier.verify(certPem, sigBuffer)) return { valid: false };

    const projectId = firebaseConfig.projectId;
    const nowSec = Math.floor(Date.now() / 1000);
    if (payload.aud !== projectId) return { valid: false };
    if (payload.iss !== `https://securetoken.google.com/${projectId}`) return { valid: false };
    if (typeof payload.exp !== "number" || payload.exp <= nowSec) return { valid: false };
    if (typeof payload.sub !== "string" || !payload.sub) return { valid: false };
    if (payload.email_verified !== true) return { valid: false };
    if (String(payload.email || "").toLowerCase() !== ADMIN_EMAIL.toLowerCase()) {
      return { valid: false };
    }
    return { valid: true, email: String(payload.email) };
  } catch {
    return { valid: false };
  }
}

export async function verifyAdminRequest(req: Request): Promise<{ authorized: boolean; actor?: string }> {
  const authHeader = req.headers.authorization || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  if (token) {
    if (token.startsWith("nxa.")) {
      const session = verifyAdminSessionToken(token);
      if (session.valid) return { authorized: true, actor: session.subject };
    } else {
      const fb = await verifyFirebaseAdminIdToken(token);
      if (fb.valid) return { authorized: true, actor: fb.email };
    }
  }
  const fbHeader = req.headers["x-firebase-token"];
  if (typeof fbHeader === "string" && fbHeader.trim()) {
    const fb = await verifyFirebaseAdminIdToken(fbHeader.trim());
    if (fb.valid) return { authorized: true, actor: fb.email };
  }
  return { authorized: false };
}

export async function requireAdmin(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await verifyAdminRequest(req);
    if (!result.authorized) {
      return res.status(401).json({ error: "Administrator authentication is required." });
    }
    (req as any).adminActor = result.actor;
    return next();
  } catch {
    return res.status(401).json({ error: "Administrator authentication failed." });
  }
}

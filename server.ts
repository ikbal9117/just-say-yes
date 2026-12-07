import crypto from 'crypto';
import dotenv from 'dotenv';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth as getAdminAuth } from 'firebase-admin/auth';
import type { DecodedIdToken } from 'firebase-admin/auth';
import fs from 'fs';
import path from 'path';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === 'production';
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000; // Exactly 168 hours

// Load Firebase projectId from firebase-applet-config.json (verifyIdToken requires no IAM)
const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
let firebaseProjectId = '';
if (fs.existsSync(configPath)) {
  try {
    const parsed = JSON.parse(fs.readFileSync(configPath, 'utf8')) as {
      projectId?: string;
    };
    firebaseProjectId = parsed.projectId ?? '';
  } catch {
    firebaseProjectId = '';
  }
}

const adminApp =
  getApps().length > 0
    ? getApp()
    : initializeApp(firebaseProjectId ? { projectId: firebaseProjectId } : {});
const adminAuth = getAdminAuth(adminApp);

// Authorized admin emails from server environment + bootstrapped owner
const BOOTSTRAPPED_ADMIN_EMAIL = 'hatkeboyzktr012@gmail.com';
function getAuthorizedAdminEmails(): Set<string> {
  const raw = process.env.ADMIN_EMAILS || '';
  const list = raw
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  list.push(BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase());
  return new Set(list);
}

function isTokenAuthorizedAdmin(decoded: DecodedIdToken): boolean {
  if (!decoded.email_verified) return false;
  if (decoded.admin === true || decoded.role === 'admin') return true;
  const email = (decoded.email || '').toLowerCase();
  return email.length > 0 && getAuthorizedAdminEmails().has(email);
}

interface AuthenticatedRequest extends Request {
  authUser?: {
    uid: string;
    email: string;
    displayName: string;
    isAdmin: boolean;
  };
  adminUser?: {
    uid: string;
    email: string;
    hasCustomClaim: boolean;
  };
}

async function verifyUserMiddleware(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }

  const token = authHeader.slice(7).trim();
  if (!token || token.length > 4096) {
    res.status(401).json({ error: 'Invalid authentication token format.' });
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    if (!decoded.email_verified) {
      res.status(403).json({ error: 'Please sign in with a verified email account.' });
      return;
    }

    req.authUser = {
      uid: decoded.uid,
      email: decoded.email || '',
      displayName: String(decoded.name || decoded.email || 'Creator').slice(0, 80),
      isAdmin: isTokenAuthorizedAdmin(decoded),
    };
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }
}

async function verifyAdminMiddleware(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing Authorization Bearer token.' });
    return;
  }

  const token = authHeader.slice(7).trim();
  if (!token || token.length > 4096) {
    res.status(401).json({ error: 'Invalid token format.' });
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    if (!isTokenAuthorizedAdmin(decoded)) {
      res.status(403).json({
        authorized: false,
        error: 'Access denied. This account is not an authorized administrator.',
      });
      return;
    }

    req.adminUser = {
      uid: decoded.uid,
      email: decoded.email || '',
      hasCustomClaim: decoded.admin === true || decoded.role === 'admin',
    };
    next();
  } catch {
    res.status(401).json({
      authorized: false,
      error: 'Invalid or expired authentication token.',
    });
  }
}

// =============================================================
// PhonePe Payment Gateway Configuration (Strictly Server-Side)
// =============================================================
const PHONEPE_HOSTS = {
  sandbox: 'https://api-preprod.phonepe.com/apis/pg-sandbox',
  production: 'https://api.phonepe.com/apis/hermes',
} as const;

const EPHEMERAL_FALLBACK_SIGNING_KEY = crypto.randomBytes(32).toString('hex');

function getPhonePeConfig() {
  const merchantId = (process.env.PHONEPE_MERCHANT_ID || '').trim();
  const saltKey = (process.env.PHONEPE_SALT_KEY || '').trim();
  const saltIndex = (process.env.PHONEPE_SALT_INDEX || '1').trim();
  const env: 'sandbox' | 'production' =
    process.env.PHONEPE_ENV === 'production' ? 'production' : 'sandbox';
  const configured = Boolean(merchantId && saltKey);
  return {
    merchantId,
    saltKey,
    saltIndex,
    env,
    baseUrl: PHONEPE_HOSTS[env],
    configured,
  };
}

function getMembershipSigningSecret(): string {
  const explicit = (process.env.MEMBERSHIP_SIGNING_SECRET || '').trim();
  if (explicit) return explicit;
  const saltKey = (process.env.PHONEPE_SALT_KEY || '').trim();
  if (saltKey) return saltKey;
  return EPHEMERAL_FALLBACK_SIGNING_KEY;
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function hmacSha256Hex(value: string): string {
  return crypto
    .createHmac('sha256', getMembershipSigningSecret())
    .update(value)
    .digest('hex');
}

function timingSafeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

// =============================================================
// Server-Authoritative Membership & Payment Ledger (Idempotent)
// =============================================================
type PaymentStatus = 'PENDING' | 'SUCCESS' | 'FAILED' | 'REFUNDED';

interface ServerPaymentRecord {
  merchantTransactionId: string;
  phonepeTransactionId: string;
  uid: string;
  userEmail: string;
  userName: string;
  amountInr: number;
  status: PaymentStatus;
  verifiedByServer: boolean;
  membershipApplied: boolean;
  periodStartMs: number;
  periodEndMs: number;
  verificationHash: string;
  refundNote: string;
  createdAtMs: number;
  updatedAtMs: number;
}

interface ServerMembershipRecord {
  uid: string;
  userEmail: string;
  userName: string;
  startsAtMs: number;
  expiresAtMs: number;
  lastAmountInr: number;
  totalPaidInr: number;
  renewalCount: number;
  lastTransactionId: string;
  verificationHash: string;
  updatedAtMs: number;
}

interface PersistedLedger {
  payments: Record<string, ServerPaymentRecord>;
  memberships: Record<string, ServerMembershipRecord>;
  webhookEventsVerified: number;
}

const LEDGER_FILE = path.resolve('/tmp', 'jsy_membership_ledger.json');

function loadLedger(): PersistedLedger {
  try {
    if (fs.existsSync(LEDGER_FILE)) {
      const raw = fs.readFileSync(LEDGER_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PersistedLedger>;
      return {
        payments: parsed.payments && typeof parsed.payments === 'object' ? parsed.payments : {},
        memberships:
          parsed.memberships && typeof parsed.memberships === 'object' ? parsed.memberships : {},
        webhookEventsVerified: Number(parsed.webhookEventsVerified || 0),
      };
    }
  } catch {
    // start clean if unreadable
  }
  return { payments: {}, memberships: {}, webhookEventsVerified: 0 };
}

const ledger: PersistedLedger = loadLedger();

function saveLedger() {
  try {
    const tmpPath = `${LEDGER_FILE}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(ledger), { mode: 0o600 });
    fs.renameSync(tmpPath, LEDGER_FILE);
  } catch (err) {
    console.warn('Non-fatal ledger persistence warning:', err);
  }
}

function signMembershipState(record: {
  uid: string;
  lastTransactionId: string;
  startsAtMs: number;
  expiresAtMs: number;
  lastAmountInr: number;
}): string {
  const canonical = `${record.uid}|${record.lastTransactionId}|${record.startsAtMs}|${record.expiresAtMs}|${record.lastAmountInr}`;
  return hmacSha256Hex(canonical);
}

function signPaymentState(record: {
  uid: string;
  merchantTransactionId: string;
  phonepeTransactionId: string;
  amountInr: number;
  status: string;
  periodStartMs: number;
  periodEndMs: number;
}): string {
  const canonical = `${record.uid}|${record.merchantTransactionId}|${record.phonepeTransactionId}|${record.amountInr}|${record.status}|${record.periodStartMs}|${record.periodEndMs}`;
  return hmacSha256Hex(canonical);
}

function verifyMembershipSignature(record: {
  uid: string;
  lastTransactionId: string;
  startsAtMs: number;
  expiresAtMs: number;
  lastAmountInr: number;
  verificationHash: string;
}): boolean {
  if (!record.verificationHash || record.verificationHash.length !== 64) return false;
  const expected = signMembershipState(record);
  return timingSafeEquals(record.verificationHash, expected);
}

/**
 * Idempotently activates or extends (+7 days / 168h) a user's membership
 * ONLY after server-side PhonePe verification succeeds.
 * Duplicate status polls or webhooks will never double-credit days.
 */
function applyVerifiedMembershipPayment(input: {
  merchantTransactionId: string;
  phonepeTransactionId: string;
  amountInr: number;
  status: 'SUCCESS' | 'PENDING' | 'FAILED';
}): { payment: ServerPaymentRecord | null; membership: ServerMembershipRecord | null } {
  const existingTx = ledger.payments[input.merchantTransactionId];
  if (!existingTx) {
    return { payment: null, membership: null };
  }

  const now = Date.now();
  existingTx.updatedAtMs = now;
  if (input.phonepeTransactionId) {
    existingTx.phonepeTransactionId = input.phonepeTransactionId.slice(0, 80);
  }

  if (existingTx.status === 'REFUNDED') {
    saveLedger();
    return {
      payment: existingTx,
      membership: ledger.memberships[existingTx.uid] || null,
    };
  }

  if (input.status !== 'SUCCESS') {
    if (!existingTx.membershipApplied) {
      existingTx.status = input.status;
      existingTx.verifiedByServer = input.status === 'FAILED';
      existingTx.verificationHash = signPaymentState({
        uid: existingTx.uid,
        merchantTransactionId: existingTx.merchantTransactionId,
        phonepeTransactionId: existingTx.phonepeTransactionId,
        amountInr: existingTx.amountInr,
        status: existingTx.status,
        periodStartMs: existingTx.periodStartMs,
        periodEndMs: existingTx.periodEndMs,
      });
      saveLedger();
    }
    return {
      payment: existingTx,
      membership: ledger.memberships[existingTx.uid] || null,
    };
  }

  // Duplicate payment processing guard: already credited this transaction!
  if (existingTx.membershipApplied) {
    return {
      payment: existingTx,
      membership: ledger.memberships[existingTx.uid] || null,
    };
  }

  const verifiedAmount =
    input.amountInr >= 10 ? Math.round(input.amountInr) : existingTx.amountInr;
  const existingMembership = ledger.memberships[existingTx.uid];
  const isEarlyRenewal =
    Boolean(existingMembership) && existingMembership.expiresAtMs > now;

  // Early renewal adds +7 days (168 hours) to existing expiry; otherwise starts now
  const periodStartMs = isEarlyRenewal ? existingMembership.expiresAtMs : now;
  const periodEndMs = periodStartMs + SEVEN_DAYS_MS;

  const startsAtMs = isEarlyRenewal ? existingMembership.startsAtMs : now;
  const expiresAtMs = periodEndMs;
  const totalPaidInr = (existingMembership?.totalPaidInr || 0) + verifiedAmount;
  const renewalCount = (existingMembership?.renewalCount || 0) + 1;

  existingTx.amountInr = verifiedAmount;
  existingTx.status = 'SUCCESS';
  existingTx.verifiedByServer = true;
  existingTx.membershipApplied = true;
  existingTx.periodStartMs = periodStartMs;
  existingTx.periodEndMs = periodEndMs;
  existingTx.verificationHash = signPaymentState({
    uid: existingTx.uid,
    merchantTransactionId: existingTx.merchantTransactionId,
    phonepeTransactionId: existingTx.phonepeTransactionId,
    amountInr: existingTx.amountInr,
    status: existingTx.status,
    periodStartMs,
    periodEndMs,
  });

  const membershipHash = signMembershipState({
    uid: existingTx.uid,
    lastTransactionId: existingTx.merchantTransactionId,
    startsAtMs,
    expiresAtMs,
    lastAmountInr: verifiedAmount,
  });

  const updatedMembership: ServerMembershipRecord = {
    uid: existingTx.uid,
    userEmail: existingTx.userEmail,
    userName: existingTx.userName,
    startsAtMs,
    expiresAtMs,
    lastAmountInr: verifiedAmount,
    totalPaidInr,
    renewalCount,
    lastTransactionId: existingTx.merchantTransactionId,
    verificationHash: membershipHash,
    updatedAtMs: now,
  };

  ledger.memberships[existingTx.uid] = updatedMembership;
  saveLedger();

  return { payment: existingTx, membership: updatedMembership };
}

function getEffectiveServerMembership(uid: string): ServerMembershipRecord | null {
  return ledger.memberships[uid] || null;
}

function isMembershipActiveNow(m: ServerMembershipRecord | null): boolean {
  return Boolean(m && m.expiresAtMs > Date.now());
}

function getAppBaseUrl(req: Request): string {
  const envUrl = (process.env.APP_URL || '').trim();
  if (envUrl && envUrl !== 'MY_APP_URL') {
    try {
      const parsed = new URL(envUrl);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.origin;
      }
    } catch {
      // fall through
    }
  }
  const proto = req.headers['x-forwarded-proto'] || req.protocol || 'https';
  const host = req.headers['x-forwarded-host'] || req.headers.host || `localhost:${PORT}`;
  return `${String(proto).split(',')[0]}://${String(host).split(',')[0]}`;
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  // Allow Firebase Google Auth popups to communicate cleanly back to the opener window
  app.use((_req, res, next) => {
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    next();
  });

  // Basic security headers for API responses
  app.use('/api', (_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // -------------------------------------------------------
  // Admin Authentication & Payment Health APIs
  // -------------------------------------------------------
  app.get(
    '/api/admin/verify',
    verifyAdminMiddleware,
    (req: AuthenticatedRequest, res: Response) => {
      res.json({
        authorized: true,
        uid: req.adminUser?.uid,
        email: req.adminUser?.email,
        hasCustomClaim: req.adminUser?.hasCustomClaim,
      });
    },
  );

  app.get(
    '/api/admin/payments/health',
    verifyAdminMiddleware,
    (_req: AuthenticatedRequest, res: Response) => {
      const cfg = getPhonePeConfig();
      res.json({
        configured: cfg.configured,
        env: cfg.env,
        hasMerchantId: Boolean(cfg.merchantId),
        hasSaltKey: Boolean(cfg.saltKey),
        verifiedWebhookCount: ledger.webhookEventsVerified,
        cachedTransactions: Object.keys(ledger.payments).length,
      });
    },
  );

  // Admin server-side refund reconciliation (keeps server ledger synced)
  app.post(
    '/api/admin/memberships/refund',
    verifyAdminMiddleware,
    (req: AuthenticatedRequest, res: Response) => {
      const body = req.body as {
        merchantTransactionId?: unknown;
        refundNote?: unknown;
        revokeMembership?: unknown;
      };
      const txnId = String(body.merchantTransactionId || '').trim();
      if (!/^[a-zA-Z0-9_-]{8,64}$/.test(txnId)) {
        res.status(400).json({ error: 'Invalid merchant transaction ID.' });
        return;
      }

      const tx = ledger.payments[txnId];
      if (tx) {
        tx.status = 'REFUNDED';
        tx.refundNote = String(body.refundNote || 'Refunded by admin').slice(0, 200);
        tx.updatedAtMs = Date.now();
        if (body.revokeMembership === true && ledger.memberships[tx.uid]) {
          const m = ledger.memberships[tx.uid];
          m.expiresAtMs = Math.min(m.expiresAtMs, Date.now() - 1000);
          m.updatedAtMs = Date.now();
          m.verificationHash = signMembershipState({
            uid: m.uid,
            lastTransactionId: m.lastTransactionId,
            startsAtMs: m.startsAtMs,
            expiresAtMs: m.expiresAtMs,
            lastAmountInr: m.lastAmountInr,
          });
        }
        saveLedger();
      }

      res.json({ ok: true, merchantTransactionId: txnId });
    },
  );

  // -------------------------------------------------------
  // Membership Status & Server-Side Publish Authorization
  // -------------------------------------------------------
  app.get(
    '/api/membership/me',
    verifyUserMiddleware,
    (req: AuthenticatedRequest, res: Response) => {
      const uid = req.authUser!.uid;
      const membership = getEffectiveServerMembership(uid);
      const now = Date.now();
      const active = isMembershipActiveNow(membership);
      const userPayments = Object.values(ledger.payments)
        .filter((p) => p.uid === uid)
        .sort((a, b) => b.createdAtMs - a.createdAtMs);

      res.json({
        uid,
        active,
        status: !membership ? 'none' : active ? 'active' : 'expired',
        startsAtMs: membership?.startsAtMs ?? null,
        expiresAtMs: membership?.expiresAtMs ?? null,
        remainingMs: active && membership ? Math.max(0, membership.expiresAtMs - now) : 0,
        lastAmountInr: membership?.lastAmountInr ?? 0,
        totalPaidInr: membership?.totalPaidInr ?? 0,
        renewalCount: membership?.renewalCount ?? 0,
        lastTransactionId: membership?.lastTransactionId ?? '',
        verificationHash: membership?.verificationHash ?? '',
        payments: userPayments,
      });
    },
  );

  /**
   * Backend anti-bypass gate required before generating or activating a public invitation link.
   * Checks server-authoritative membership ledger (and optionally validates a server-signed
   * Firestore membership proof after a server restart, never trusting unsigned client state).
   */
  app.post(
    '/api/invitations/authorize-publish',
    verifyUserMiddleware,
    (req: AuthenticatedRequest, res: Response) => {
      const uid = req.authUser!.uid;
      let membership = getEffectiveServerMembership(uid);

      // If server restarted in ephemeral container, verify signed Firestore membership proof via HMAC
      if (!membership && req.body?.membershipProof) {
        const proof = req.body.membershipProof as {
          lastTransactionId?: unknown;
          startsAtMs?: unknown;
          expiresAtMs?: unknown;
          lastAmountInr?: unknown;
          verificationHash?: unknown;
        };
        const candidate = {
          uid,
          lastTransactionId: String(proof.lastTransactionId || ''),
          startsAtMs: Number(proof.startsAtMs || 0),
          expiresAtMs: Number(proof.expiresAtMs || 0),
          lastAmountInr: Number(proof.lastAmountInr || 0),
          verificationHash: String(proof.verificationHash || ''),
        };
        if (verifyMembershipSignature(candidate) && candidate.expiresAtMs > Date.now()) {
          membership = {
            uid,
            userEmail: req.authUser!.email,
            userName: req.authUser!.displayName,
            startsAtMs: candidate.startsAtMs,
            expiresAtMs: candidate.expiresAtMs,
            lastAmountInr: candidate.lastAmountInr,
            totalPaidInr: candidate.lastAmountInr,
            renewalCount: 1,
            lastTransactionId: candidate.lastTransactionId,
            verificationHash: candidate.verificationHash,
            updatedAtMs: Date.now(),
          };
          ledger.memberships[uid] = membership;
          saveLedger();
        }
      }

      if (!isMembershipActiveNow(membership)) {
        res.status(402).json({
          authorized: false,
          code: 'MEMBERSHIP_REQUIRED',
          error:
            'An active 7-day Buy Me a Burger membership (minimum ₹10) is required to generate or activate a public invitation link.',
        });
        return;
      }

      res.json({
        authorized: true,
        uid,
        expiresAtMs: membership!.expiresAtMs,
        remainingMs: Math.max(0, membership!.expiresAtMs - Date.now()),
      });
    },
  );

  // -------------------------------------------------------
  // PhonePe Payment Gateway APIs — Buy Me a Burger 7-Day Membership
  // -------------------------------------------------------
  app.get('/api/payments/phonepe/config', (_req: Request, res: Response) => {
    const cfg = getPhonePeConfig();
    res.json({
      configured: cfg.configured,
      env: cfg.env,
      minAmountInr: 10,
      maxAmountInr: 50000,
      suggestedAmounts: [10, 29, 49, 99, 199],
      durationDays: 7,
      durationHours: 168,
    });
  });

  app.post(
    '/api/payments/phonepe/initiate',
    verifyUserMiddleware,
    async (req: AuthenticatedRequest, res: Response) => {
      const body = req.body as {
        amountInr?: unknown;
        note?: unknown;
      };

      const amountInr = Number(body.amountInr);
      if (
        !Number.isFinite(amountInr) ||
        !Number.isInteger(amountInr) ||
        amountInr < 10 ||
        amountInr > 50000
      ) {
        res.status(400).json({
          error: 'Membership payment must be a whole rupee amount of at least ₹10 (max ₹50,000).',
        });
        return;
      }

      const cfg = getPhonePeConfig();
      if (!cfg.configured) {
        res.status(503).json({
          configured: false,
          error:
            'PhonePe Payment Gateway is not configured on this server yet. Please set PHONEPE_MERCHANT_ID, PHONEPE_SALT_KEY, and PHONEPE_SALT_INDEX in server environment secrets.',
        });
        return;
      }

      const authUser = req.authUser!;
      const merchantTransactionId = `MBR_${Date.now().toString(36).toUpperCase()}_${crypto
        .randomBytes(4)
        .toString('hex')
        .toUpperCase()}`;

      const merchantUserId = authUser.uid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 36);
      const baseUrl = getAppBaseUrl(req);
      const payloadObj = {
        merchantId: cfg.merchantId,
        merchantTransactionId,
        merchantUserId,
        amount: amountInr * 100, // paise
        redirectUrl: `${baseUrl}/membership/status?txnId=${encodeURIComponent(merchantTransactionId)}`,
        redirectMode: 'REDIRECT',
        callbackUrl: `${baseUrl}/api/payments/phonepe/webhook`,
        paymentInstrument: {
          type: 'PAY_PAGE',
        },
      };

      const base64Payload = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString(
        'base64',
      );
      const xVerify = `${sha256Hex(base64Payload + '/pg/v1/pay' + cfg.saltKey)}###${cfg.saltIndex}`;

      try {
        const response = await fetch(`${cfg.baseUrl}/pg/v1/pay`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-VERIFY': xVerify,
            accept: 'application/json',
          },
          body: JSON.stringify({ request: base64Payload }),
        });

        const data = (await response.json()) as {
          success?: boolean;
          code?: string;
          message?: string;
          data?: {
            instrumentResponse?: {
              redirectInfo?: {
                url?: string;
              };
            };
          };
        };

        const redirectUrl = data?.data?.instrumentResponse?.redirectInfo?.url;
        if (!response.ok || !data?.success || !redirectUrl) {
          res.status(502).json({
            error:
              data?.message ||
              'PhonePe rejected the payment initiation request. Please check gateway credentials.',
          });
          return;
        }

        const now = Date.now();
        const pendingRecord: ServerPaymentRecord = {
          merchantTransactionId,
          phonepeTransactionId: '',
          uid: authUser.uid,
          userEmail: authUser.email,
          userName: authUser.displayName,
          amountInr,
          status: 'PENDING',
          verifiedByServer: false,
          membershipApplied: false,
          periodStartMs: 0,
          periodEndMs: 0,
          verificationHash: '',
          refundNote: '',
          createdAtMs: now,
          updatedAtMs: now,
        };
        ledger.payments[merchantTransactionId] = pendingRecord;
        saveLedger();

        res.json({
          configured: true,
          merchantTransactionId,
          redirectUrl,
        });
      } catch {
        res.status(502).json({
          error: 'Unable to reach PhonePe Payment Gateway right now.',
        });
      }
    },
  );

  /**
   * Server-side PhonePe transaction status verification.
   * Requires authenticated user (owner of the transaction) or verified Admin.
   */
  app.get(
    '/api/payments/phonepe/status/:merchantTransactionId',
    verifyUserMiddleware,
    async (req: AuthenticatedRequest, res: Response) => {
      const merchantTransactionId = String(req.params.merchantTransactionId || '');
      if (!/^[a-zA-Z0-9_-]{8,64}$/.test(merchantTransactionId)) {
        res.status(400).json({ error: 'Invalid transaction ID format.' });
        return;
      }

      const existingTx = ledger.payments[merchantTransactionId];
      if (
        existingTx &&
        existingTx.uid !== req.authUser!.uid &&
        !req.authUser!.isAdmin
      ) {
        res.status(403).json({ error: 'You are not authorized to inspect this transaction.' });
        return;
      }

      // If already verified and applied on the server (e.g., via webhook), return idempotently
      if (existingTx && existingTx.membershipApplied && existingTx.status === 'SUCCESS') {
        const membership = getEffectiveServerMembership(existingTx.uid);
        res.json({
          configured: true,
          verified: true,
          duplicateBlocked: true,
          status: existingTx.status,
          merchantTransactionId,
          phonepeTransactionId: existingTx.phonepeTransactionId,
          amountInr: existingTx.amountInr,
          payment: existingTx,
          membership,
        });
        return;
      }

      const cfg = getPhonePeConfig();
      if (!cfg.configured) {
        res.status(503).json({
          configured: false,
          verified: false,
          status: 'FAILED',
          error: 'PhonePe Payment Gateway credentials are not configured on the server.',
        });
        return;
      }

      const statusPath = `/pg/v1/status/${cfg.merchantId}/${merchantTransactionId}`;
      const xVerify = `${sha256Hex(statusPath + cfg.saltKey)}###${cfg.saltIndex}`;

      try {
        const response = await fetch(`${cfg.baseUrl}${statusPath}`, {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
            'X-VERIFY': xVerify,
            'X-MERCHANT-ID': cfg.merchantId,
            accept: 'application/json',
          },
        });

        const data = (await response.json()) as {
          success?: boolean;
          code?: string;
          message?: string;
          data?: {
            merchantTransactionId?: string;
            transactionId?: string;
            amount?: number;
            state?: string;
          };
        };

        const isSuccess =
          Boolean(data?.success) &&
          (data?.code === 'PAYMENT_SUCCESS' || data?.data?.state === 'COMPLETED');
        const isPending =
          data?.code === 'PAYMENT_PENDING' || data?.data?.state === 'PENDING';

        const status: 'SUCCESS' | 'PENDING' | 'FAILED' = isSuccess
          ? 'SUCCESS'
          : isPending
            ? 'PENDING'
            : 'FAILED';

        const amountInr = data?.data?.amount
          ? Math.round(Number(data.data.amount) / 100)
          : existingTx?.amountInr ?? 0;

        const phonepeTransactionId = String(data?.data?.transactionId || '');

        const applied = applyVerifiedMembershipPayment({
          merchantTransactionId,
          phonepeTransactionId,
          amountInr,
          status,
        });

        res.json({
          configured: true,
          verified: isSuccess,
          status,
          merchantTransactionId,
          phonepeTransactionId,
          amountInr,
          message: data?.message || '',
          payment: applied.payment,
          membership: applied.membership,
        });
      } catch {
        res.status(502).json({
          verified: false,
          status: 'PENDING',
          error: 'Unable to verify payment status with PhonePe right now.',
        });
      }
    },
  );

  // Official PhonePe Server-to-Server Webhook with timing-safe X-VERIFY signature check
  app.post('/api/payments/phonepe/webhook', (req: Request, res: Response) => {
    const cfg = getPhonePeConfig();
    if (!cfg.configured) {
      res.status(503).json({ error: 'PhonePe not configured.' });
      return;
    }

    const headerVerify = String(req.headers['x-verify'] || '').trim();
    const base64Response =
      typeof req.body?.response === 'string' ? req.body.response : '';

    if (!headerVerify || !base64Response) {
      res.status(400).json({ error: 'Missing webhook payload or signature.' });
      return;
    }

    const expectedVerify = `${sha256Hex(base64Response + cfg.saltKey)}###${cfg.saltIndex}`;
    if (!timingSafeEquals(headerVerify, expectedVerify)) {
      res.status(401).json({ error: 'Invalid PhonePe webhook signature.' });
      return;
    }

    try {
      const decodedJson = Buffer.from(base64Response, 'base64').toString('utf8');
      const parsed = JSON.parse(decodedJson) as {
        success?: boolean;
        code?: string;
        data?: {
          merchantTransactionId?: string;
          transactionId?: string;
          amount?: number;
          state?: string;
        };
      };

      const txnId = parsed?.data?.merchantTransactionId;
      if (txnId) {
        const status: 'SUCCESS' | 'PENDING' | 'FAILED' =
          parsed.code === 'PAYMENT_SUCCESS' || parsed.data?.state === 'COMPLETED'
            ? 'SUCCESS'
            : parsed.code === 'PAYMENT_PENDING'
              ? 'PENDING'
              : 'FAILED';

        applyVerifiedMembershipPayment({
          merchantTransactionId: txnId,
          phonepeTransactionId: String(parsed.data?.transactionId || ''),
          amountInr: parsed.data?.amount
            ? Math.round(Number(parsed.data.amount) / 100)
            : 0,
          status,
        });
        ledger.webhookEventsVerified += 1;
        saveLedger();
      }

      res.status(200).json({ received: true });
    } catch {
      res.status(400).json({ error: 'Malformed webhook payload.' });
    }
  });

  // -------------------------------------------------------
  // Vite Dev Middleware or Static Production Build
  // -------------------------------------------------------
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Just Say Yes! server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

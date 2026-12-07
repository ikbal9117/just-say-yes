import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  deleteObject,
  getDownloadURL,
  ref as storageRef,
  uploadBytes,
} from 'firebase/storage';
import { auth, db, handleFirestoreError, OperationType, storage } from './firebase';
import {
  AbuseReportDoc,
  AdminActivityLogDoc,
  BLUEPRINT_LIMITS,
  CustomThemeDoc,
  detectDeviceType,
  detectPlatformName,
  DeviceType,
  generateShortId,
  InvitationAnalyticsDoc,
  InvitationPublicRecord,
  MediaGalleryDoc,
  MembershipPaymentDoc,
  MembershipPaymentStatus,
  ReportStatus,
  sanitizeHexColor,
  sanitizeMediaUrl,
  SupportPaymentDoc,
  SupportPaymentStatus,
  TemplateId,
  ThemeId,
  UserMembershipDoc,
  UserProfileRecord,
  WebsiteSettingsDoc,
} from '../types/invitation';

function toDate(value: unknown): Date | null {
  if (!value) return null;
  if (value instanceof Timestamp) return value.toDate();
  if (typeof value === 'object' && value !== null && 'toDate' in value) {
    return (value as { toDate: () => Date }).toDate();
  }
  return null;
}

export const DEFAULT_WEBSITE_SETTINGS: WebsiteSettingsDoc = {
  siteName: 'Just Say Yes!',
  tagline: 'Interactive invitations with a mischievous twist',
  logoUrl: '',
  maintenanceMode: false,
  maintenanceMessage:
    'We are doing a quick upgrade to make your invitations even sweeter. Please check back in a few minutes.',
  enableSupportWidget: true,
  enablePublicReports: true,
  enableGallery: true,
  defaultThemeId: 'rose-velvet',
  updatedAt: null,
  updatedBy: '',
};

/**
 * Syncs signed-in Firebase Auth user profile into `/users/{uid}` without exposing PII publicly.
 */
export async function syncUserProfile(user: User): Promise<UserProfileRecord | null> {
  const path = `users/${user.uid}`;
  try {
    const userRef = doc(db, 'users', user.uid);
    const snap = await getDoc(userRef);
    const deviceType = detectDeviceType();
    const platform = detectPlatformName();

    if (!snap.exists()) {
      await setDoc(userRef, {
        uid: user.uid,
        displayName: (user.displayName || 'Creator').slice(0, 80),
        email: (user.email || '').slice(0, 160),
        photoURL: (user.photoURL || '').slice(0, 500),
        deviceType,
        platform,
        isBlocked: false,
        createdAt: serverTimestamp(),
        lastActiveAt: serverTimestamp(),
      });
      return {
        uid: user.uid,
        displayName: user.displayName || 'Creator',
        email: user.email || '',
        photoURL: user.photoURL || '',
        deviceType,
        platform,
        isBlocked: false,
        createdAt: new Date(),
        lastActiveAt: new Date(),
      };
    }

    const existing = snap.data() as Record<string, unknown>;
    await updateDoc(userRef, {
      displayName: (user.displayName || String(existing.displayName || 'Creator')).slice(0, 80),
      photoURL: (user.photoURL || '').slice(0, 500),
      deviceType,
      platform,
      lastActiveAt: serverTimestamp(),
    });

    return {
      uid: user.uid,
      displayName: String(existing.displayName ?? user.displayName ?? 'Creator'),
      email: String(existing.email ?? user.email ?? ''),
      photoURL: String(existing.photoURL ?? user.photoURL ?? ''),
      deviceType,
      platform,
      isBlocked: Boolean(existing.isBlocked),
      createdAt: toDate(existing.createdAt),
      lastActiveAt: new Date(),
    };
  } catch (error) {
    console.warn('Non-blocking user profile sync issue:', path, error);
    return null;
  }
}

/**
 * Verifies admin authorization on the Express backend using Firebase Admin SDK `verifyIdToken`.
 */
export async function verifyAdminOnServer(
  user: User,
): Promise<{ authorized: boolean; email?: string; error?: string }> {
  try {
    const idToken = await user.getIdToken(true);
    const res = await fetch('/api/admin/verify', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${idToken}`,
      },
    });
    const data = (await res.json()) as {
      authorized?: boolean;
      email?: string;
      error?: string;
    };
    return {
      authorized: res.ok && Boolean(data.authorized),
      email: data.email,
      error: data.error,
    };
  } catch {
    return {
      authorized: false,
      error: 'Unable to reach admin verification service.',
    };
  }
}

/**
 * Reads public website branding & maintenance settings (`/websiteSettings/global`).
 */
export async function getWebsiteSettings(): Promise<WebsiteSettingsDoc> {
  const path = 'websiteSettings/global';
  try {
    const snap = await getDoc(doc(db, 'websiteSettings', 'global'));
    if (!snap.exists()) return DEFAULT_WEBSITE_SETTINGS;
    const d = snap.data() as Record<string, unknown>;
    return {
      siteName: String(d.siteName || DEFAULT_WEBSITE_SETTINGS.siteName),
      tagline: String(d.tagline || DEFAULT_WEBSITE_SETTINGS.tagline),
      logoUrl: String(d.logoUrl || ''),
      maintenanceMode: Boolean(d.maintenanceMode),
      maintenanceMessage: String(
        d.maintenanceMessage || DEFAULT_WEBSITE_SETTINGS.maintenanceMessage,
      ),
      enableSupportWidget: d.enableSupportWidget !== false,
      enablePublicReports: d.enablePublicReports !== false,
      enableGallery: d.enableGallery !== false,
      defaultThemeId: String(d.defaultThemeId || 'rose-velvet'),
      updatedAt: toDate(d.updatedAt),
      updatedBy: String(d.updatedBy || ''),
    };
  } catch {
    return DEFAULT_WEBSITE_SETTINGS;
  }
}

/**
 * Lists admin-managed media gallery items from Firestore `/mediaGallery`.
 */
export async function listFirestoreMediaGallery(
  includeDisabled = false,
): Promise<MediaGalleryDoc[]> {
  const path = 'mediaGallery';
  try {
    const snap = await getDocs(collection(db, 'mediaGallery'));
    const items = snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        title: String(data.title || 'Untitled'),
        caption: String(data.caption || ''),
        category:
          (data.category as MediaGalleryDoc['category']) || 'classic',
        url: String(data.url || ''),
        storagePath: String(data.storagePath || ''),
        isAnimated: Boolean(data.isAnimated),
        enabled: data.enabled !== false,
        createdAt: toDate(data.createdAt),
        updatedAt: toDate(data.updatedAt),
      };
    });
    const filtered = includeDisabled ? items : items.filter((i) => i.enabled);
    filtered.sort(
      (a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0),
    );
    return filtered;
  } catch {
    return [];
  }
}

/**
 * Lists admin-managed custom themes from Firestore `/themes`.
 */
export async function listFirestoreThemes(
  includeDisabled = false,
): Promise<CustomThemeDoc[]> {
  try {
    const snap = await getDocs(collection(db, 'themes'));
    const items = snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        name: String(data.name || 'Custom Theme'),
        vibe: String(data.vibe || ''),
        bgColorFrom: String(data.bgColorFrom || '#FFF1F4'),
        bgColorTo: String(data.bgColorTo || '#FFE0E8'),
        accentColor: String(data.accentColor || '#E11D48'),
        isDark: Boolean(data.isDark),
        disableAnimations: Boolean(data.disableAnimations),
        backgroundUrl: String(data.backgroundUrl || ''),
        enabled: data.enabled !== false,
        updatedAt: toDate(data.updatedAt),
      };
    });
    return includeDisabled ? items : items.filter((t) => t.enabled);
  } catch {
    return [];
  }
}

/**
 * Allows any receiver or user to report an inappropriate invitation.
 */
export async function submitAbuseReport(input: {
  targetType: 'invitation' | 'user';
  targetId: string;
  reason: string;
  details: string;
}): Promise<string> {
  const reportId = `rep_${generateShortId(10)}`;
  const path = `reports/${reportId}`;
  try {
    await setDoc(doc(db, 'reports', reportId), {
      id: reportId,
      targetType: input.targetType,
      targetId: input.targetId.trim().slice(0, 64),
      reason: input.reason.trim().slice(0, BLUEPRINT_LIMITS.REPORT_REASON_MAX),
      details: input.details.trim().slice(0, BLUEPRINT_LIMITS.REPORT_DETAILS_MAX),
      status: 'open',
      reviewedBy: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return reportId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// =============================================================
// Buy Me a Burger — 7-Day Membership (PhonePe Server-Verified)
// =============================================================

export interface PhonePeClientConfig {
  configured: boolean;
  env: 'sandbox' | 'production';
  minAmountInr: number;
  maxAmountInr: number;
  suggestedAmounts: number[];
  durationDays: number;
  durationHours: number;
}

export async function getPhonePeClientConfig(): Promise<PhonePeClientConfig> {
  const res = await fetch('/api/payments/phonepe/config');
  if (!res.ok) {
    return {
      configured: false,
      env: 'sandbox',
      minAmountInr: 10,
      maxAmountInr: 50000,
      suggestedAmounts: [10, 29, 49, 99, 199],
      durationDays: 7,
      durationHours: 168,
    };
  }
  return (await res.json()) as PhonePeClientConfig;
}

function mapMembershipDoc(uid: string, d: Record<string, unknown>): UserMembershipDoc {
  const startsAtMs = Number(d.startsAtMs || 0);
  const expiresAtMs = Number(d.expiresAtMs || 0);
  return {
    uid,
    userEmail: String(d.userEmail || ''),
    userName: String(d.userName || 'Creator'),
    startsAt: startsAtMs > 0 ? new Date(startsAtMs) : toDate(d.startsAt),
    expiresAt: expiresAtMs > 0 ? new Date(expiresAtMs) : toDate(d.expiresAt),
    startsAtMs,
    expiresAtMs,
    lastAmountInr: Number(d.lastAmountInr || 0),
    totalPaidInr: Number(d.totalPaidInr || 0),
    renewalCount: Number(d.renewalCount || 0),
    lastTransactionId: String(d.lastTransactionId || ''),
    verificationHash: String(d.verificationHash || ''),
    updatedAt: toDate(d.updatedAt),
  };
}

function mapMembershipPaymentDoc(
  id: string,
  d: Record<string, unknown>,
): MembershipPaymentDoc {
  return {
    id,
    merchantTransactionId: String(d.merchantTransactionId || id),
    phonepeTransactionId: String(d.phonepeTransactionId || ''),
    uid: String(d.uid || ''),
    userEmail: String(d.userEmail || ''),
    userName: String(d.userName || 'Creator'),
    amountInr: Number(d.amountInr || 0),
    status: (d.status as MembershipPaymentStatus) || 'PENDING',
    verifiedByServer: Boolean(d.verifiedByServer),
    membershipApplied: Boolean(d.membershipApplied),
    periodStartMs: Number(d.periodStartMs || 0),
    periodEndMs: Number(d.periodEndMs || 0),
    verificationHash: String(d.verificationHash || ''),
    refundNote: String(d.refundNote || ''),
    createdAt: toDate(d.createdAt),
    updatedAt: toDate(d.updatedAt),
  };
}

export async function initiateMembershipPayment(
  user: User,
  input: { amountInr: number },
): Promise<{
  configured: boolean;
  merchantTransactionId?: string;
  redirectUrl?: string;
  error?: string;
}> {
  const idToken = await user.getIdToken();
  const amountInr = Math.round(input.amountInr);
  const res = await fetch('/api/payments/phonepe/initiate', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ amountInr }),
  });

  const data = (await res.json()) as {
    configured?: boolean;
    merchantTransactionId?: string;
    redirectUrl?: string;
    error?: string;
  };

  if (res.ok && data.merchantTransactionId) {
    // Log initial unverified PENDING payment intent in Firestore (never grants membership!)
    try {
      await setDoc(doc(db, 'membershipPayments', data.merchantTransactionId), {
        id: data.merchantTransactionId,
        merchantTransactionId: data.merchantTransactionId,
        phonepeTransactionId: '',
        uid: user.uid,
        userEmail: (user.email || '').slice(0, 160),
        userName: (user.displayName || 'Creator').slice(0, 80),
        amountInr,
        status: 'PENDING',
        verifiedByServer: false,
        membershipApplied: false,
        periodStartMs: 0,
        periodEndMs: 0,
        verificationHash: '',
        refundNote: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      console.warn('Non-blocking membership payment intent log warning:', err);
    }
  }

  return {
    configured: data.configured !== false,
    merchantTransactionId: data.merchantTransactionId,
    redirectUrl: data.redirectUrl,
    error: data.error,
  };
}

interface ServerVerifiedMembershipPayload {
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
}

interface ServerVerifiedPaymentPayload {
  merchantTransactionId: string;
  phonepeTransactionId: string;
  uid: string;
  userEmail: string;
  userName: string;
  amountInr: number;
  status: MembershipPaymentStatus;
  verifiedByServer: boolean;
  membershipApplied: boolean;
  periodStartMs: number;
  periodEndMs: number;
  verificationHash: string;
  refundNote: string;
}

async function syncVerifiedReceiptToFirestore(
  payment: ServerVerifiedPaymentPayload | null | undefined,
  membership: ServerVerifiedMembershipPayload | null | undefined,
): Promise<void> {
  if (payment && payment.verificationHash && payment.merchantTransactionId) {
    try {
      const payRef = doc(db, 'membershipPayments', payment.merchantTransactionId);
      const existingSnap = await getDoc(payRef);
      if (existingSnap.exists()) {
        await updateDoc(payRef, {
          phonepeTransactionId: payment.phonepeTransactionId.slice(0, 80),
          status: payment.status,
          verifiedByServer: payment.verifiedByServer,
          membershipApplied: payment.membershipApplied,
          periodStartMs: payment.periodStartMs,
          periodEndMs: payment.periodEndMs,
          verificationHash: payment.verificationHash,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(payRef, {
          id: payment.merchantTransactionId,
          merchantTransactionId: payment.merchantTransactionId,
          phonepeTransactionId: payment.phonepeTransactionId.slice(0, 80),
          uid: payment.uid,
          userEmail: payment.userEmail.slice(0, 160),
          userName: payment.userName.slice(0, 80),
          amountInr: payment.amountInr,
          status: payment.status,
          verifiedByServer: payment.verifiedByServer,
          membershipApplied: payment.membershipApplied,
          periodStartMs: payment.periodStartMs,
          periodEndMs: payment.periodEndMs,
          verificationHash: payment.verificationHash,
          refundNote: payment.refundNote || '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      console.warn('Firestore payment receipt sync notice:', err);
    }
  }

  if (membership && membership.verificationHash && membership.uid) {
    try {
      await setDoc(doc(db, 'memberships', membership.uid), {
        uid: membership.uid,
        userEmail: membership.userEmail.slice(0, 160),
        userName: membership.userName.slice(0, 80),
        startsAtMs: membership.startsAtMs,
        expiresAtMs: membership.expiresAtMs,
        lastAmountInr: membership.lastAmountInr,
        totalPaidInr: membership.totalPaidInr,
        renewalCount: membership.renewalCount,
        lastTransactionId: membership.lastTransactionId,
        verificationHash: membership.verificationHash,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      console.warn('Firestore membership sync notice:', err);
    }
  }
}

export async function verifyMembershipPayment(
  user: User,
  merchantTransactionId: string,
): Promise<{
  verified: boolean;
  status: 'SUCCESS' | 'PENDING' | 'FAILED';
  phonepeTransactionId: string;
  amountInr: number;
  membership: UserMembershipDoc | null;
  error?: string;
}> {
  const idToken = await user.getIdToken();
  const res = await fetch(
    `/api/payments/phonepe/status/${encodeURIComponent(merchantTransactionId)}`,
    {
      headers: { Authorization: `Bearer ${idToken}` },
    },
  );
  const data = (await res.json()) as {
    verified?: boolean;
    status?: 'SUCCESS' | 'PENDING' | 'FAILED';
    phonepeTransactionId?: string;
    amountInr?: number;
    payment?: ServerVerifiedPaymentPayload | null;
    membership?: ServerVerifiedMembershipPayload | null;
    error?: string;
  };

  if (data.payment || data.membership) {
    await syncVerifiedReceiptToFirestore(data.payment, data.membership);
  }

  const mappedMembership = data.membership
    ? {
        uid: data.membership.uid,
        userEmail: data.membership.userEmail,
        userName: data.membership.userName,
        startsAt:
          data.membership.startsAtMs > 0
            ? new Date(data.membership.startsAtMs)
            : null,
        expiresAt:
          data.membership.expiresAtMs > 0
            ? new Date(data.membership.expiresAtMs)
            : null,
        startsAtMs: data.membership.startsAtMs,
        expiresAtMs: data.membership.expiresAtMs,
        lastAmountInr: data.membership.lastAmountInr,
        totalPaidInr: data.membership.totalPaidInr,
        renewalCount: data.membership.renewalCount,
        lastTransactionId: data.membership.lastTransactionId,
        verificationHash: data.membership.verificationHash,
        updatedAt: new Date(),
      }
    : null;

  return {
    verified: Boolean(data.verified),
    status: data.status || 'FAILED',
    phonepeTransactionId: data.phonepeTransactionId || '',
    amountInr: Number(data.amountInr || 0),
    membership: mappedMembership,
    error: data.error,
  };
}

export async function getUserMembershipAndPayments(user: User): Promise<{
  membership: UserMembershipDoc | null;
  payments: MembershipPaymentDoc[];
}> {
  let fsMembership: UserMembershipDoc | null = null;
  let fsPayments: MembershipPaymentDoc[] = [];

  try {
    const [mSnap, pSnap] = await Promise.all([
      getDoc(doc(db, 'memberships', user.uid)),
      getDocs(
        query(
          collection(db, 'membershipPayments'),
          where('uid', '==', user.uid),
          limit(50),
        ),
      ),
    ]);

    if (mSnap.exists()) {
      fsMembership = mapMembershipDoc(
        mSnap.id,
        mSnap.data() as Record<string, unknown>,
      );
    }

    fsPayments = pSnap.docs.map((d) =>
      mapMembershipPaymentDoc(d.id, d.data() as Record<string, unknown>),
    );
  } catch (err) {
    console.warn('Non-blocking Firestore membership read warning:', err);
  }

  try {
    const idToken = await user.getIdToken();
    const res = await fetch('/api/membership/me', {
      headers: { Authorization: `Bearer ${idToken}` },
    });
    if (res.ok) {
      const serverData = (await res.json()) as {
        startsAtMs: number | null;
        expiresAtMs: number | null;
        lastAmountInr: number;
        totalPaidInr: number;
        renewalCount: number;
        lastTransactionId: string;
        verificationHash: string;
        payments: (ServerVerifiedPaymentPayload & { createdAtMs?: number })[];
      };

      if (
        serverData.expiresAtMs &&
        serverData.verificationHash &&
        (!fsMembership || serverData.expiresAtMs > fsMembership.expiresAtMs)
      ) {
        const synced: UserMembershipDoc = {
          uid: user.uid,
          userEmail: user.email || '',
          userName: user.displayName || 'Creator',
          startsAt: serverData.startsAtMs ? new Date(serverData.startsAtMs) : null,
          expiresAt: new Date(serverData.expiresAtMs),
          startsAtMs: serverData.startsAtMs || 0,
          expiresAtMs: serverData.expiresAtMs,
          lastAmountInr: serverData.lastAmountInr,
          totalPaidInr: serverData.totalPaidInr,
          renewalCount: serverData.renewalCount,
          lastTransactionId: serverData.lastTransactionId,
          verificationHash: serverData.verificationHash,
          updatedAt: new Date(),
        };
        fsMembership = synced;
      }

      // Merge any server-tracked payments not yet in Firestore list
      const byId = new Map<string, MembershipPaymentDoc>();
      for (const p of fsPayments) byId.set(p.merchantTransactionId, p);
      for (const sp of serverData.payments || []) {
        if (!byId.has(sp.merchantTransactionId) || sp.verifiedByServer) {
          byId.set(sp.merchantTransactionId, {
            id: sp.merchantTransactionId,
            merchantTransactionId: sp.merchantTransactionId,
            phonepeTransactionId: sp.phonepeTransactionId,
            uid: sp.uid,
            userEmail: sp.userEmail,
            userName: sp.userName,
            amountInr: sp.amountInr,
            status: sp.status,
            verifiedByServer: sp.verifiedByServer,
            membershipApplied: sp.membershipApplied,
            periodStartMs: sp.periodStartMs,
            periodEndMs: sp.periodEndMs,
            verificationHash: sp.verificationHash,
            refundNote: sp.refundNote,
            createdAt: sp.createdAtMs ? new Date(sp.createdAtMs) : null,
            updatedAt: new Date(),
          });
        }
      }
      fsPayments = Array.from(byId.values());
    }
  } catch {
    // fallback to Firestore results
  }

  fsPayments.sort(
    (a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0),
  );

  return { membership: fsMembership, payments: fsPayments };
}

/**
 * Server-enforced membership check before generating or activating a public invitation link.
 * Throws Error("MEMBERSHIP_REQUIRED: ...") if the user does not hold a valid active 7-day membership.
 */
export async function authorizeInvitationPublish(): Promise<void> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in with Google first.');
  }

  let membershipProof: Record<string, unknown> | undefined;
  try {
    const snap = await getDoc(doc(db, 'memberships', user.uid));
    if (snap.exists()) {
      const d = snap.data() as Record<string, unknown>;
      membershipProof = {
        lastTransactionId: d.lastTransactionId,
        startsAtMs: d.startsAtMs,
        expiresAtMs: d.expiresAtMs,
        lastAmountInr: d.lastAmountInr,
        verificationHash: d.verificationHash,
      };
    }
  } catch {
    // proceed with server check
  }

  const idToken = await user.getIdToken();
  const res = await fetch('/api/invitations/authorize-publish', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ membershipProof }),
  });

  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as {
      code?: string;
      error?: string;
    };
    if (res.status === 402 || data.code === 'MEMBERSHIP_REQUIRED') {
      throw new Error(
        `MEMBERSHIP_REQUIRED:${
          data.error ||
          'Pay what you want (minimum ₹10) to unlock 7 days of membership and generate public links.'
        }`,
      );
    }
    throw new Error(
      data.error || 'Could not verify membership status on the server.',
    );
  }
}

export async function verifyPhonePePaymentStatus(merchantTransactionId: string): Promise<{
  verified: boolean;
  status: 'SUCCESS' | 'PENDING' | 'FAILED';
  phonepeTransactionId: string;
  amountInr: number;
  error?: string;
}> {
  const user = auth.currentUser;
  if (!user) {
    return {
      verified: false,
      status: 'FAILED',
      phonepeTransactionId: '',
      amountInr: 0,
      error: 'Please sign in to verify payment status.',
    };
  }
  const result = await verifyMembershipPayment(user, merchantTransactionId);
  return {
    verified: result.verified,
    status: result.status,
    phonepeTransactionId: result.phonepeTransactionId,
    amountInr: result.amountInr,
    error: result.error,
  };
}

// =============================================================
// Admin Operations & Immutable Audit Logging
// =============================================================

export async function logAdminAction(input: {
  actionType: string;
  targetType: string;
  targetId: string;
  summary: string;
}): Promise<void> {
  const actor = auth.currentUser;
  if (!actor) return;
  const logId = `log_${generateShortId(12)}`;
  const path = `adminActivityLogs/${logId}`;
  try {
    await setDoc(doc(db, 'adminActivityLogs', logId), {
      id: logId,
      actionType: input.actionType.slice(0, 60),
      actorUid: actor.uid,
      actorEmail: (actor.email || '').slice(0, 160),
      targetType: input.targetType.slice(0, 40),
      targetId: input.targetId.slice(0, 80),
      summary: input.summary.slice(0, BLUEPRINT_LIMITS.ADMIN_SUMMARY_MAX),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export interface AdminSnapshotData {
  users: UserProfileRecord[];
  invitations: InvitationPublicRecord[];
  analyticsByInvitation: Record<string, InvitationAnalyticsDoc>;
  reports: AbuseReportDoc[];
  payments: SupportPaymentDoc[];
  memberships: UserMembershipDoc[];
  membershipPayments: MembershipPaymentDoc[];
  logs: AdminActivityLogDoc[];
  media: MediaGalleryDoc[];
  themes: CustomThemeDoc[];
  settings: WebsiteSettingsDoc;
}

export async function fetchAdminDashboardData(): Promise<AdminSnapshotData> {
  try {
    const [
      usersSnap,
      invSnap,
      reportsSnap,
      paymentsSnap,
      membershipsSnap,
      membershipPaymentsSnap,
      logsSnap,
      mediaItems,
      themeItems,
      settings,
    ] = await Promise.all([
      getDocs(collection(db, 'users')),
      getDocs(collection(db, 'invitations')),
      getDocs(collection(db, 'reports')),
      getDocs(collection(db, 'supportPayments')),
      getDocs(collection(db, 'memberships')),
      getDocs(collection(db, 'membershipPayments')),
      getDocs(collection(db, 'adminActivityLogs')),
      listFirestoreMediaGallery(true),
      listFirestoreThemes(true),
      getWebsiteSettings(),
    ]);

    const users: UserProfileRecord[] = usersSnap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        uid: d.id,
        displayName: String(data.displayName || 'Creator'),
        email: String(data.email || ''),
        photoURL: String(data.photoURL || ''),
        deviceType: (data.deviceType as DeviceType) || 'desktop',
        platform: String(data.platform || 'Web'),
        isBlocked: Boolean(data.isBlocked),
        createdAt: toDate(data.createdAt),
        lastActiveAt: toDate(data.lastActiveAt),
      };
    });
    users.sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));

    const invitations: InvitationPublicRecord[] = invSnap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        creatorUid: String(data.creatorUid || ''),
        question: String(data.question || ''),
        yesText: String(data.yesText || 'YES'),
        noText: String(data.noText || 'NO'),
        senderName: String(data.senderName || ''),
        celebrationHeadline: String(data.celebrationHeadline || ''),
        themeId: (data.themeId as ThemeId) || 'rose-velvet',
        templateId: (data.templateId as TemplateId) || 'custom',
        bgColorFrom: String(data.bgColorFrom || '#FFF1F4'),
        bgColorTo: String(data.bgColorTo || '#FFE0E8'),
        accentColor: String(data.accentColor || '#E11D48'),
        emoji: String(data.emoji || ''),
        mediaUrl: String(data.mediaUrl || ''),
        isActive: data.isActive !== false,
        createdAt: toDate(data.createdAt),
        updatedAt: toDate(data.updatedAt),
      };
    });
    invitations.sort(
      (a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0),
    );

    // Aggregate real sessions for the newest 40 invitations
    const analyticsByInvitation: Record<string, InvitationAnalyticsDoc> = {};
    await Promise.all(
      invitations.slice(0, 40).map(async (inv) => {
        try {
          const sessSnap = await getDocs(
            collection(db, 'invitations', inv.id, 'sessions'),
          );
          let totalVisits = 0;
          let totalYesClicks = 0;
          let totalNoEscapes = 0;
          let mobileVisits = 0;
          let tabletVisits = 0;
          let desktopVisits = 0;

          for (const sDoc of sessSnap.docs) {
            const s = sDoc.data() as Record<string, unknown>;
            totalVisits += 1;
            if (s.saidYes) totalYesClicks += 1;
            totalNoEscapes += Number(s.noAttempts || 0);
            if (s.deviceType === 'mobile') mobileVisits += 1;
            else if (s.deviceType === 'tablet') tabletVisits += 1;
            else desktopVisits += 1;
          }

          analyticsByInvitation[inv.id] = {
            invitationId: inv.id,
            creatorUid: inv.creatorUid,
            totalVisits,
            totalYesClicks,
            totalNoEscapes,
            mobileVisits,
            tabletVisits,
            desktopVisits,
            updatedAt: inv.updatedAt,
          };
        } catch {
          analyticsByInvitation[inv.id] = {
            invitationId: inv.id,
            creatorUid: inv.creatorUid,
            totalVisits: 0,
            totalYesClicks: 0,
            totalNoEscapes: 0,
            mobileVisits: 0,
            tabletVisits: 0,
            desktopVisits: 0,
            updatedAt: inv.updatedAt,
          };
        }
      }),
    );

    const reports: AbuseReportDoc[] = reportsSnap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        targetType: (data.targetType as 'invitation' | 'user') || 'invitation',
        targetId: String(data.targetId || ''),
        reason: String(data.reason || ''),
        details: String(data.details || ''),
        status: (data.status as ReportStatus) || 'open',
        createdAt: toDate(data.createdAt),
        updatedAt: toDate(data.updatedAt),
        reviewedBy: String(data.reviewedBy || ''),
      };
    });
    reports.sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));

    const payments: SupportPaymentDoc[] = paymentsSnap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        merchantTransactionId: String(data.merchantTransactionId || d.id),
        phonepeTransactionId: String(data.phonepeTransactionId || ''),
        amountInr: Number(data.amountInr || 0),
        supporterName: String(data.supporterName || 'Anonymous'),
        message: String(data.message || ''),
        status: (data.status as SupportPaymentStatus) || 'PENDING',
        verifiedByServer: Boolean(data.verifiedByServer),
        refundNote: String(data.refundNote || ''),
        createdAt: toDate(data.createdAt),
        updatedAt: toDate(data.updatedAt),
      };
    });
    payments.sort(
      (a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0),
    );

    const logs: AdminActivityLogDoc[] = logsSnap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        actionType: String(data.actionType || ''),
        actorUid: String(data.actorUid || ''),
        actorEmail: String(data.actorEmail || ''),
        targetType: String(data.targetType || ''),
        targetId: String(data.targetId || ''),
        summary: String(data.summary || ''),
        createdAt: toDate(data.createdAt),
      };
    });
    logs.sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));

    const memberships: UserMembershipDoc[] = membershipsSnap.docs.map((d) =>
      mapMembershipDoc(d.id, d.data() as Record<string, unknown>),
    );
    memberships.sort((a, b) => b.expiresAtMs - a.expiresAtMs);

    const membershipPayments: MembershipPaymentDoc[] = membershipPaymentsSnap.docs.map(
      (d) => mapMembershipPaymentDoc(d.id, d.data() as Record<string, unknown>),
    );
    membershipPayments.sort(
      (a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0),
    );

    return {
      users,
      invitations,
      analyticsByInvitation,
      reports,
      payments,
      memberships,
      membershipPayments,
      logs,
      media: mediaItems,
      themes: themeItems,
      settings,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'admin_dashboard');
  }
}

export async function adminRefundMembershipPayment(
  payment: MembershipPaymentDoc,
  refundNote: string,
  revokeMembership: boolean,
): Promise<void> {
  const actor = auth.currentUser;
  if (!actor) throw new Error('Admin session required.');

  const idToken = await actor.getIdToken();
  await fetch('/api/admin/memberships/refund', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({
      merchantTransactionId: payment.merchantTransactionId,
      refundNote,
      revokeMembership,
    }),
  });

  const payPath = `membershipPayments/${payment.id}`;
  try {
    await updateDoc(doc(db, 'membershipPayments', payment.id), {
      status: 'REFUNDED',
      refundNote: refundNote.slice(0, 200),
      updatedAt: serverTimestamp(),
    });

    if (revokeMembership && payment.uid) {
      const mRef = doc(db, 'memberships', payment.uid);
      const mSnap = await getDoc(mRef);
      if (mSnap.exists()) {
        await updateDoc(mRef, {
          expiresAtMs: Date.now() - 1000,
          updatedAt: serverTimestamp(),
        });
      }
    }

    await logAdminAction({
      actionType: 'MEMBERSHIP_PAYMENT_REFUNDED',
      targetType: 'membershipPayments',
      targetId: payment.id,
      summary: `Marked membership payment ${payment.merchantTransactionId} (₹${payment.amountInr}) as REFUNDED${
        revokeMembership ? ' and expired membership' : ''
      }.`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, payPath);
  }
}

export async function adminSetUserBlocked(
  uid: string,
  isBlocked: boolean,
  displayName: string,
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      isBlocked,
      lastActiveAt: serverTimestamp(),
    });
    await logAdminAction({
      actionType: isBlocked ? 'USER_BLOCKED' : 'USER_UNBLOCKED',
      targetType: 'user',
      targetId: uid,
      summary: `${isBlocked ? 'Blocked' : 'Unblocked'} user account ${displayName} (${uid}).`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminUploadGalleryMedia(input: {
  file?: File | null;
  externalUrl?: string;
  title: string;
  caption: string;
  category: MediaGalleryDoc['category'];
  isAnimated: boolean;
}): Promise<MediaGalleryDoc> {
  const mediaId = `med_${generateShortId(10)}`;
  let finalUrl = sanitizeMediaUrl(input.externalUrl || '');
  let storagePath = '';

  if (input.file) {
    const safeExt = (input.file.name.split('.').pop() || 'jpg')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .slice(0, 6);
    storagePath = `mediaGallery/${mediaId}.${safeExt}`;
    const fileRef = storageRef(storage, storagePath);
    await uploadBytes(fileRef, input.file, {
      contentType: input.file.type || 'image/jpeg',
    });
    finalUrl = await getDownloadURL(fileRef);
  }

  if (!finalUrl) {
    throw new Error('Please upload an image/GIF file or provide a valid https:// URL.');
  }

  const path = `mediaGallery/${mediaId}`;
  try {
    await setDoc(doc(db, 'mediaGallery', mediaId), {
      id: mediaId,
      title: input.title.trim().slice(0, 80) || 'Untitled Media',
      caption: input.caption.trim().slice(0, 140),
      category: input.category,
      url: finalUrl.slice(0, BLUEPRINT_LIMITS.MEDIA_URL_MAX),
      storagePath,
      isAnimated: input.isAnimated || Boolean(input.file?.type === 'image/gif'),
      enabled: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await logAdminAction({
      actionType: 'MEDIA_UPLOADED',
      targetType: 'mediaGallery',
      targetId: mediaId,
      summary: `Added gallery media "${input.title.trim()}" (${input.category}).`,
    });

    return {
      id: mediaId,
      title: input.title.trim() || 'Untitled Media',
      caption: input.caption.trim(),
      category: input.category,
      url: finalUrl,
      storagePath,
      isAnimated: input.isAnimated,
      enabled: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function adminToggleMediaEnabled(
  mediaId: string,
  enabled: boolean,
  title: string,
): Promise<void> {
  const path = `mediaGallery/${mediaId}`;
  try {
    await updateDoc(doc(db, 'mediaGallery', mediaId), {
      enabled,
      updatedAt: serverTimestamp(),
    });
    await logAdminAction({
      actionType: enabled ? 'MEDIA_ENABLED' : 'MEDIA_DISABLED',
      targetType: 'mediaGallery',
      targetId: mediaId,
      summary: `${enabled ? 'Enabled' : 'Disabled'} gallery media "${title}".`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminDeleteGalleryMedia(item: MediaGalleryDoc): Promise<void> {
  const path = `mediaGallery/${item.id}`;
  try {
    if (item.storagePath) {
      try {
        await deleteObject(storageRef(storage, item.storagePath));
      } catch {
        // Ignore if object was already deleted from Storage
      }
    }
    await deleteDoc(doc(db, 'mediaGallery', item.id));
    await logAdminAction({
      actionType: 'MEDIA_DELETED',
      targetType: 'mediaGallery',
      targetId: item.id,
      summary: `Deleted gallery media "${item.title}".`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function adminSaveCustomTheme(input: {
  id?: string;
  name: string;
  vibe: string;
  bgColorFrom: string;
  bgColorTo: string;
  accentColor: string;
  isDark: boolean;
  disableAnimations: boolean;
  backgroundUrl: string;
  enabled: boolean;
}): Promise<CustomThemeDoc> {
  const themeId =
    input.id && BLUEPRINT_LIMITS.ID_PATTERN.test(input.id)
      ? input.id
      : `thm_${generateShortId(8)}`;
  const path = `themes/${themeId}`;
  try {
    await setDoc(doc(db, 'themes', themeId), {
      id: themeId,
      name: input.name.trim().slice(0, 60) || 'Custom Theme',
      vibe: input.vibe.trim().slice(0, 100),
      bgColorFrom: sanitizeHexColor(input.bgColorFrom, '#FFF1F4'),
      bgColorTo: sanitizeHexColor(input.bgColorTo, '#FFE0E8'),
      accentColor: sanitizeHexColor(input.accentColor, '#E11D48'),
      isDark: input.isDark,
      disableAnimations: input.disableAnimations,
      backgroundUrl: sanitizeMediaUrl(input.backgroundUrl),
      enabled: input.enabled,
      updatedAt: serverTimestamp(),
    });
    await logAdminAction({
      actionType: input.id ? 'THEME_UPDATED' : 'THEME_CREATED',
      targetType: 'themes',
      targetId: themeId,
      summary: `${input.id ? 'Updated' : 'Created'} theme "${input.name.trim()}".`,
    });
    return {
      id: themeId,
      name: input.name.trim() || 'Custom Theme',
      vibe: input.vibe.trim(),
      bgColorFrom: sanitizeHexColor(input.bgColorFrom, '#FFF1F4'),
      bgColorTo: sanitizeHexColor(input.bgColorTo, '#FFE0E8'),
      accentColor: sanitizeHexColor(input.accentColor, '#E11D48'),
      isDark: input.isDark,
      disableAnimations: input.disableAnimations,
      backgroundUrl: sanitizeMediaUrl(input.backgroundUrl),
      enabled: input.enabled,
      updatedAt: new Date(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminDeleteCustomTheme(
  themeId: string,
  name: string,
): Promise<void> {
  const path = `themes/${themeId}`;
  try {
    await deleteDoc(doc(db, 'themes', themeId));
    await logAdminAction({
      actionType: 'THEME_DELETED',
      targetType: 'themes',
      targetId: themeId,
      summary: `Deleted custom theme "${name}".`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function adminUpdateReportStatus(
  reportId: string,
  status: ReportStatus,
): Promise<void> {
  const path = `reports/${reportId}`;
  const actorEmail = auth.currentUser?.email || '';
  try {
    await updateDoc(doc(db, 'reports', reportId), {
      status,
      reviewedBy: actorEmail.slice(0, 160),
      updatedAt: serverTimestamp(),
    });
    await logAdminAction({
      actionType: 'REPORT_UPDATED',
      targetType: 'reports',
      targetId: reportId,
      summary: `Marked report ${reportId} as ${status}.`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminUpdatePaymentRecord(
  txnId: string,
  updates: {
    status: SupportPaymentStatus;
    phonepeTransactionId?: string;
    verifiedByServer?: boolean;
    refundNote?: string;
  },
): Promise<void> {
  const path = `supportPayments/${txnId}`;
  try {
    await updateDoc(doc(db, 'supportPayments', txnId), {
      status: updates.status,
      ...(updates.phonepeTransactionId !== undefined
        ? { phonepeTransactionId: updates.phonepeTransactionId.slice(0, 80) }
        : {}),
      ...(updates.verifiedByServer !== undefined
        ? { verifiedByServer: updates.verifiedByServer }
        : {}),
      ...(updates.refundNote !== undefined
        ? { refundNote: updates.refundNote.slice(0, 200) }
        : {}),
      updatedAt: serverTimestamp(),
    });
    await logAdminAction({
      actionType:
        updates.status === 'REFUNDED' ? 'PAYMENT_REFUNDED' : 'PAYMENT_STATUS_SYNCED',
      targetType: 'supportPayments',
      targetId: txnId,
      summary: `Updated payment ${txnId} status to ${updates.status}${
        updates.refundNote ? ` (${updates.refundNote})` : ''
      }.`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminSaveWebsiteSettings(
  settings: Omit<WebsiteSettingsDoc, 'updatedAt' | 'updatedBy'>,
): Promise<void> {
  const path = 'websiteSettings/global';
  const actorEmail = auth.currentUser?.email || '';
  try {
    await setDoc(doc(db, 'websiteSettings', 'global'), {
      siteName: settings.siteName.trim().slice(0, 60) || 'Just Say Yes!',
      tagline: settings.tagline.trim().slice(0, 140),
      logoUrl: sanitizeMediaUrl(settings.logoUrl),
      maintenanceMode: settings.maintenanceMode,
      maintenanceMessage: settings.maintenanceMessage.trim().slice(0, 260),
      enableSupportWidget: settings.enableSupportWidget,
      enablePublicReports: settings.enablePublicReports,
      enableGallery: settings.enableGallery,
      defaultThemeId: settings.defaultThemeId.slice(0, 40) || 'rose-velvet',
      updatedBy: actorEmail.slice(0, 160),
      updatedAt: serverTimestamp(),
    });
    await logAdminAction({
      actionType: 'SETTINGS_UPDATED',
      targetType: 'websiteSettings',
      targetId: 'global',
      summary: `Updated website settings (maintenanceMode=${String(
        settings.maintenanceMode,
      )}, defaultTheme=${settings.defaultThemeId}).`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Neutralizes spreadsheet formula injection and downloads an RFC-4180 CSV file.
 */
export function exportRowsToCsv(
  filename: string,
  headers: string[],
  rows: (string | number | boolean | null | undefined)[][],
): void {
  const escapeCell = (raw: string | number | boolean | null | undefined) => {
    let text = raw === null || raw === undefined ? '' : String(raw);
    if (/^[=+\-@\t\r]/.test(text)) {
      text = `'${text}`;
    }
    if (/[",\n\r]/.test(text)) {
      text = `"${text.replace(/"/g, '""')}"`;
    }
    return text;
  };

  const lines = [
    headers.map(escapeCell).join(','),
    ...rows.map((row) => row.map(escapeCell).join(',')),
  ];

  const blob = new Blob([lines.join('\r\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

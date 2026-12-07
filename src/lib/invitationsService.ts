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
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { authorizeInvitationPublish } from './platformService';
import {
  BLUEPRINT_LIMITS,
  DatePlanResponseRecord,
  detectDeviceType,
  DeviceType,
  generateShortId,
  InvitationAnalyticsSummary,
  InvitationDraft,
  InvitationPublicRecord,
  InvitationSessionRecord,
  RETRO_LIMITS,
  RetroDatePlannerConfig,
  sanitizeHexColor,
  sanitizeMediaUrl,
  sanitizeRetroConfig,
  TemplateId,
  ThemeId,
  validateInvitationDraft,
} from '../types/invitation';

const LAST_CREATE_KEY = 'jsy_last_create_ts';
const CREATE_COOLDOWN_MS = 2500;

function toDate(value: unknown): Date | null {
  if (!value) return null;
  if (value instanceof Timestamp) return value.toDate();
  if (typeof value === 'object' && value !== null && 'toDate' in value) {
    return (value as { toDate: () => Date }).toDate();
  }
  return null;
}

function clampString(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

function buildPublicPayload(
  id: string,
  creatorUid: string,
  draft: InvitationDraft,
  isActive: boolean,
) {
  const base: Record<string, unknown> = {
    id,
    creatorUid,
    question: clampString(draft.question, BLUEPRINT_LIMITS.QUESTION_MAX),
    yesText: clampString(draft.yesText, BLUEPRINT_LIMITS.YES_TEXT_MAX) || 'YES ❤️',
    noText: clampString(draft.noText, BLUEPRINT_LIMITS.NO_TEXT_MAX) || 'NO',
    senderName: clampString(draft.senderName, BLUEPRINT_LIMITS.SENDER_NAME_MAX),
    celebrationHeadline:
      clampString(draft.celebrationHeadline, BLUEPRINT_LIMITS.HEADLINE_MAX) ||
      'OMG! I knew you would say YES! ❤️',
    themeId: draft.themeId,
    templateId: draft.templateId,
    bgColorFrom: sanitizeHexColor(draft.bgColorFrom, '#FFF1F4'),
    bgColorTo: sanitizeHexColor(draft.bgColorTo, '#FFE0E8'),
    accentColor: sanitizeHexColor(draft.accentColor, '#E11D48'),
    emoji: draft.emoji.trim().slice(0, BLUEPRINT_LIMITS.EMOJI_MAX),
    mediaUrl: sanitizeMediaUrl(draft.mediaUrl),
    isActive,
  };
  if (draft.templateId === 'retro-pixel-kawaii') {
    base.retroConfig = sanitizeRetroConfig(draft.retroConfig);
  }
  return base;
}

function mapPublicDoc(id: string, data: Record<string, unknown>): InvitationPublicRecord {
  const templateId = (data.templateId as TemplateId) ?? 'custom';
  const rawRetro = data.retroConfig as Partial<RetroDatePlannerConfig> | undefined;
  return {
    id,
    creatorUid: String(data.creatorUid ?? ''),
    question: String(data.question ?? ''),
    yesText: String(data.yesText ?? 'YES'),
    noText: String(data.noText ?? 'NO'),
    senderName: String(data.senderName ?? ''),
    celebrationHeadline: String(
      data.celebrationHeadline ?? 'OMG! I knew you would say YES! ❤️',
    ),
    themeId: (data.themeId as ThemeId) ?? 'rose-velvet',
    templateId,
    bgColorFrom: String(data.bgColorFrom ?? '#FFF1F4'),
    bgColorTo: String(data.bgColorTo ?? '#FFE0E8'),
    accentColor: String(data.accentColor ?? '#E11D48'),
    emoji: String(data.emoji ?? '❤️'),
    mediaUrl: String(data.mediaUrl ?? ''),
    retroConfig:
      templateId === 'retro-pixel-kawaii'
        ? sanitizeRetroConfig(rawRetro)
        : undefined,
    isActive: data.isActive !== false,
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

/**
 * Creates a new shareable invitation and isolates the secret message in its own vault subcollection.
 */
export async function createInvitation(
  creatorUid: string,
  draft: InvitationDraft,
): Promise<string> {
  const validationError = validateInvitationDraft(draft);
  if (validationError) {
    throw new Error(validationError);
  }

  // Backend-enforced 7-day membership check (prevents payment bypass)
  await authorizeInvitationPublish();

  // Lightweight client-side spam protection cooldown
  if (typeof window !== 'undefined') {
    const lastTs = Number(window.sessionStorage.getItem(LAST_CREATE_KEY) ?? '0');
    if (Date.now() - lastTs < CREATE_COOLDOWN_MS) {
      throw new Error('Hold on a second before creating another invitation.');
    }
  }

  const invitationId = generateShortId(9);
  const publicPath = `invitations/${invitationId}`;
  const secretPath = `invitations/${invitationId}/secret/reveal`;

  try {
    const batch = writeBatch(db);
    const publicRef = doc(db, 'invitations', invitationId);
    const secretRef = doc(db, 'invitations', invitationId, 'secret', 'reveal');

    const payload = buildPublicPayload(invitationId, creatorUid, draft, true);
    batch.set(publicRef, {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(secretRef, {
      invitationId,
      creatorUid,
      secretMessage: clampString(
        draft.secretMessage,
        BLUEPRINT_LIMITS.SECRET_MESSAGE_MAX,
      ),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();

    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem(LAST_CREATE_KEY, String(Date.now()));
    }

    return invitationId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${publicPath} + ${secretPath}`);
  }
}

/**
 * Updates an existing invitation owned by the creator.
 */
export async function updateInvitation(
  creatorUid: string,
  invitationId: string,
  draft: InvitationDraft,
  isActive: boolean,
): Promise<void> {
  const validationError = validateInvitationDraft(draft);
  if (validationError) {
    throw new Error(validationError);
  }

  const publicPath = `invitations/${invitationId}`;
  try {
    const batch = writeBatch(db);
    const publicRef = doc(db, 'invitations', invitationId);
    const secretRef = doc(db, 'invitations', invitationId, 'secret', 'reveal');

    const payload = buildPublicPayload(invitationId, creatorUid, draft, isActive);
    const updateBody: Record<string, unknown> = {
      question: payload.question,
      yesText: payload.yesText,
      noText: payload.noText,
      senderName: payload.senderName,
      celebrationHeadline: payload.celebrationHeadline,
      themeId: payload.themeId,
      templateId: payload.templateId,
      bgColorFrom: payload.bgColorFrom,
      bgColorTo: payload.bgColorTo,
      accentColor: payload.accentColor,
      emoji: payload.emoji,
      mediaUrl: payload.mediaUrl,
      isActive: payload.isActive,
      updatedAt: serverTimestamp(),
    };
    if (payload.retroConfig) {
      updateBody.retroConfig = payload.retroConfig;
    }
    batch.update(publicRef, updateBody);

    batch.update(secretRef, {
      secretMessage: clampString(
        draft.secretMessage,
        BLUEPRINT_LIMITS.SECRET_MESSAGE_MAX,
      ),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, publicPath);
  }
}

/**
 * Toggles whether a shareable invitation link is active or paused.
 * Re-activating a paused link enforces an active 7-day membership unless called by admin.
 */
export async function setInvitationActiveStatus(
  invitationId: string,
  isActive: boolean,
  skipMembershipGate = false,
): Promise<void> {
  if (isActive && !skipMembershipGate) {
    await authorizeInvitationPublish();
  }
  const path = `invitations/${invitationId}`;
  try {
    await updateDoc(doc(db, 'invitations', invitationId), {
      isActive,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/**
 * Deletes an invitation and its secret vault document.
 */
export async function deleteInvitation(invitationId: string): Promise<void> {
  const path = `invitations/${invitationId}`;
  try {
    // Delete secret vault first while parent still exists for Master Gate rule check
    await deleteDoc(doc(db, 'invitations', invitationId, 'secret', 'reveal'));
    await deleteDoc(doc(db, 'invitations', invitationId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Reads ONLY the public question card by exact ID (never exposes the secret message).
 */
export async function getPublicInvitation(
  invitationId: string,
): Promise<InvitationPublicRecord | null> {
  if (
    !BLUEPRINT_LIMITS.ID_PATTERN.test(invitationId) ||
    invitationId.length < BLUEPRINT_LIMITS.ID_MIN ||
    invitationId.length > BLUEPRINT_LIMITS.ID_MAX
  ) {
    return null;
  }

  const path = `invitations/${invitationId}`;
  try {
    const snap = await getDoc(doc(db, 'invitations', invitationId));
    if (!snap.exists()) return null;
    return mapPublicDoc(snap.id, snap.data() as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

/**
 * Creator-only read of the secret message vault for editing/management.
 */
export async function getCreatorSecretMessage(
  invitationId: string,
): Promise<string> {
  const path = `invitations/${invitationId}/secret/reveal`;
  try {
    const snap = await getDoc(doc(db, 'invitations', invitationId, 'secret', 'reveal'));
    if (!snap.exists()) return '';
    return String(snap.data().secretMessage ?? '');
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

/**
 * Lists all invitations belonging to the signed-in creator (sorted newest first client-side).
 */
export async function listCreatorInvitations(
  creatorUid: string,
): Promise<InvitationPublicRecord[]> {
  const path = 'invitations';
  try {
    const q = query(
      collection(db, 'invitations'),
      where('creatorUid', '==', creatorUid),
      limit(50),
    );
    const snapshot = await getDocs(q);
    const items = snapshot.docs.map((d) =>
      mapPublicDoc(d.id, d.data() as Record<string, unknown>),
    );
    items.sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

/**
 * Loads creator-only analytics sessions for a single invitation.
 */
export async function getInvitationAnalytics(
  invitationId: string,
): Promise<InvitationAnalyticsSummary> {
  const path = `invitations/${invitationId}/sessions`;
  try {
    const [sessionsSnap, dateResponsesSnap] = await Promise.all([
      getDocs(
        query(collection(db, 'invitations', invitationId, 'sessions'), limit(200)),
      ),
      getDocs(
        query(
          collection(db, 'invitations', invitationId, 'dateResponses'),
          limit(100),
        ),
      ).catch(() => null),
    ]);

    const sessions: InvitationSessionRecord[] = sessionsSnap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        sessionId: d.id,
        invitationId: String(data.invitationId ?? invitationId),
        noAttempts: Number(data.noAttempts ?? 0),
        saidYes: Boolean(data.saidYes),
        deviceType: (data.deviceType as DeviceType) ?? 'desktop',
        visitedAt: toDate(data.visitedAt),
        yesAt: toDate(data.yesAt),
        updatedAt: toDate(data.updatedAt),
      };
    });

    sessions.sort(
      (a, b) => (b.visitedAt?.getTime() ?? 0) - (a.visitedAt?.getTime() ?? 0),
    );

    const dateResponses: DatePlanResponseRecord[] = dateResponsesSnap
      ? dateResponsesSnap.docs.map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            sessionId: d.id,
            invitationId: String(data.invitationId ?? invitationId),
            creatorUid: String(data.creatorUid ?? ''),
            saidYes: Boolean(data.saidYes ?? true),
            selectedDate: String(data.selectedDate ?? ''),
            selectedActivity: String(data.selectedActivity ?? ''),
            confirmationStatus: 'CONFIRMED',
            deviceType: (data.deviceType as DeviceType) ?? 'desktop',
            respondedAt: toDate(data.respondedAt),
          };
        })
      : [];

    dateResponses.sort(
      (a, b) =>
        (b.respondedAt?.getTime() ?? 0) - (a.respondedAt?.getTime() ?? 0),
    );

    const totalVisits = sessions.length;
    const totalYesClicks = sessions.filter((s) => s.saidYes).length;
    const totalNoEscapes = sessions.reduce((sum, s) => sum + s.noAttempts, 0);

    return {
      totalVisits,
      totalYesClicks,
      totalNoEscapes,
      sessions,
      dateResponses,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

/**
 * Generates or retrieves a per-tab anonymous session ID for tracking receiver visits without login.
 */
export function getOrCreateVisitorSessionId(invitationId: string): {
  sessionId: string;
  alreadyVisited: boolean;
} {
  const storageKey = `jsy_session_${invitationId}`;
  if (typeof window !== 'undefined') {
    const existing = window.sessionStorage.getItem(storageKey);
    if (existing && BLUEPRINT_LIMITS.ID_PATTERN.test(existing)) {
      return { sessionId: existing, alreadyVisited: true };
    }
    const created = `sess_${generateShortId(12)}`;
    window.sessionStorage.setItem(storageKey, created);
    return { sessionId: created, alreadyVisited: false };
  }
  return { sessionId: `sess_${generateShortId(12)}`, alreadyVisited: false };
}

/**
 * Records a single visit session document for an unauthenticated receiver.
 */
export async function recordSessionVisit(
  invitationId: string,
  sessionId: string,
): Promise<boolean> {
  const path = `invitations/${invitationId}/sessions/${sessionId}`;
  try {
    await setDoc(doc(db, 'invitations', invitationId, 'sessions', sessionId), {
      sessionId,
      invitationId,
      noAttempts: 0,
      saidYes: false,
      deviceType: detectDeviceType(),
      visitedAt: serverTimestamp(),
      yesAt: null,
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    // If the session doc already existed (e.g. tab refresh), fail gracefully without breaking UX
    const msg = error instanceof Error ? error.message : '';
    if (msg.includes('permission') || msg.includes('PERMISSION_DENIED')) {
      return false;
    }
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

/**
 * Debounced sync of NO button escape attempts while the receiver is still chasing NO.
 */
export async function syncSessionNoAttempts(
  invitationId: string,
  sessionId: string,
  noAttempts: number,
): Promise<void> {
  const clamped = Math.min(
    Math.max(0, Math.floor(noAttempts)),
    BLUEPRINT_LIMITS.MAX_NO_ATTEMPTS,
  );
  if (clamped <= 0) return;

  const path = `invitations/${invitationId}/sessions/${sessionId}`;
  try {
    await updateDoc(doc(db, 'invitations', invitationId, 'sessions', sessionId), {
      noAttempts: clamped,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    // Ignore benign race if user already clicked YES or session hasn't initialized
    console.warn('Skipped non-critical NO counter sync:', path, error);
  }
}

/**
 * Atomically records the YES confirmation + acceptance receipt, then unlocks and fetches the secret message vault.
 */
export async function commitYesAndRevealSecret(
  invitationId: string,
  sessionId: string,
  noAttempts: number,
  sessionExists: boolean,
): Promise<string> {
  const clampedAttempts = Math.min(
    Math.max(0, Math.floor(noAttempts)),
    BLUEPRINT_LIMITS.MAX_NO_ATTEMPTS,
  );
  const batchPath = `invitations/${invitationId}/acceptances/unlocked`;

  try {
    const batch = writeBatch(db);
    const sessionRef = doc(db, 'invitations', invitationId, 'sessions', sessionId);
    const acceptanceRef = doc(
      db,
      'invitations',
      invitationId,
      'acceptances',
      'unlocked',
    );

    if (sessionExists) {
      batch.update(sessionRef, {
        noAttempts: clampedAttempts,
        saidYes: true,
        yesAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(sessionRef, {
        sessionId,
        invitationId,
        noAttempts: clampedAttempts,
        saidYes: true,
        deviceType: detectDeviceType(),
        visitedAt: serverTimestamp(),
        yesAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    batch.set(acceptanceRef, {
      invitationId,
      lastSessionId: sessionId,
      acceptedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    // Fallback if session was already marked YES in an earlier refresh on the same tab
    const msg = error instanceof Error ? error.message : String(error);
    if (!msg.includes('permission') && !msg.includes('PERMISSION_DENIED')) {
      handleFirestoreError(error, OperationType.WRITE, batchPath);
    }
  }

  // Now that the YES acceptance receipt is committed, fetch the secret message vault
  const secretPath = `invitations/${invitationId}/secret/reveal`;
  try {
    const secretSnap = await getDoc(
      doc(db, 'invitations', invitationId, 'secret', 'reveal'),
    );
    if (!secretSnap.exists()) {
      return 'Thank you for saying YES! ❤️';
    }
    return String(secretSnap.data().secretMessage ?? 'Thank you for saying YES! ❤️');
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, secretPath);
  }
}

/**
 * Saves a receiver's confirmed Retro Pixel Kawaii date plan response once per session.
 * Duplicate submissions for the same session are gracefully prevented (create-only rule).
 */
export async function submitDatePlanResponse(params: {
  invitationId: string;
  creatorUid: string;
  sessionId: string;
  selectedDate: string;
  selectedActivity: string;
}): Promise<{ saved: boolean; alreadySubmitted?: boolean }> {
  const selectedDate = clampString(
    params.selectedDate,
    RETRO_LIMITS.DATE_MAX_LEN,
  );
  const selectedActivity = clampString(
    params.selectedActivity,
    RETRO_LIMITS.ACTIVITY_MAX_LEN,
  );
  if (!selectedDate || !selectedActivity) {
    throw new Error('Please choose both a date and an activity first.');
  }

  const path = `invitations/${params.invitationId}/dateResponses/${params.sessionId}`;
  try {
    await setDoc(
      doc(db, 'invitations', params.invitationId, 'dateResponses', params.sessionId),
      {
        sessionId: params.sessionId,
        invitationId: params.invitationId,
        creatorUid: params.creatorUid,
        saidYes: true,
        selectedDate,
        selectedActivity,
        confirmationStatus: 'CONFIRMED',
        deviceType: detectDeviceType(),
        respondedAt: serverTimestamp(),
      },
    );
    return { saved: true };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    // Because dateResponses is create-only (allow update: if false), a duplicate submission
    // from the same session triggers PERMISSION_DENIED — treat gracefully as already saved.
    if (msg.includes('permission') || msg.includes('PERMISSION_DENIED')) {
      return { saved: true, alreadySubmitted: true };
    }
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function buildShareUrl(invitationId: string): string {
  if (typeof window === 'undefined') return `/q/${invitationId}`;
  return `${window.location.origin}/q/${invitationId}`;
}

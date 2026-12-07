export type ThemeId =
  | 'rose-velvet'
  | 'sunlit-peach'
  | 'midnight-spark'
  | 'meadow-mint'
  | 'lavender-haze'
  | 'cherry-pop'
  | 'dark'
  | 'neon'
  | 'gta-san-andreas'
  | 'black-aesthetic'
  | 'monochrome'
  | string;

export type TemplateId =
  | 'retro-pixel-kawaii'
  | 'romantic'
  | 'funny'
  | 'friendship'
  | 'valentine'
  | 'confession'
  | 'challenge'
  | 'custom';

export type RetroPrankMode = 'escaping-no' | 'growing-yes';

export type RetroCharacterId =
  | 'kawaii-cat'
  | 'kawaii-bear'
  | 'kawaii-bunny'
  | 'kawaii-couple';

export interface RetroDatePlannerConfig {
  prankMode: RetroPrankMode;
  characterId: RetroCharacterId;
  activities: string[];
}

export type DeviceType = 'mobile' | 'tablet' | 'desktop';

/**
 * Verbatim validation constants synchronized with firebase-blueprint.json and firestore.rules.
 */
export const BLUEPRINT_LIMITS = {
  ID_MIN: 6,
  ID_MAX: 32,
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  THEME_ID_MIN: 2,
  THEME_ID_MAX: 40,
  SESSION_ID_MIN: 8,
  SESSION_ID_MAX: 64,
  QUESTION_MIN: 1,
  QUESTION_MAX: 200,
  YES_TEXT_MIN: 1,
  YES_TEXT_MAX: 40,
  NO_TEXT_MIN: 1,
  NO_TEXT_MAX: 40,
  SENDER_NAME_MAX: 60,
  HEADLINE_MIN: 1,
  HEADLINE_MAX: 120,
  SECRET_MESSAGE_MIN: 1,
  SECRET_MESSAGE_MAX: 1200,
  EMOJI_MAX: 16,
  MEDIA_URL_MAX: 500,
  HEX_COLOR_PATTERN: /^#[0-9a-fA-F]{6}$/,
  MAX_NO_ATTEMPTS: 500,
  REPORT_REASON_MAX: 80,
  REPORT_DETAILS_MAX: 600,
  SUPPORT_NAME_MAX: 60,
  SUPPORT_MESSAGE_MAX: 280,
  ADMIN_SUMMARY_MAX: 300,
} as const;

export interface InvitationDraft {
  question: string;
  yesText: string;
  noText: string;
  senderName: string;
  celebrationHeadline: string;
  secretMessage: string;
  themeId: ThemeId;
  templateId: TemplateId;
  bgColorFrom: string;
  bgColorTo: string;
  accentColor: string;
  emoji: string;
  mediaUrl: string;
  retroConfig?: RetroDatePlannerConfig;
}

export interface InvitationPublicRecord {
  id: string;
  creatorUid: string;
  question: string;
  yesText: string;
  noText: string;
  senderName: string;
  celebrationHeadline: string;
  themeId: ThemeId;
  templateId: TemplateId;
  bgColorFrom: string;
  bgColorTo: string;
  accentColor: string;
  emoji: string;
  mediaUrl: string;
  retroConfig?: RetroDatePlannerConfig;
  isActive: boolean;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface InvitationSessionRecord {
  sessionId: string;
  invitationId: string;
  noAttempts: number;
  saidYes: boolean;
  deviceType: DeviceType;
  visitedAt: Date | null;
  yesAt: Date | null;
  updatedAt: Date | null;
}

export interface DatePlanResponseRecord {
  sessionId: string;
  invitationId: string;
  creatorUid: string;
  saidYes: boolean;
  selectedDate: string;
  selectedActivity: string;
  confirmationStatus: 'CONFIRMED';
  deviceType: DeviceType;
  respondedAt: Date | null;
}

export interface InvitationAnalyticsSummary {
  totalVisits: number;
  totalYesClicks: number;
  totalNoEscapes: number;
  sessions: InvitationSessionRecord[];
  dateResponses: DatePlanResponseRecord[];
}

export interface UserProfileRecord {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
  deviceType: DeviceType;
  platform: string;
  isBlocked: boolean;
  createdAt: Date | null;
  lastActiveAt: Date | null;
}

export interface InvitationAnalyticsDoc {
  invitationId: string;
  creatorUid: string;
  totalVisits: number;
  totalYesClicks: number;
  totalNoEscapes: number;
  mobileVisits: number;
  tabletVisits: number;
  desktopVisits: number;
  updatedAt: Date | null;
}

export interface MediaGalleryDoc {
  id: string;
  title: string;
  caption: string;
  category: 'san-andreas' | 'black-aesthetic' | 'gifs' | 'memes' | 'classic';
  url: string;
  storagePath: string;
  isAnimated: boolean;
  enabled: boolean;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface CustomThemeDoc {
  id: string;
  name: string;
  vibe: string;
  bgColorFrom: string;
  bgColorTo: string;
  accentColor: string;
  isDark: boolean;
  disableAnimations: boolean;
  backgroundUrl: string;
  enabled: boolean;
  updatedAt: Date | null;
}

export type ReportStatus = 'open' | 'reviewed' | 'resolved' | 'dismissed';

export interface AbuseReportDoc {
  id: string;
  targetType: 'invitation' | 'user';
  targetId: string;
  reason: string;
  details: string;
  status: ReportStatus;
  createdAt: Date | null;
  updatedAt: Date | null;
  reviewedBy: string;
}

export type SupportPaymentStatus = 'PENDING' | 'SUCCESS' | 'FAILED' | 'REFUNDED';

export interface SupportPaymentDoc {
  id: string;
  merchantTransactionId: string;
  phonepeTransactionId: string;
  amountInr: number;
  supporterName: string;
  message: string;
  status: SupportPaymentStatus;
  verifiedByServer: boolean;
  refundNote: string;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export type MembershipPaymentStatus = 'PENDING' | 'SUCCESS' | 'FAILED' | 'REFUNDED';

export interface UserMembershipDoc {
  uid: string;
  userEmail: string;
  userName: string;
  startsAt: Date | null;
  expiresAt: Date | null;
  startsAtMs: number;
  expiresAtMs: number;
  lastAmountInr: number;
  totalPaidInr: number;
  renewalCount: number;
  lastTransactionId: string;
  verificationHash: string;
  updatedAt: Date | null;
}

export interface MembershipPaymentDoc {
  id: string;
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
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface AdminActivityLogDoc {
  id: string;
  actionType: string;
  actorUid: string;
  actorEmail: string;
  targetType: string;
  targetId: string;
  summary: string;
  createdAt: Date | null;
}

export interface WebsiteSettingsDoc {
  siteName: string;
  tagline: string;
  logoUrl: string;
  maintenanceMode: boolean;
  maintenanceMessage: string;
  enableSupportWidget: boolean;
  enablePublicReports: boolean;
  enableGallery: boolean;
  defaultThemeId: string;
  updatedAt: Date | null;
  updatedBy: string;
}

export function isMembershipCurrentlyActive(
  membership: UserMembershipDoc | null | undefined,
): boolean {
  if (!membership) return false;
  return membership.expiresAtMs > Date.now();
}

export function formatRemainingTime(expiresAtMs: number | null | undefined): string {
  if (!expiresAtMs) return 'Not active';
  const diffMs = expiresAtMs - Date.now();
  if (diffMs <= 0) return 'Expired';
  const totalMinutes = Math.floor(diffMs / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;
  if (days > 0) return `${days}d ${hours}h ${minutes}m remaining`;
  if (hours > 0) return `${hours}h ${minutes}m remaining`;
  return `${Math.max(1, minutes)}m remaining`;
}

export function sanitizeHexColor(value: string, fallback: string): string {
  const trimmed = value.trim();
  return BLUEPRINT_LIMITS.HEX_COLOR_PATTERN.test(trimmed) ? trimmed : fallback;
}

export function sanitizeMediaUrl(value: string): string {
  const trimmed = value.trim().slice(0, BLUEPRINT_LIMITS.MEDIA_URL_MAX);
  if (!trimmed) return '';
  if (
    trimmed.startsWith('/src/assets/images/') ||
    trimmed.startsWith('/gallery/') ||
    trimmed.startsWith('/assets/')
  ) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString().slice(0, BLUEPRINT_LIMITS.MEDIA_URL_MAX);
    }
    return '';
  } catch {
    return '';
  }
}

export function getContrastTextColor(hexColor: string): '#FFFFFF' | '#0A0A0A' {
  const clean = hexColor.replace('#', '');
  if (clean.length !== 6) return '#FFFFFF';
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const toLinear = (c: number) =>
    c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  const luminance =
    0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
  return luminance > 0.45 ? '#0A0A0A' : '#FFFFFF';
}

export const RETRO_LIMITS = {
  MIN_ACTIVITIES: 1,
  MAX_ACTIVITIES: 12,
  ACTIVITY_MAX_LEN: 60,
  DATE_MAX_LEN: 32,
} as const;

export const VALID_RETRO_PRANK_MODES: RetroPrankMode[] = [
  'escaping-no',
  'growing-yes',
];

export const VALID_RETRO_CHARACTERS: RetroCharacterId[] = [
  'kawaii-cat',
  'kawaii-bear',
  'kawaii-bunny',
  'kawaii-couple',
];

export const FALLBACK_RETRO_ACTIVITIES: string[] = [
  'Dinner Date 🍽️',
  'Movie Night 🎬',
  'Coffee & Walk ☕',
  'Ludo date 🎲',
  'Surprise Me 🎁',
];

export function sanitizeRetroConfig(
  raw: Partial<RetroDatePlannerConfig> | null | undefined,
): RetroDatePlannerConfig {
  const prankMode: RetroPrankMode =
    raw?.prankMode && VALID_RETRO_PRANK_MODES.includes(raw.prankMode)
      ? raw.prankMode
      : 'growing-yes';
  const characterId: RetroCharacterId =
    raw?.characterId && VALID_RETRO_CHARACTERS.includes(raw.characterId)
      ? raw.characterId
      : 'kawaii-cat';
  const seen = new Set<string>();
  const cleanedActivities: string[] = [];
  if (Array.isArray(raw?.activities)) {
    for (const item of raw.activities) {
      if (typeof item !== 'string') continue;
      const trimmed = item.trim().slice(0, RETRO_LIMITS.ACTIVITY_MAX_LEN);
      if (trimmed.length >= 1 && !seen.has(trimmed.toLowerCase())) {
        seen.add(trimmed.toLowerCase());
        cleanedActivities.push(trimmed);
        if (cleanedActivities.length >= RETRO_LIMITS.MAX_ACTIVITIES) break;
      }
    }
  }
  return {
    prankMode,
    characterId,
    activities:
      cleanedActivities.length >= RETRO_LIMITS.MIN_ACTIVITIES
        ? cleanedActivities
        : [...FALLBACK_RETRO_ACTIVITIES],
  };
}

export function validateInvitationDraft(draft: InvitationDraft): string | null {
  const question = draft.question.trim();
  if (question.length < BLUEPRINT_LIMITS.QUESTION_MIN) {
    return 'Please write a question before generating your link.';
  }
  if (question.length > BLUEPRINT_LIMITS.QUESTION_MAX) {
    return `Question must be ${BLUEPRINT_LIMITS.QUESTION_MAX} characters or fewer.`;
  }
  const yesText = draft.yesText.trim();
  if (!yesText || yesText.length > BLUEPRINT_LIMITS.YES_TEXT_MAX) {
    return `YES button text must be between 1 and ${BLUEPRINT_LIMITS.YES_TEXT_MAX} characters.`;
  }
  const noText = draft.noText.trim();
  if (!noText || noText.length > BLUEPRINT_LIMITS.NO_TEXT_MAX) {
    return `NO button text must be between 1 and ${BLUEPRINT_LIMITS.NO_TEXT_MAX} characters.`;
  }
  const secretMessage = draft.secretMessage.trim();
  if (!secretMessage || secretMessage.length > BLUEPRINT_LIMITS.SECRET_MESSAGE_MAX) {
    return `Secret reveal message must be between 1 and ${BLUEPRINT_LIMITS.SECRET_MESSAGE_MAX} characters.`;
  }
  if (draft.mediaUrl.trim() && !sanitizeMediaUrl(draft.mediaUrl)) {
    return 'Optional image or GIF must be a valid https:// URL or a built-in artwork.';
  }
  if (draft.templateId === 'retro-pixel-kawaii') {
    const activities = (draft.retroConfig?.activities ?? [])
      .map((a) => a.trim())
      .filter((a) => a.length > 0);
    if (activities.length < RETRO_LIMITS.MIN_ACTIVITIES) {
      return 'Add at least 1 date activity option for your Retro Pixel Kawaii planner.';
    }
    if (activities.length > RETRO_LIMITS.MAX_ACTIVITIES) {
      return `Please keep date activity options to ${RETRO_LIMITS.MAX_ACTIVITIES} or fewer.`;
    }
  }
  return null;
}

export function generateShortId(length = 9): string {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += alphabet[bytes[i] % alphabet.length];
  }
  return out;
}

export function detectDeviceType(): DeviceType {
  if (typeof window === 'undefined') return 'desktop';
  const w = window.innerWidth;
  if (w < 640) return 'mobile';
  if (w < 1024) return 'tablet';
  return 'desktop';
}

export function detectPlatformName(): string {
  if (typeof navigator === 'undefined') return 'Web';
  const ua = navigator.userAgent || '';
  if (/Android/i.test(ua)) return 'Android';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'iOS';
  if (/Mac/i.test(ua)) return 'macOS';
  if (/Windows/i.test(ua)) return 'Windows';
  if (/Linux/i.test(ua)) return 'Linux';
  return 'Web';
}

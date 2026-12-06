export type ThemeId =
  | 'rose-velvet'
  | 'sunlit-peach'
  | 'midnight-spark'
  | 'meadow-mint'
  | 'lavender-haze'
  | 'cherry-pop'
  | 'monochrome';

export type TemplateId =
  | 'romantic'
  | 'funny'
  | 'friendship'
  | 'valentine'
  | 'confession'
  | 'challenge'
  | 'custom';

export type DeviceType = 'mobile' | 'tablet' | 'desktop';

/**
 * Verbatim validation constants synchronized with firebase-blueprint.json and firestore.rules.
 */
export const BLUEPRINT_LIMITS = {
  ID_MIN: 6,
  ID_MAX: 32,
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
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

export interface InvitationAnalyticsSummary {
  totalVisits: number;
  totalYesClicks: number;
  totalNoEscapes: number;
  sessions: InvitationSessionRecord[];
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

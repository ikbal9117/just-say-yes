import { InvitationDraft, TemplateId, ThemeId } from '../types/invitation';

export const EDITORIAL_IMAGES = {
  envelope: '/src/assets/images/hero_love_envelope_1796562216725.jpg',
  roses: '/src/assets/images/template_romantic_roses_1796562217081.jpg',
  confetti: '/src/assets/images/template_playful_confetti_1796562215502.jpg',
  picnic: '/src/assets/images/template_friendship_picnic_1796562217323.jpg',
} as const;

export interface ThemePreset {
  id: ThemeId;
  name: string;
  vibe: string;
  bgColorFrom: string;
  bgColorTo: string;
  accentColor: string;
  isDark: boolean;
  cardBgClass: string;
  textPrimaryClass: string;
  textSecondaryClass: string;
  noButtonClass: string;
  floatingSymbols: string[];
}

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: 'rose-velvet',
    name: 'Rose Velvet',
    vibe: 'Warm blush & crimson',
    bgColorFrom: '#FFF1F4',
    bgColorTo: '#FFE0E8',
    accentColor: '#E11D48',
    isDark: false,
    cardBgClass: 'bg-white/75 border-rose-200/70',
    textPrimaryClass: 'text-[#2B1019]',
    textSecondaryClass: 'text-[#7A4454]',
    noButtonClass: 'bg-white/90 text-[#5C2B3A] border-rose-200 hover:bg-rose-50',
    floatingSymbols: ['❤️', '🌹', '✨', '💌'],
  },
  {
    id: 'sunlit-peach',
    name: 'Sunlit Peach',
    vibe: 'Golden hour warmth',
    bgColorFrom: '#FFF7ED',
    bgColorTo: '#FED7AA',
    accentColor: '#EA580C',
    isDark: false,
    cardBgClass: 'bg-white/78 border-orange-200/80',
    textPrimaryClass: 'text-[#2D180A]',
    textSecondaryClass: 'text-[#874B27]',
    noButtonClass: 'bg-white/90 text-[#6B3516] border-orange-200 hover:bg-orange-50',
    floatingSymbols: ['☀️', '🍑', '✨', '💛'],
  },
  {
    id: 'midnight-spark',
    name: 'Midnight Spark',
    vibe: 'Velvet evening sky',
    bgColorFrom: '#1C1124',
    bgColorTo: '#351738',
    accentColor: '#F43F5E',
    isDark: true,
    cardBgClass: 'bg-[#25152F]/75 border-rose-300/20',
    textPrimaryClass: 'text-[#FFF7FA]',
    textSecondaryClass: 'text-[#DFC2D0]',
    noButtonClass: 'bg-white/12 text-rose-50 border-white/20 hover:bg-white/20',
    floatingSymbols: ['✨', '🌙', '💖', '🥂'],
  },
  {
    id: 'meadow-mint',
    name: 'Meadow Mint',
    vibe: 'Fresh picnic daylight',
    bgColorFrom: '#ECFDF5',
    bgColorTo: '#D1FAE5',
    accentColor: '#059669',
    isDark: false,
    cardBgClass: 'bg-white/80 border-emerald-200/80',
    textPrimaryClass: 'text-[#0B291E]',
    textSecondaryClass: 'text-[#366B56]',
    noButtonClass: 'bg-white/90 text-[#1F543F] border-emerald-200 hover:bg-emerald-50',
    floatingSymbols: ['🍀', '🌼', '🫂', '✨'],
  },
  {
    id: 'lavender-haze',
    name: 'Lavender Haze',
    vibe: 'Dreamy twilight pastel',
    bgColorFrom: '#F5F3FF',
    bgColorTo: '#E9D5FF',
    accentColor: '#7C3AED',
    isDark: false,
    cardBgClass: 'bg-white/78 border-violet-200/80',
    textPrimaryClass: 'text-[#221238]',
    textSecondaryClass: 'text-[#614785]',
    noButtonClass: 'bg-white/90 text-[#492F70] border-violet-200 hover:bg-violet-50',
    floatingSymbols: ['💜', '🦋', '✨', '💌'],
  },
  {
    id: 'cherry-pop',
    name: 'Cherry Pop',
    vibe: 'Playful bold candy',
    bgColorFrom: '#FEF2F2',
    bgColorTo: '#FECDD3',
    accentColor: '#DC2626',
    isDark: false,
    cardBgClass: 'bg-white/82 border-red-200/80',
    textPrimaryClass: 'text-[#310C12]',
    textSecondaryClass: 'text-[#873440]',
    noButtonClass: 'bg-white/92 text-[#6E1F2A] border-red-200 hover:bg-red-50',
    floatingSymbols: ['🍒', '😂', '🎯', '❤️'],
  },
];

export function getThemePreset(themeId: ThemeId): ThemePreset {
  return THEME_PRESETS.find((t) => t.id === themeId) ?? THEME_PRESETS[0];
}

export interface InvitationTemplate {
  id: TemplateId;
  title: string;
  subtitle: string;
  emoji: string;
  previewImage?: string;
  draft: InvitationDraft;
}

export const INVITATION_TEMPLATES: InvitationTemplate[] = [
  {
    id: 'romantic',
    title: 'Romantic Date',
    subtitle: 'Classic dinner or sunset date invite',
    emoji: '🌹',
    previewImage: EDITORIAL_IMAGES.roses,
    draft: {
      question: 'Would you like to go on a date with me?',
      yesText: 'YES, take me out ❤️',
      noText: 'No thanks 💀',
      senderName: '',
      celebrationHeadline: 'OMG! I knew you would say YES! ❤️',
      secretMessage:
        "Congratulations! You've officially accepted my date invitation.\n\n📅 Date: This Saturday\n⏰ Time: 6:00 PM\n📍 Location: Our secret spot\n\nDress nicely — I'll handle the rest. See you there! 🌹",
      themeId: 'rose-velvet',
      templateId: 'romantic',
      bgColorFrom: '#FFF1F4',
      bgColorTo: '#FFE0E8',
      accentColor: '#E11D48',
      emoji: '🌹',
      mediaUrl: EDITORIAL_IMAGES.roses,
    },
  },
  {
    id: 'funny',
    title: 'Playful Prank',
    subtitle: 'Chaotic question for friends or crushes',
    emoji: '😂',
    previewImage: EDITORIAL_IMAGES.confetti,
    draft: {
      question: 'Be honest... am I your absolute favorite person?',
      yesText: 'Obviously YES 😂',
      noText: 'Never 🙄',
      senderName: '',
      celebrationHeadline: 'Caught in 4K! Screenshot saved! 📸',
      secretMessage:
        "Too late to take it back now — it's officially on the record.\n\nYour prize: one coffee or snack on me next time we hang out. Send me a screenshot to redeem! ☕✨",
      themeId: 'cherry-pop',
      templateId: 'funny',
      bgColorFrom: '#FEF2F2',
      bgColorTo: '#FECDD3',
      accentColor: '#DC2626',
      emoji: '😂',
      mediaUrl: EDITORIAL_IMAGES.confetti,
    },
  },
  {
    id: 'friendship',
    title: 'Best Friends',
    subtitle: 'Lock in your bestie forever',
    emoji: '🫂',
    previewImage: EDITORIAL_IMAGES.picnic,
    draft: {
      question: 'Will you be my best friend forever?',
      yesText: 'Forever & always 🫂',
      noText: 'Pass 🏃',
      senderName: '',
      celebrationHeadline: 'Bestie contract renewed for life! 🫂',
      secretMessage:
        "No take-backs allowed! You're stuck with my random voice notes, last-minute food runs, and terrible jokes forever.\n\nLet's plan our next hangout this weekend! 🍓☀️",
      themeId: 'meadow-mint',
      templateId: 'friendship',
      bgColorFrom: '#ECFDF5',
      bgColorTo: '#D1FAE5',
      accentColor: '#059669',
      emoji: '🫂',
      mediaUrl: EDITORIAL_IMAGES.picnic,
    },
  },
  {
    id: 'valentine',
    title: "Valentine's Day",
    subtitle: 'Sealed with a wax heart and roses',
    emoji: '💝',
    previewImage: EDITORIAL_IMAGES.envelope,
    draft: {
      question: 'Will you be my Valentine?',
      yesText: 'YES, always 💝',
      noText: 'Maybe not',
      senderName: '',
      celebrationHeadline: 'Best decision you made all year! 💝',
      secretMessage:
        "You just made my whole heart do backflips.\n\nSave the evening — dinner, dessert, and a little surprise are already waiting for you. 🌹💌",
      themeId: 'midnight-spark',
      templateId: 'valentine',
      bgColorFrom: '#1C1124',
      bgColorTo: '#351738',
      accentColor: '#F43F5E',
      emoji: '💝',
      mediaUrl: EDITORIAL_IMAGES.envelope,
    },
  },
  {
    id: 'confession',
    title: 'Secret Crush',
    subtitle: 'Playful way to break the ice',
    emoji: '💌',
    draft: {
      question: 'Are you secretly crushing on me?',
      yesText: 'Okay fine, YES 👀',
      noText: 'Definitely not',
      senderName: '',
      celebrationHeadline: 'I KNEW IT! Look at you blushing! 👀',
      secretMessage:
        "Good news — the feeling is 100% mutual.\n\nText me right now so we can stop pretending and actually hang out soon! 💌✨",
      themeId: 'lavender-haze',
      templateId: 'confession',
      bgColorFrom: '#F5F3FF',
      bgColorTo: '#E9D5FF',
      accentColor: '#7C3AED',
      emoji: '💌',
      mediaUrl: '',
    },
  },
  {
    id: 'challenge',
    title: 'Random Challenge',
    subtitle: 'Dare them to buy boba or dinner',
    emoji: '🎯',
    draft: {
      question: 'Are you treating me to dessert tonight?',
      yesText: 'YES, my treat! 🍰',
      noText: 'In your dreams',
      senderName: '',
      celebrationHeadline: 'Challenge accepted — no backing out! 🎯',
      secretMessage:
        "The universe has spoken and dessert is officially on you!\n\nPick the place and time — I'll bring the appetite. 🍨🔥",
      themeId: 'sunlit-peach',
      templateId: 'challenge',
      bgColorFrom: '#FFF7ED',
      bgColorTo: '#FED7AA',
      accentColor: '#EA580C',
      emoji: '🎯',
      mediaUrl: '',
    },
  },
];

export const BUILT_IN_ARTWORK_OPTIONS = [
  { id: 'none', label: 'No photo', url: '' },
  { id: 'envelope', label: 'Wax-Sealed Letter', url: EDITORIAL_IMAGES.envelope },
  { id: 'roses', label: 'Bistro Roses', url: EDITORIAL_IMAGES.roses },
  { id: 'confetti', label: 'Ribbon & Confetti', url: EDITORIAL_IMAGES.confetti },
  { id: 'picnic', label: 'Meadow Picnic', url: EDITORIAL_IMAGES.picnic },
] as const;

export const QUICK_EMOJIS = [
  '❤️',
  '🌹',
  '💝',
  '💌',
  '👀',
  '😂',
  '🫂',
  '🎯',
  '🥂',
  '✨',
  '🍓',
  '🦋',
];

/**
 * Progressively funnier messages shown as the receiver repeatedly tries to click NO.
 */
const ESCAPE_MESSAGE_TIERS: string[][] = [
  // Attempts 1–3: playful warm-up
  [
    'Nice try! 😂',
    'Nope, not happening!',
    'Wrong button, buddy!',
  ],
  // Attempts 4–6: teasing & pleading
  [
    'Are you sure? 🥺',
    'Try again! 😏',
    'That button has trust issues now.',
  ],
  // Attempts 7–10: dramatic destiny
  [
    'You can’t escape destiny!',
    'The universe says YES!',
    'Stop chasing me! 💀',
    'My cardio is unmatched 🏃💨',
  ],
  // Attempts 11+: hilarious surrender
  [
    'You’re really working for this NO, huh? 😂',
    'Plot twist: the NO button is an illusion.',
    'Just press YES already, my knees hurt! 😭',
    'Breaking news: YES is literally right there 👉',
    'I can do this all day. You cannot. 😏',
  ],
];

export function getProgressiveEscapeMessage(attemptCount: number): string {
  if (attemptCount <= 0) return '';
  if (attemptCount <= 3) {
    return ESCAPE_MESSAGE_TIERS[0][(attemptCount - 1) % ESCAPE_MESSAGE_TIERS[0].length];
  }
  if (attemptCount <= 6) {
    return ESCAPE_MESSAGE_TIERS[1][(attemptCount - 4) % ESCAPE_MESSAGE_TIERS[1].length];
  }
  if (attemptCount <= 10) {
    return ESCAPE_MESSAGE_TIERS[2][(attemptCount - 7) % ESCAPE_MESSAGE_TIERS[2].length];
  }
  return ESCAPE_MESSAGE_TIERS[3][(attemptCount - 11) % ESCAPE_MESSAGE_TIERS[3].length];
}

import {
  InvitationDraft,
  RetroCharacterId,
  RetroDatePlannerConfig,
  TemplateId,
  ThemeId,
} from '../types/invitation';

export const EDITORIAL_IMAGES = {
  envelope: '/src/assets/images/hero_love_envelope_1796562216725.jpg',
  roses: '/src/assets/images/template_romantic_roses_1796562217081.jpg',
  confetti: '/src/assets/images/template_playful_confetti_1796562215502.jpg',
  picnic: '/src/assets/images/template_friendship_picnic_1796562217323.jpg',
  groveCuldesac: '/src/assets/images/gallery_grove_culdesac_1796581802870.jpg',
  westcoastHero: '/src/assets/images/gallery_westcoast_hero_1796581804069.jpg',
  twilightHighway: '/src/assets/images/gallery_twilight_highway_1796581804490.jpg',
  obsidianSilk: '/src/assets/images/gallery_obsidian_silk_1796581803875.jpg',
  noirRose: '/src/assets/images/gallery_noir_rose_1796581804908.jpg',
  memeCatSideeye: '/src/assets/images/gallery_meme_cat_sideeye_1796581804843.jpg',
  pixelKawaiiCat: '/src/assets/images/pixel_kawaii_cat_1796590721346.jpg',
  pixelKawaiiBear: '/src/assets/images/pixel_kawaii_bear_1796590720444.jpg',
  pixelKawaiiBunny: '/src/assets/images/pixel_kawaii_bunny_1796590721967.jpg',
  pixelKawaiiCouple: '/src/assets/images/pixel_kawaii_couple_1796590723365.jpg',
} as const;

export interface RetroPixelCharacterOption {
  id: RetroCharacterId;
  label: string;
  caption: string;
  imageUrl: string;
  celebrateUrl: string;
}

export const RETRO_PIXEL_CHARACTERS: RetroPixelCharacterOption[] = [
  {
    id: 'kawaii-cat',
    label: 'Mochi Cat',
    caption: 'Pixel kitty holding a pink heart',
    imageUrl: EDITORIAL_IMAGES.pixelKawaiiCat,
    celebrateUrl: EDITORIAL_IMAGES.pixelKawaiiCouple,
  },
  {
    id: 'kawaii-bear',
    label: 'Strawberry Bear',
    caption: 'Teddy bear with a love letter',
    imageUrl: EDITORIAL_IMAGES.pixelKawaiiBear,
    celebrateUrl: EDITORIAL_IMAGES.pixelKawaiiCouple,
  },
  {
    id: 'kawaii-bunny',
    label: 'Blush Bunny',
    caption: 'Fluffy bunny with pixel flower',
    imageUrl: EDITORIAL_IMAGES.pixelKawaiiBunny,
    celebrateUrl: EDITORIAL_IMAGES.pixelKawaiiCouple,
  },
  {
    id: 'kawaii-couple',
    label: 'Cat & Bear Duo',
    caption: 'Cute pixel couple celebrating',
    imageUrl: EDITORIAL_IMAGES.pixelKawaiiCouple,
    celebrateUrl: EDITORIAL_IMAGES.pixelKawaiiCouple,
  },
];

export function getRetroCharacter(id?: RetroCharacterId): RetroPixelCharacterOption {
  return (
    RETRO_PIXEL_CHARACTERS.find((c) => c.id === id) ?? RETRO_PIXEL_CHARACTERS[0]
  );
}

export const DEFAULT_RETRO_ACTIVITIES: string[] = [
  'Dinner Date 🍽️',
  'Movie Night 🎬',
  'Coffee & Walk ☕',
  'Ludo date 🎲',
  'Surprise Me 🎁',
];

export const DEFAULT_RETRO_CONFIG: RetroDatePlannerConfig = {
  prankMode: 'growing-yes',
  characterId: 'kawaii-cat',
  activities: [...DEFAULT_RETRO_ACTIVITIES],
};

export const RETRO_GROWING_YES_MESSAGES: string[] = [
  'Heart broken </3',
  'Are you sure? 🥺',
  'Think again! 💭',
  'Really really sure?! 😭',
  'My pixel heart is crying 💔',
  'Wait—look how cute YES is getting 👉💗',
  'You are making the kitty sad 😿',
  'Just click YES already! 🎀',
  'Plot twist: YES is the only button left ✨',
];

export function getRetroGrowingYesMessage(attemptCount: number): string {
  if (attemptCount <= 0) return '';
  return RETRO_GROWING_YES_MESSAGES[
    (attemptCount - 1) % RETRO_GROWING_YES_MESSAGES.length
  ];
}

export const ANIMATED_GALLERY_MEDIA = {
  romanticHeartbeat: '/gallery/romantic-heartbeat.svg',
  romanticLoveLetter: '/gallery/romantic-love-letter.svg',
  funnySweatingChoice: '/gallery/funny-sweating-choice.svg',
  memeHereWeGo: '/gallery/meme-here-we-go.svg',
} as const;

export type MediaGalleryCategory =
  | 'all'
  | 'san-andreas'
  | 'black-aesthetic'
  | 'gifs'
  | 'memes'
  | 'classic';

export interface MediaGalleryItem {
  id: string;
  label: string;
  caption: string;
  category: Exclude<MediaGalleryCategory, 'all'>;
  url: string;
  isAnimated?: boolean;
}

export const MEDIA_GALLERY_CATEGORIES: {
  id: MediaGalleryCategory;
  label: string;
}[] = [
  { id: 'all', label: 'All' },
  { id: 'san-andreas', label: 'San Andreas' },
  { id: 'black-aesthetic', label: 'Black Aesthetic' },
  { id: 'gifs', label: 'Animated GIFs' },
  { id: 'memes', label: 'Memes' },
  { id: 'classic', label: 'Classic' },
];

export const MEDIA_GALLERY_ITEMS: MediaGalleryItem[] = [
  {
    id: 'sa-custom-love',
    label: 'San Andreas',
    caption: 'Iconic CJ romantic meme photo',
    category: 'san-andreas',
    url: '/assets/aistudio/logo_12_a5034486.jpeg',
  },
  {
    id: 'sa-grove',
    label: 'Grove Street Sunset',
    caption: 'San Andreas cul-de-sac golden hour',
    category: 'san-andreas',
    url: EDITORIAL_IMAGES.groveCuldesac,
  },
  {
    id: 'sa-cj-coupe',
    label: 'CJ & Green Coupe',
    caption: 'Iconic 90s West Coast character art',
    category: 'san-andreas',
    url: EDITORIAL_IMAGES.westcoastHero,
  },
  {
    id: 'sa-highway',
    label: 'Los Santos Twilight',
    caption: 'Freeway skyline & retro cruiser',
    category: 'san-andreas',
    url: EDITORIAL_IMAGES.twilightHighway,
  },
  {
    id: 'sa-here-we-go',
    label: 'Here We Go Again',
    caption: 'Animated West Coast sunset meme',
    category: 'san-andreas',
    url: ANIMATED_GALLERY_MEDIA.memeHereWeGo,
    isAnimated: true,
  },
  {
    id: 'black-obsidian',
    label: 'Obsidian Silk Noir',
    caption: 'Minimal matte black silk & stone',
    category: 'black-aesthetic',
    url: EDITORIAL_IMAGES.obsidianSilk,
  },
  {
    id: 'black-rose',
    label: 'Noir Velvet Rose',
    caption: 'Monochrome black rose on wet slate',
    category: 'black-aesthetic',
    url: EDITORIAL_IMAGES.noirRose,
  },
  {
    id: 'gif-heartbeat',
    label: 'Romantic Heartbeat',
    caption: 'Looping pulsing crimson heart',
    category: 'gifs',
    url: ANIMATED_GALLERY_MEDIA.romanticHeartbeat,
    isAnimated: true,
  },
  {
    id: 'gif-love-letter',
    label: 'Floating Love Letter',
    caption: 'Looping wax-sealed love note',
    category: 'gifs',
    url: ANIMATED_GALLERY_MEDIA.romanticLoveLetter,
    isAnimated: true,
  },
  {
    id: 'gif-sweating-choice',
    label: 'Escaping NO Struggle',
    caption: 'Funny looping YES vs NOPE animation',
    category: 'gifs',
    url: ANIMATED_GALLERY_MEDIA.funnySweatingChoice,
    isAnimated: true,
  },
  {
    id: 'meme-cat',
    label: 'Suspicious Cat Side-Eye',
    caption: 'Playful tuxedo cat reaction meme',
    category: 'memes',
    url: EDITORIAL_IMAGES.memeCatSideeye,
  },
  {
    id: 'meme-sweat-card',
    label: 'Daily Struggle Meme',
    caption: 'Chasing the NOPE button loop',
    category: 'memes',
    url: ANIMATED_GALLERY_MEDIA.funnySweatingChoice,
    isAnimated: true,
  },
  {
    id: 'classic-envelope',
    label: 'Wax-Sealed Letter',
    caption: 'Blush cotton envelope & rose',
    category: 'classic',
    url: EDITORIAL_IMAGES.envelope,
  },
  {
    id: 'classic-roses',
    label: 'Bistro Roses',
    caption: 'Sunlit marble table & red roses',
    category: 'classic',
    url: EDITORIAL_IMAGES.roses,
  },
  {
    id: 'classic-confetti',
    label: 'Ribbon & Confetti',
    caption: 'Festive satin bow & heart sweets',
    category: 'classic',
    url: EDITORIAL_IMAGES.confetti,
  },
  {
    id: 'classic-picnic',
    label: 'Meadow Picnic',
    caption: 'Summer picnic with best friends',
    category: 'classic',
    url: EDITORIAL_IMAGES.picnic,
  },
];

export interface ThemePreset {
  id: ThemeId;
  name: string;
  vibe: string;
  bgColorFrom: string;
  bgColorTo: string;
  accentColor: string;
  isDark: boolean;
  disableAnimations?: boolean;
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
    name: 'Funny Pop',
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
  {
    id: 'dark',
    name: 'Dark Slate',
    vibe: 'Deep charcoal editorial',
    bgColorFrom: '#0F172A',
    bgColorTo: '#1E293B',
    accentColor: '#F43F5E',
    isDark: true,
    cardBgClass: 'bg-slate-900/80 border-slate-700/80',
    textPrimaryClass: 'text-slate-50',
    textSecondaryClass: 'text-slate-300',
    noButtonClass: 'bg-slate-800/90 text-slate-100 border-slate-600 hover:bg-slate-700',
    floatingSymbols: ['🌙', '✨', '❤️', '🥂'],
  },
  {
    id: 'neon',
    name: 'Neon Pulse',
    vibe: 'Electric night glow',
    bgColorFrom: '#09090B',
    bgColorTo: '#1E1B4B',
    accentColor: '#EC4899',
    isDark: true,
    cardBgClass: 'bg-zinc-950/80 border-pink-500/35',
    textPrimaryClass: 'text-white',
    textSecondaryClass: 'text-pink-200',
    noButtonClass: 'bg-zinc-900/90 text-cyan-200 border-cyan-400/40 hover:bg-zinc-800',
    floatingSymbols: ['⚡', '💖', '✨', '🪩'],
  },
  {
    id: 'gta-san-andreas',
    name: 'GTA San Andreas',
    vibe: 'Golden Grove Street sunset',
    bgColorFrom: '#2C140A',
    bgColorTo: '#9A3412',
    accentColor: '#16A34A',
    isDark: true,
    cardBgClass: 'bg-[#1D110A]/82 border-amber-400/35',
    textPrimaryClass: 'text-amber-50',
    textSecondaryClass: 'text-amber-200',
    noButtonClass: 'bg-black/75 text-amber-100 border-amber-400/35 hover:bg-black/90',
    floatingSymbols: ['🌴', '🚗', '🔥', '💚'],
  },
  {
    id: 'black-aesthetic',
    name: 'Black Aesthetic',
    vibe: 'Matte obsidian & silver',
    bgColorFrom: '#050505',
    bgColorTo: '#141414',
    accentColor: '#E5E5E5',
    isDark: true,
    cardBgClass: 'bg-[#0D0D0D]/88 border-neutral-800',
    textPrimaryClass: 'text-neutral-50',
    textSecondaryClass: 'text-neutral-400',
    noButtonClass: 'bg-neutral-900 text-neutral-100 border-neutral-700 hover:bg-neutral-800',
    floatingSymbols: ['🖤', '✨', '🥀', '🌙'],
  },
  {
    id: 'monochrome',
    name: 'Monochrome',
    vibe: 'Pure B&W · Static minimal',
    bgColorFrom: '#0A0A0A',
    bgColorTo: '#171717',
    accentColor: '#FFFFFF',
    isDark: true,
    disableAnimations: true,
    cardBgClass: 'bg-[#121212] border-neutral-700',
    textPrimaryClass: 'text-white',
    textSecondaryClass: 'text-neutral-300',
    noButtonClass: 'bg-neutral-900 text-white border-neutral-500',
    floatingSymbols: [],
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
  isSpecialInteractive?: boolean;
  previewImage?: string;
  draft: InvitationDraft;
}

export const INVITATION_TEMPLATES: InvitationTemplate[] = [
  {
    id: 'retro-pixel-kawaii',
    title: 'Retro Pixel Kawaii 💗',
    subtitle: 'Turn your YES into a cute little date plan!',
    emoji: '💗',
    isSpecialInteractive: true,
    previewImage: EDITORIAL_IMAGES.pixelKawaiiCat,
    draft: {
      question: 'Will you go on a cute little date with me?',
      yesText: 'YES 💗',
      noText: 'NO :(',
      senderName: '',
      celebrationHeadline: "YAY! I'M SO GLAD U SAID YES!",
      secretMessage:
        "hey you! 💗\n\ni've been wanting to ask you this for a while.\nthank you for saying yes and picking our date plan — i genuinely can't wait to spend time with you!\n\ndress cozy, bring your cutest smile, and leave the rest to me ✨",
      themeId: 'rose-velvet',
      templateId: 'retro-pixel-kawaii',
      bgColorFrom: '#FFD6E8',
      bgColorTo: '#FF8EC4',
      accentColor: '#E11D48',
      emoji: '💗',
      mediaUrl: '',
      retroConfig: {
        prankMode: 'growing-yes',
        characterId: 'kawaii-cat',
        activities: [...DEFAULT_RETRO_ACTIVITIES],
      },
    },
  },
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

const ESCAPE_MESSAGE_TIERS: string[][] = [
  ['Nice try! 😂', 'Nope, not happening!', 'Wrong button, buddy!'],
  ['Are you sure? 🥺', 'Try again! 😏', 'That button has trust issues now.'],
  [
    'You can’t escape destiny!',
    'The universe says YES!',
    'Stop chasing me! 💀',
    'My cardio is unmatched 🏃💨',
  ],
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

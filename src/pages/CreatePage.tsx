import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Check,
  Copy,
  ExternalLink,
  Eye,
  Heart,
  Image as ImageIcon,
  Lock,
  Palette,
  Plus,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { BuyMeABurgerModal } from '../components/BuyMeABurgerModal';
import { InteractiveInvitationStage } from '../components/InteractiveInvitationStage';
import { RetroDatePlannerStage } from '../components/retro/RetroDatePlannerStage';
import { useAuth } from '../context/AuthContext';
import {
  DEFAULT_RETRO_ACTIVITIES,
  DEFAULT_RETRO_CONFIG,
  INVITATION_TEMPLATES,
  MEDIA_GALLERY_CATEGORIES,
  MEDIA_GALLERY_ITEMS,
  MediaGalleryCategory,
  QUICK_EMOJIS,
  RETRO_PIXEL_CHARACTERS,
  THEME_PRESETS,
} from '../data/presets';
import {
  buildShareUrl,
  createInvitation,
  getCreatorSecretMessage,
  getPublicInvitation,
  updateInvitation,
} from '../lib/invitationsService';
import {
  listFirestoreMediaGallery,
  listFirestoreThemes,
} from '../lib/platformService';
import {
  BLUEPRINT_LIMITS,
  CustomThemeDoc,
  InvitationDraft,
  MediaGalleryDoc,
  RETRO_LIMITS,
  RetroCharacterId,
  RetroDatePlannerConfig,
  RetroPrankMode,
  sanitizeRetroConfig,
  ThemeId,
  validateInvitationDraft,
} from '../types/invitation';

export function CreatePage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const {
    user,
    userProfile,
    membership,
    hasActiveMembership,
    signInWithGoogle,
    signingIn,
    authError,
    clearAuthError,
  } = useAuth();

  const editId = searchParams.get('edit');
  const templateParam = searchParams.get('template');

  const initialTemplate =
    INVITATION_TEMPLATES.find((t) => t.id === templateParam) ??
    INVITATION_TEMPLATES.find((t) => t.id === 'romantic') ??
    INVITATION_TEMPLATES[0];

  const [draft, setDraft] = useState<InvitationDraft>(() => {
    if (!editId && !templateParam && typeof window !== 'undefined') {
      try {
        const saved = window.sessionStorage.getItem('jsy_create_draft_v1');
        if (saved) {
          return { ...initialTemplate.draft, ...(JSON.parse(saved) as Partial<InvitationDraft>) };
        }
      } catch {
        // ignore storage read error
      }
    }
    return { ...initialTemplate.draft };
  });
  const [membershipModalOpen, setMembershipModalOpen] = useState(false);
  const [membershipGateNote, setMembershipGateNote] = useState<string | undefined>(
    undefined,
  );
  const [editingActive, setEditingActive] = useState(true);
  const [loadingEdit, setLoadingEdit] = useState(Boolean(editId));
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [publishedId, setPublishedId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [fullPreviewOpen, setFullPreviewOpen] = useState(false);
  const [galleryCategory, setGalleryCategory] =
    useState<MediaGalleryCategory>('all');
  const [inspectMedia, setInspectMedia] = useState<{
    label: string;
    caption: string;
    url: string;
  } | null>(null);
  const [remoteMedia, setRemoteMedia] = useState<MediaGalleryDoc[]>([]);
  const [remoteThemes, setRemoteThemes] = useState<CustomThemeDoc[]>([]);
  const [customActivityInput, setCustomActivityInput] = useState('');

  const isRetroTemplate = draft.templateId === 'retro-pixel-kawaii';
  const currentRetroConfig: RetroDatePlannerConfig = sanitizeRetroConfig(
    draft.retroConfig ?? DEFAULT_RETRO_CONFIG,
  );

  const updateRetroConfig = (
    updater: (prev: RetroDatePlannerConfig) => RetroDatePlannerConfig,
  ) => {
    setDraft((prev) => ({
      ...prev,
      retroConfig: updater(
        sanitizeRetroConfig(prev.retroConfig ?? DEFAULT_RETRO_CONFIG),
      ),
    }));
  };

  const handleTogglePresetActivity = (label: string) => {
    updateRetroConfig((cfg) => {
      const exists = cfg.activities.includes(label);
      if (exists) {
        if (cfg.activities.length <= RETRO_LIMITS.MIN_ACTIVITIES) return cfg;
        return {
          ...cfg,
          activities: cfg.activities.filter((a) => a !== label),
        };
      }
      if (cfg.activities.length >= RETRO_LIMITS.MAX_ACTIVITIES) return cfg;
      return {
        ...cfg,
        activities: [...cfg.activities, label],
      };
    });
  };

  const handleAddCustomActivity = () => {
    const cleaned = customActivityInput
      .trim()
      .slice(0, RETRO_LIMITS.ACTIVITY_MAX_LEN);
    if (!cleaned) return;
    updateRetroConfig((cfg) => {
      if (cfg.activities.length >= RETRO_LIMITS.MAX_ACTIVITIES) return cfg;
      if (
        cfg.activities.some(
          (a) => a.toLowerCase() === cleaned.toLowerCase(),
        )
      ) {
        return cfg;
      }
      return { ...cfg, activities: [...cfg.activities, cleaned] };
    });
    setCustomActivityInput('');
  };

  const handleRemoveActivity = (label: string) => {
    updateRetroConfig((cfg) => {
      if (cfg.activities.length <= RETRO_LIMITS.MIN_ACTIVITIES) return cfg;
      return {
        ...cfg,
        activities: cfg.activities.filter((a) => a !== label),
      };
    });
  };

  useEffect(() => {
    let active = true;
    void Promise.all([listFirestoreMediaGallery(false), listFirestoreThemes(false)]).then(
      ([mediaDocs, themeDocs]) => {
        if (!active) return;
        setRemoteMedia(mediaDocs);
        setRemoteThemes(themeDocs);
      },
    );
    return () => {
      active = false;
    };
  }, []);

  const allThemes = [
    ...THEME_PRESETS,
    ...remoteThemes
      .filter((rt) => !THEME_PRESETS.some((bp) => bp.id === rt.id))
      .map((rt) => ({
        id: rt.id,
        name: rt.name,
        vibe: rt.vibe || 'Custom theme',
        bgColorFrom: rt.bgColorFrom,
        bgColorTo: rt.bgColorTo,
        accentColor: rt.accentColor,
        isDark: rt.isDark,
        disableAnimations: rt.disableAnimations,
      })),
  ];

  const allGalleryItems = [
    ...remoteMedia.map((m) => ({
      id: m.id,
      label: m.title,
      caption: m.caption || 'Admin gallery pick',
      category: m.category,
      url: m.url,
      isAnimated: m.isAnimated,
    })),
    ...MEDIA_GALLERY_ITEMS,
  ];

  // Load existing invitation if editing
  useEffect(() => {
    if (!editId || !user) {
      setLoadingEdit(false);
      return;
    }

    let cancelled = false;
    setLoadingEdit(true);

    (async () => {
      try {
        const pub = await getPublicInvitation(editId);
        if (cancelled) return;
        if (!pub || pub.creatorUid !== user.uid) {
          setFormError('Could not load that invitation for editing.');
          setLoadingEdit(false);
          return;
        }
        const secretMessage = await getCreatorSecretMessage(editId);
        if (cancelled) return;

        setEditingActive(pub.isActive);
        setDraft({
          question: pub.question,
          yesText: pub.yesText,
          noText: pub.noText,
          senderName: pub.senderName,
          celebrationHeadline: pub.celebrationHeadline,
          secretMessage: secretMessage || '',
          themeId: pub.themeId,
          templateId: pub.templateId,
          bgColorFrom: pub.bgColorFrom,
          bgColorTo: pub.bgColorTo,
          accentColor: pub.accentColor,
          emoji: pub.emoji,
          mediaUrl: pub.mediaUrl,
          retroConfig:
            pub.templateId === 'retro-pixel-kawaii'
              ? sanitizeRetroConfig(pub.retroConfig)
              : undefined,
        });
      } catch (err) {
        if (!cancelled) {
          setFormError(
            err instanceof Error ? err.message : 'Unable to load invitation.',
          );
        }
      } finally {
        if (!cancelled) setLoadingEdit(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [editId, user]);

  // Apply template when query parameter changes (in create mode)
  useEffect(() => {
    if (editId || !templateParam) return;
    const found = INVITATION_TEMPLATES.find((t) => t.id === templateParam);
    if (found) {
      setDraft({ ...found.draft });
    }
  }, [editId, templateParam]);

  const applyTemplate = (templateId: string) => {
    const found = INVITATION_TEMPLATES.find((t) => t.id === templateId);
    if (!found) return;
    setDraft((prev) => ({
      ...found.draft,
      senderName: prev.senderName,
    }));
    setFormError(null);
  };

  const applyTheme = (themeId: ThemeId) => {
    const preset = allThemes.find((t) => t.id === themeId);
    if (!preset) return;
    setDraft((prev) => ({
      ...prev,
      themeId: preset.id,
      bgColorFrom: preset.bgColorFrom,
      bgColorTo: preset.bgColorTo,
      accentColor: preset.accentColor,
    }));
  };

  // Persist unsaved creator draft in sessionStorage so returning from PhonePe checkout keeps edits
  useEffect(() => {
    if (editId || typeof window === 'undefined') return;
    try {
      window.sessionStorage.setItem('jsy_create_draft_v1', JSON.stringify(draft));
    } catch {
      // ignore storage quota error
    }
  }, [draft, editId]);

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    clearAuthError();

    if (userProfile?.isBlocked) {
      setFormError(
        'Your account is currently restricted from publishing new invitations.',
      );
      return;
    }

    const validationErr = validateInvitationDraft(draft);
    if (validationErr) {
      setFormError(validationErr);
      return;
    }

    let activeUser = user;
    if (!activeUser) {
      activeUser = await signInWithGoogle();
      if (!activeUser) return;
    }

    // Creating new public links requires an active 7-day membership (editing an already-published invite is allowed)
    if (!editId && !hasActiveMembership) {
      setMembershipGateNote(
        'Your draft is saved. Unlock a 7-day membership (pay what you want, minimum ₹10) to generate and share your public link.',
      );
      setMembershipModalOpen(true);
      return;
    }

    setSubmitting(true);
    try {
      if (editId) {
        await updateInvitation(activeUser.uid, editId, draft, editingActive);
        setPublishedId(editId);
      } else {
        const newId = await createInvitation(activeUser.uid, draft);
        setPublishedId(newId);
        if (typeof window !== 'undefined') {
          window.sessionStorage.removeItem('jsy_create_draft_v1');
        }
      }
    } catch (err) {
      let msg = 'Could not save your invitation. Please try again.';
      if (err instanceof Error) {
        if (err.message.startsWith('MEMBERSHIP_REQUIRED:')) {
          setMembershipGateNote(err.message.replace('MEMBERSHIP_REQUIRED:', '').trim());
          setMembershipModalOpen(true);
          setSubmitting(false);
          return;
        }
        try {
          const parsed = JSON.parse(err.message) as { error?: string };
          msg = parsed.error || err.message;
        } catch {
          msg = err.message;
        }
      }
      setFormError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const shareUrl = publishedId ? buildShareUrl(publishedId) : '';

  const handleCopyShareUrl = async () => {
    if (!shareUrl) return;
    if (!hasActiveMembership) {
      setMembershipGateNote(
        'Renew your 7-day membership (minimum ₹10) to copy or share public invitation links.',
      );
      setMembershipModalOpen(true);
      return;
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setFormError('Could not copy automatically. Please copy the link manually.');
    }
  };

  const whatsappShareHref = shareUrl
    ? `https://wa.me/?text=${encodeURIComponent(
        `I have a quick question for you… 👀 ${shareUrl}`,
      )}`
    : '#';

  const telegramShareHref = shareUrl
    ? `https://t.me/share/url?url=${encodeURIComponent(
        shareUrl,
      )}&text=${encodeURIComponent('I have a quick question for you… 👀')}`
    : '#';

  if (loadingEdit) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center p-8">
        <div className="text-center">
          <Heart className="w-8 h-8 text-rose-600 animate-pulse mx-auto mb-3" />
          <p className="text-sm text-[#65565E]">Loading your invitation...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-5 sm:px-8 py-8 lg:py-12">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 border-b border-[#EFE6E2]">
        <div>
          <p className="text-sm font-semibold text-rose-700 mb-1.5">
            {editId ? 'Edit invitation' : 'Creator studio'}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#1B1418]">
            {editId
              ? 'Update your shareable question'
              : 'Craft your irresistible question'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {!hasActiveMembership && (
            <button
              type="button"
              onClick={() => {
                setMembershipGateNote(undefined);
                setMembershipModalOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-800 hover:bg-rose-100 transition-colors cursor-pointer whitespace-nowrap"
            >
              🍔 Unlock 7-Day Membership (Min ₹10)
            </button>
          )}
          <button
            type="button"
            onClick={() => setFullPreviewOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#E6D7D1] bg-white text-sm font-semibold text-[#1B1418] hover:border-rose-300 hover:text-rose-700 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Eye className="w-4 h-4" />
            Full-Screen Preview
          </button>
        </div>
      </div>

      {/* Membership Gate Info Banner (Free customization, paid link publishing) */}
      {!editId && !hasActiveMembership && (
        <div className="mt-6 rounded-2xl bg-white border border-[#EFE6E2] px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs sm:text-sm text-[#65565E]">
            <strong className="text-[#1B1418]">
              Customize & preview for free.
            </strong>{' '}
            Pay what you want (minimum ₹10) and unlock 7 days of membership to
            generate and share unlimited public invitation links.
          </div>
          <button
            type="button"
            onClick={() => {
              setMembershipGateNote(undefined);
              setMembershipModalOpen(true);
            }}
            className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto"
          >
            Buy Me a Burger 🍔
          </button>
        </div>
      )}

      {!editId && hasActiveMembership && membership?.expiresAt && (
        <div className="mt-6 rounded-2xl bg-emerald-50/70 border border-emerald-200 px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-950">
          <span>
            <strong>7-Day Membership Active</strong> · Unlimited public links unlocked
            until{' '}
            <span className="font-mono">
              {membership.expiresAt.toLocaleString('en-IN', {
                day: '2-digit',
                month: 'short',
                hour: '2-digit',
                minute: '2-digit',
              })}
            </span>
          </span>
          <Link
            to="/dashboard"
            className="font-semibold text-emerald-800 hover:underline whitespace-nowrap"
          >
            Manage Membership
          </Link>
        </div>
      )}

      {/* Published Share Link Banner */}
      {publishedId && (
        <div className="mt-8 rounded-2xl bg-white border border-rose-200 p-6 sm:p-7">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div>
              <p className="text-xs font-semibold text-rose-700 mb-1">
                {editId ? 'Changes saved' : 'Your private link is live'}
              </p>
              <h2 className="font-display text-2xl font-bold text-[#1B1418]">
                Send it and wait for the YES!
              </h2>
              <p className="mt-1 text-sm text-[#65565E]">
                Your secret message stays locked in Firestore until they click YES.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleCopyShareUrl}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 text-white text-sm font-semibold hover:bg-rose-700 transition-colors cursor-pointer whitespace-nowrap"
              >
                {copied ? (
                  <>
                    <Check className="w-4 h-4" />
                    Copied Link
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    Copy Link
                  </>
                )}
              </button>
              <Link
                to={`/q/${publishedId}`}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#E6D7D1] bg-[#FDFBF9] text-sm font-semibold text-[#1B1418] hover:border-rose-300 transition-colors whitespace-nowrap"
              >
                Open Link
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#E6D7D1] bg-[#FDFBF9] text-sm font-semibold text-[#1B1418] hover:border-rose-300 transition-colors whitespace-nowrap"
              >
                View Analytics
              </Link>
            </div>
          </div>

          <div className="mt-5 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <input
              type="text"
              readOnly
              value={shareUrl}
              onFocus={(e) => e.currentTarget.select()}
              aria-label="Generated shareable link"
              className="flex-1 rounded-xl border border-[#EFE6E2] bg-[#FAF5F2] px-4 py-2.5 font-mono text-xs sm:text-sm text-[#1B1418]"
            />
            <div className="flex items-center gap-2">
              <a
                href={whatsappShareHref}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2.5 rounded-xl border border-[#E6D7D1] text-xs font-semibold text-[#1B1418] hover:border-rose-300 transition-colors whitespace-nowrap"
              >
                Share on WhatsApp
              </a>
              <a
                href={telegramShareHref}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2.5 rounded-xl border border-[#E6D7D1] text-xs font-semibold text-[#1B1418] hover:border-rose-300 transition-colors whitespace-nowrap"
              >
                Share on Telegram
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Main 2-Column Creator Studio */}
      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Form Column */}
        <form
          onSubmit={handlePublish}
          className="lg:col-span-6 space-y-8 bg-white border border-[#EFE6E2] rounded-2xl p-6 sm:p-8"
        >
          {/* 1. Ready-Made Templates */}
          {!editId && (
            <div>
              <label className="block text-sm font-semibold text-[#1B1418] mb-3">
                Choose a template
              </label>

              {/* Featured Special Interactive Template: Retro Pixel Kawaii */}
              {(() => {
                const retroTpl = INVITATION_TEMPLATES.find(
                  (t) => t.id === 'retro-pixel-kawaii',
                );
                if (!retroTpl) return null;
                const selected = draft.templateId === retroTpl.id;
                return (
                  <button
                    type="button"
                    onClick={() => applyTemplate(retroTpl.id)}
                    className={`mb-3 w-full rounded-2xl border-2 p-3.5 text-left transition-all cursor-pointer flex items-center gap-3.5 ${
                      selected
                        ? 'border-[#E11D48] bg-gradient-to-r from-[#FFF0F7] via-[#FFE4F2] to-[#FFF5FA] shadow-[0_4px_0_#BE185D]'
                        : 'border-[#F9A8D4] bg-[#FFF8FB] hover:border-[#E11D48]'
                    }`}
                  >
                    <div className="h-14 w-14 shrink-0 overflow-hidden border-2 border-[#9D174D] bg-[#FFE4F2]">
                      <img
                        src={retroTpl.previewImage}
                        alt={retroTpl.title}
                        referrerPolicy="no-referrer"
                        className="pixelated h-full w-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display text-base font-bold text-[#881337]">
                          {retroTpl.title}
                        </span>
                        <span className="font-pixel bg-[#E11D48] px-1.5 py-0.5 text-[8px] text-white uppercase">
                          5-STEP DATE PLANNER
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-[#9D174D]">
                        {retroTpl.subtitle}
                      </p>
                    </div>
                  </button>
                );
              })()}

              {/* Classic Templates */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {INVITATION_TEMPLATES.filter(
                  (t) => t.id !== 'retro-pixel-kawaii',
                ).map((tpl) => {
                  const selected = draft.templateId === tpl.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => applyTemplate(tpl.id)}
                      className={`px-3 py-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                        selected
                          ? 'border-rose-500 bg-rose-50/70 text-rose-950'
                          : 'border-[#EFE6E2] bg-[#FDFBF9] text-[#65565E] hover:border-rose-200 hover:text-[#1B1418]'
                      }`}
                    >
                      <span className="text-base mr-1.5">{tpl.emoji}</span>
                      <span className="text-xs font-semibold">{tpl.title}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 2. Question & Buttons */}
          <div className="space-y-4 pt-6 border-t border-[#F4ECE8]">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="question-input"
                  className="text-sm font-semibold text-[#1B1418]"
                >
                  Your Question
                </label>
                <span className="text-xs font-mono tabular-nums text-[#8D7B84]">
                  {draft.question.length}/{BLUEPRINT_LIMITS.QUESTION_MAX}
                </span>
              </div>
              <textarea
                id="question-input"
                rows={2}
                required
                maxLength={BLUEPRINT_LIMITS.QUESTION_MAX}
                value={draft.question}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, question: e.target.value }))
                }
                placeholder="Would you like to go on a date with me?"
                className="w-full rounded-xl border border-[#E6D7D1] bg-[#FDFBF9] px-4 py-3 text-sm text-[#1B1418] focus:outline-none focus:border-rose-500 focus:bg-white transition-colors"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="yes-text"
                  className="block text-sm font-semibold text-[#1B1418] mb-1.5"
                >
                  YES Button Text
                </label>
                <input
                  id="yes-text"
                  type="text"
                  required
                  maxLength={BLUEPRINT_LIMITS.YES_TEXT_MAX}
                  value={draft.yesText}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, yesText: e.target.value }))
                  }
                  placeholder="YES ❤️"
                  className="w-full rounded-xl border border-[#E6D7D1] bg-[#FDFBF9] px-4 py-2.5 text-sm text-[#1B1418] focus:outline-none focus:border-rose-500 focus:bg-white"
                />
              </div>

              <div>
                <label
                  htmlFor="no-text"
                  className="block text-sm font-semibold text-[#1B1418] mb-1.5"
                >
                  {isRetroTemplate
                    ? 'NO Button Text'
                    : 'Escaping NO Button Text'}
                </label>
                <input
                  id="no-text"
                  type="text"
                  required
                  maxLength={BLUEPRINT_LIMITS.NO_TEXT_MAX}
                  value={draft.noText}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, noText: e.target.value }))
                  }
                  placeholder={isRetroTemplate ? 'NO :(' : 'NO 💀'}
                  className="w-full rounded-xl border border-[#E6D7D1] bg-[#FDFBF9] px-4 py-2.5 text-sm text-[#1B1418] focus:outline-none focus:border-rose-500 focus:bg-white"
                />
              </div>
            </div>

            <div className={isRetroTemplate ? '' : 'grid grid-cols-1 sm:grid-cols-2 gap-4'}>
              <div>
                <label
                  htmlFor="sender-name"
                  className="block text-sm font-semibold text-[#1B1418] mb-1.5"
                >
                  Your Name (optional)
                </label>
                <input
                  id="sender-name"
                  type="text"
                  maxLength={BLUEPRINT_LIMITS.SENDER_NAME_MAX}
                  value={draft.senderName}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, senderName: e.target.value }))
                  }
                  placeholder="e.g. Alex"
                  className="w-full rounded-xl border border-[#E6D7D1] bg-[#FDFBF9] px-4 py-2.5 text-sm text-[#1B1418] focus:outline-none focus:border-rose-500 focus:bg-white"
                />
              </div>

              {!isRetroTemplate && (
                <div>
                  <label
                    htmlFor="emoji-input"
                    className="block text-sm font-semibold text-[#1B1418] mb-1.5"
                  >
                    Hero Emoji
                  </label>
                  <input
                    id="emoji-input"
                    type="text"
                    maxLength={BLUEPRINT_LIMITS.EMOJI_MAX}
                    value={draft.emoji}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, emoji: e.target.value }))
                    }
                    placeholder="❤️"
                    className="w-full rounded-xl border border-[#E6D7D1] bg-[#FDFBF9] px-4 py-2.5 text-sm text-[#1B1418] focus:outline-none focus:border-rose-500 focus:bg-white"
                  />
                </div>
              )}
            </div>

            {/* Quick Emoji Picker (Classic templates only) */}
            {!isRetroTemplate && (
              <div className="flex flex-wrap gap-1.5">
                {QUICK_EMOJIS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => setDraft((prev) => ({ ...prev, emoji: em }))}
                    className={`w-9 h-9 rounded-lg border text-base flex items-center justify-center cursor-pointer transition-colors ${
                      draft.emoji === em
                        ? 'border-rose-500 bg-rose-50'
                        : 'border-[#EFE6E2] bg-[#FDFBF9] hover:border-rose-200'
                    }`}
                  >
                    {em}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* 3. Secret Surprise Reveal (Unlocked only after YES) */}
          <div className="space-y-4 pt-6 border-t border-[#F4ECE8]">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#1B1418]">
              <Lock className="w-4 h-4 text-rose-600" />
              <span>Secret Reveal (Only Shown After YES)</span>
            </div>

            <div>
              <label
                htmlFor="celebration-headline"
                className="block text-sm font-semibold text-[#1B1418] mb-1.5"
              >
                Celebration Headline
              </label>
              <input
                id="celebration-headline"
                type="text"
                required
                maxLength={BLUEPRINT_LIMITS.HEADLINE_MAX}
                value={draft.celebrationHeadline}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    celebrationHeadline: e.target.value,
                  }))
                }
                placeholder="OMG! I knew you would say YES! ❤️"
                className="w-full rounded-xl border border-[#E6D7D1] bg-[#FDFBF9] px-4 py-2.5 text-sm text-[#1B1418] focus:outline-none focus:border-rose-500 focus:bg-white"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="secret-message"
                  className="text-sm font-semibold text-[#1B1418]"
                >
                  {isRetroTemplate
                    ? 'Secret Love Note (opens in love_note.txt)'
                    : 'Secret Message'}
                </label>
                <span className="text-xs font-mono tabular-nums text-[#8D7B84]">
                  {draft.secretMessage.length}/
                  {BLUEPRINT_LIMITS.SECRET_MESSAGE_MAX}
                </span>
              </div>
              <textarea
                id="secret-message"
                rows={5}
                required
                maxLength={BLUEPRINT_LIMITS.SECRET_MESSAGE_MAX}
                value={draft.secretMessage}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    secretMessage: e.target.value,
                  }))
                }
                placeholder={
                  isRetroTemplate
                    ? 'Write a sweet love note that unlocks as "1 NEW MESSAGE" (love_note.txt) on the final date confirmation screen...'
                    : 'Write your hidden date plan, sweet confession, or surprise reveal...'
                }
                className="w-full rounded-xl border border-[#E6D7D1] bg-[#FDFBF9] px-4 py-3 text-sm text-[#1B1418] leading-relaxed focus:outline-none focus:border-rose-500 focus:bg-white"
              />
            </div>
          </div>

          {/* 4. Retro Pixel Kawaii Customizer OR Classic Theme & Gallery */}
          {isRetroTemplate ? (
            <div className="space-y-6 pt-6 border-t border-[#F4ECE8]">
              {/* Prank Mode Selector */}
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#1B1418]">
                  <Sparkles className="w-4 h-4 text-rose-600" />
                  <span>NO Button Prank Interaction Mode</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {(
                    [
                      {
                        id: 'escaping-no' as RetroPrankMode,
                        title: 'Mode A — Escaping NO',
                        desc: 'Classic dodge! NO runs away on hover or tap while YES stays normal.',
                      },
                      {
                        id: 'growing-yes' as RetroPrankMode,
                        title: 'Mode B — Growing YES',
                        desc: 'Viral Reel style! Every NO tap shows a cute message and makes YES grow bigger.',
                      },
                    ] as const
                  ).map((modeOpt) => {
                    const active = currentRetroConfig.prankMode === modeOpt.id;
                    return (
                      <button
                        key={modeOpt.id}
                        type="button"
                        onClick={() =>
                          updateRetroConfig((cfg) => ({
                            ...cfg,
                            prankMode: modeOpt.id,
                          }))
                        }
                        className={`rounded-xl border-2 p-3.5 text-left transition-all cursor-pointer ${
                          active
                            ? 'border-rose-500 bg-rose-50/70'
                            : 'border-[#EFE6E2] bg-[#FDFBF9] hover:border-rose-200'
                        }`}
                      >
                        <div className="text-xs font-bold text-[#1B1418]">
                          {modeOpt.title}
                        </div>
                        <p className="mt-1 text-xs text-[#65565E] leading-relaxed">
                          {modeOpt.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Cute Pixel Character Picker */}
              <div className="space-y-3 pt-4 border-t border-[#F4ECE8]">
                <label className="block text-sm font-semibold text-[#1B1418]">
                  Cute Pixel Character Sticker
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {RETRO_PIXEL_CHARACTERS.map((char) => {
                    const active = currentRetroConfig.characterId === char.id;
                    return (
                      <button
                        key={char.id}
                        type="button"
                        onClick={() =>
                          updateRetroConfig((cfg) => ({
                            ...cfg,
                            characterId: char.id as RetroCharacterId,
                          }))
                        }
                        className={`rounded-xl border-2 p-2 text-center transition-all cursor-pointer ${
                          active
                            ? 'border-rose-500 bg-rose-50/70'
                            : 'border-[#EFE6E2] bg-[#FDFBF9] hover:border-rose-200'
                        }`}
                      >
                        <div className="mx-auto h-16 w-16 overflow-hidden rounded-lg border border-rose-200 bg-[#FFE8F3]">
                          <img
                            src={char.imageUrl}
                            alt={char.caption}
                            referrerPolicy="no-referrer"
                            className="pixelated h-full w-full object-cover"
                          />
                        </div>
                        <div className="mt-1.5 text-xs font-semibold text-[#1B1418] truncate">
                          {char.label}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Date Activity Options */}
              <div className="space-y-3 pt-4 border-t border-[#F4ECE8]">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-semibold text-[#1B1418]">
                    Date Activities Receiver Can Pick From
                  </label>
                  <span className="text-xs font-mono tabular-nums text-[#8D7B84]">
                    {currentRetroConfig.activities.length}/{RETRO_LIMITS.MAX_ACTIVITIES}
                  </span>
                </div>

                {/* Preset Activity Toggles */}
                <div className="flex flex-wrap gap-2">
                  {DEFAULT_RETRO_ACTIVITIES.map((act) => {
                    const active = currentRetroConfig.activities.includes(act);
                    return (
                      <button
                        key={act}
                        type="button"
                        onClick={() => handleTogglePresetActivity(act)}
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                          active
                            ? 'border-rose-500 bg-rose-50 text-rose-900'
                            : 'border-[#EFE6E2] bg-[#FDFBF9] text-[#65565E] hover:border-rose-200'
                        }`}
                      >
                        {active && <Check className="w-3.5 h-3.5 text-rose-600" />}
                        <span>{act}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Add Custom Activity */}
                <div className="flex gap-2">
                  <input
                    type="text"
                    maxLength={RETRO_LIMITS.ACTIVITY_MAX_LEN}
                    value={customActivityInput}
                    onChange={(e) => setCustomActivityInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddCustomActivity();
                      }
                    }}
                    placeholder="Add custom activity (e.g. Ice Cream Walk 🍦)"
                    className="flex-1 rounded-xl border border-[#E6D7D1] bg-[#FDFBF9] px-3.5 py-2 text-sm text-[#1B1418] focus:outline-none focus:border-rose-500 focus:bg-white"
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomActivity}
                    disabled={
                      !customActivityInput.trim() ||
                      currentRetroConfig.activities.length >=
                        RETRO_LIMITS.MAX_ACTIVITIES
                    }
                    className="inline-flex items-center gap-1 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer disabled:opacity-50"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add
                  </button>
                </div>

                {/* Selected Activities List */}
                <div className="rounded-xl border border-[#EFE6E2] bg-[#FDFBF9] p-3">
                  <p className="text-[11px] font-semibold text-[#7D6C75] mb-2">
                    Active options shown on Step 4 ({currentRetroConfig.activities.length})
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {currentRetroConfig.activities.map((act) => (
                      <span
                        key={act}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-xs font-medium text-[#1B1418]"
                      >
                        <span>{act}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveActivity(act)}
                          disabled={
                            currentRetroConfig.activities.length <=
                            RETRO_LIMITS.MIN_ACTIVITIES
                          }
                          aria-label={`Remove ${act}`}
                          className="text-[#8D7B84] hover:text-rose-700 cursor-pointer disabled:opacity-30"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <>

          {/* 4. Theme & Custom Colors */}
          <div className="space-y-4 pt-6 border-t border-[#F4ECE8]">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#1B1418]">
              <Palette className="w-4 h-4 text-rose-600" />
              <span>Theme & Background Colors</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {allThemes.map((theme) => {
                const selected = draft.themeId === theme.id;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => applyTheme(theme.id)}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                      selected
                        ? 'border-rose-500 bg-rose-50/50'
                        : 'border-[#EFE6E2] hover:border-rose-200'
                    }`}
                  >
                    <div
                      style={{
                        backgroundImage: `linear-gradient(135deg, ${theme.bgColorFrom}, ${theme.bgColorTo})`,
                      }}
                      className="h-7 w-full rounded-lg border border-black/5 mb-2 flex items-center justify-end pr-2"
                    >
                      <span
                        style={{ backgroundColor: theme.accentColor }}
                        className="w-3.5 h-3.5 rounded-full border border-white/80"
                      />
                    </div>
                    <div className="text-xs font-semibold text-[#1B1418]">
                      {theme.name}
                    </div>
                    <div className="text-[11px] text-[#7D6C75]">
                      {theme.vibe}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-3 gap-3 pt-1">
              <label className="block">
                <span className="block text-xs font-medium text-[#65565E] mb-1">
                  Gradient Start
                </span>
                <div className="flex items-center gap-2 rounded-xl border border-[#E6D7D1] bg-[#FDFBF9] px-2.5 py-1.5">
                  <input
                    type="color"
                    value={draft.bgColorFrom}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        bgColorFrom: e.target.value,
                      }))
                    }
                    className="w-7 h-7 rounded border-0 bg-transparent cursor-pointer"
                  />
                  <span className="text-xs font-mono text-[#65565E]">
                    {draft.bgColorFrom}
                  </span>
                </div>
              </label>

              <label className="block">
                <span className="block text-xs font-medium text-[#65565E] mb-1">
                  Gradient End
                </span>
                <div className="flex items-center gap-2 rounded-xl border border-[#E6D7D1] bg-[#FDFBF9] px-2.5 py-1.5">
                  <input
                    type="color"
                    value={draft.bgColorTo}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        bgColorTo: e.target.value,
                      }))
                    }
                    className="w-7 h-7 rounded border-0 bg-transparent cursor-pointer"
                  />
                  <span className="text-xs font-mono text-[#65565E]">
                    {draft.bgColorTo}
                  </span>
                </div>
              </label>

              <label className="block">
                <span className="block text-xs font-medium text-[#65565E] mb-1">
                  YES Accent
                </span>
                <div className="flex items-center gap-2 rounded-xl border border-[#E6D7D1] bg-[#FDFBF9] px-2.5 py-1.5">
                  <input
                    type="color"
                    value={draft.accentColor}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        accentColor: e.target.value,
                      }))
                    }
                    className="w-7 h-7 rounded border-0 bg-transparent cursor-pointer"
                  />
                  <span className="text-xs font-mono text-[#65565E]">
                    {draft.accentColor}
                  </span>
                </div>
              </label>
            </div>
            {draft.themeId === 'monochrome' && (
              <p className="text-xs text-[#65565E] bg-[#F5F5F5] border border-[#E5E5E5] rounded-xl px-3.5 py-2.5">
                Monochrome mode uses pure black, white, and grayscale with all
                background, transition, and button animations disabled.
              </p>
            )}
          </div>

          {/* 5. Optional Photo & GIF Gallery */}
          <div className="space-y-3.5 pt-6 border-t border-[#F4ECE8]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#1B1418]">
                <ImageIcon className="w-4 h-4 text-rose-600" />
                <span>Optional Photo & GIF Gallery</span>
              </div>
              {draft.mediaUrl && (
                <button
                  type="button"
                  onClick={() => setDraft((prev) => ({ ...prev, mediaUrl: '' }))}
                  className="text-xs font-semibold text-[#7D6C75] hover:text-rose-700 cursor-pointer whitespace-nowrap"
                >
                  Remove photo
                </button>
              )}
            </div>

            {/* Category filter tabs */}
            <div
              role="tablist"
              aria-label="Gallery categories"
              className="flex flex-wrap items-center gap-1 p-1 bg-[#F5EEEB] rounded-xl"
            >
              {MEDIA_GALLERY_CATEGORIES.map((cat) => {
                const active = galleryCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setGalleryCategory(cat.id)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-white text-[#1B1418] shadow-xs'
                        : 'text-[#65565E] hover:text-[#1B1418]'
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>

            {/* Visual HD & Animated Gallery Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-[340px] overflow-y-auto pr-1">
              {allGalleryItems.filter(
                (item) =>
                  galleryCategory === 'all' || item.category === galleryCategory,
              ).map((item) => {
                const selected = draft.mediaUrl === item.url;
                return (
                  <div
                    key={item.id}
                    className={`group rounded-xl border overflow-hidden transition-all ${
                      selected
                        ? 'border-rose-500 ring-1 ring-rose-500 bg-rose-50/40'
                        : 'border-[#EFE6E2] bg-[#FDFBF9] hover:border-rose-300'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({ ...prev, mediaUrl: item.url }))
                      }
                      className="block w-full text-left cursor-pointer"
                    >
                      <div className="relative aspect-[4/3] w-full overflow-hidden bg-neutral-100">
                        <img
                          src={item.url}
                          alt={item.label}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          className={`w-full h-full object-cover ${
                            draft.themeId === 'monochrome' ? 'grayscale' : ''
                          }`}
                        />
                        {selected && (
                          <div className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-rose-600 text-white flex items-center justify-center shadow-xs">
                            <Check className="w-3.5 h-3.5" />
                          </div>
                        )}
                      </div>
                      <div className="px-2.5 pt-2 pb-1">
                        <div className="text-xs font-semibold text-[#1B1418] truncate">
                          {item.label}
                        </div>
                        <div className="text-[11px] text-[#7D6C75] truncate">
                          {item.isAnimated ? 'Animated · ' : ''}
                          {item.caption}
                        </div>
                      </div>
                    </button>
                    <div className="px-2.5 pb-2 flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() =>
                          setInspectMedia({
                            label: item.label,
                            caption: item.caption,
                            url: item.url,
                          })
                        }
                        className="text-[11px] font-semibold text-[#65565E] hover:text-rose-700 cursor-pointer"
                      >
                        Preview
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setDraft((prev) => ({ ...prev, mediaUrl: item.url }))
                        }
                        className="text-[11px] font-semibold text-rose-700 hover:text-rose-800 cursor-pointer"
                      >
                        {selected ? 'Selected' : 'Apply'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <input
              type="url"
              maxLength={BLUEPRINT_LIMITS.MEDIA_URL_MAX}
              value={
                draft.mediaUrl.startsWith('/src/assets/') ||
                draft.mediaUrl.startsWith('/gallery/') ||
                draft.mediaUrl.startsWith('/assets/')
                  ? ''
                  : draft.mediaUrl
              }
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, mediaUrl: e.target.value }))
              }
              placeholder="Or paste an https:// image or GIF URL..."
              className="w-full rounded-xl border border-[#E6D7D1] bg-[#FDFBF9] px-4 py-2.5 text-sm text-[#1B1418] focus:outline-none focus:border-rose-500 focus:bg-white"
            />
          </div>
          </>
          )}

          {/* Errors */}
          {(formError || authError) && (
            <div
              role="alert"
              className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-900"
            >
              {formError || authError}
            </div>
          )}

          {/* Blocked Account Notice */}
          {userProfile?.isBlocked && (
            <div
              role="alert"
              className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-950"
            >
              Your creator account has been restricted by an administrator. You cannot
              publish or update invitations right now.
            </div>
          )}

          {/* Submit */}
          <div className="pt-2">
            <button
              type="submit"
              disabled={submitting || signingIn || Boolean(userProfile?.isBlocked)}
              className="w-full inline-flex items-center justify-center gap-2.5 rounded-2xl bg-rose-600 px-6 py-4 text-base font-semibold text-white hover:bg-rose-700 transition-colors shadow-[0_14px_28px_-10px_rgba(225,29,72,0.45)] cursor-pointer disabled:opacity-65"
            >
              <Send className="w-4 h-4" />
              {submitting
                ? 'Saving your invitation...'
                : signingIn
                  ? 'Signing in with Google...'
                  : editId
                    ? 'Save Changes'
                    : user
                      ? 'Generate Shareable Link'
                      : 'Sign In with Google & Generate Link'}
            </button>

            {!user && (
              <p className="mt-2.5 text-xs text-center text-[#7D6C75]">
                Creators sign in with Google to protect private analytics and manage
                links. Receivers never need an account.
              </p>
            )}
          </div>
        </form>

        {/* Right Sticky Live Preview Column */}
        <div className="lg:col-span-6 lg:sticky lg:top-24 space-y-3">
          <div className="flex items-center justify-between px-1">
            <span className="text-sm font-semibold text-[#1B1418]">
              Live interactive preview
            </span>
            <span className="text-xs text-[#7D6C75]">
              {isRetroTemplate
                ? 'Test all 5 date-planner screens & love_note.txt'
                : 'Test the escaping NO & secret reveal'}
            </span>
          </div>

          {isRetroTemplate ? (
            <RetroDatePlannerStage
              mode="embedded"
              isPreview={true}
              question={draft.question}
              yesText={draft.yesText}
              noText={draft.noText}
              senderName={draft.senderName}
              celebrationHeadline={draft.celebrationHeadline}
              secretMessage={draft.secretMessage}
              retroConfig={currentRetroConfig}
            />
          ) : (
            <InteractiveInvitationStage
              mode="embedded"
              question={draft.question}
              yesText={draft.yesText}
              noText={draft.noText}
              senderName={draft.senderName}
              celebrationHeadline={draft.celebrationHeadline}
              secretMessage={draft.secretMessage}
              themeId={draft.themeId}
              bgColorFrom={draft.bgColorFrom}
              bgColorTo={draft.bgColorTo}
              accentColor={draft.accentColor}
              emoji={draft.emoji}
              mediaUrl={draft.mediaUrl}
              allowReplay={true}
              secondaryActionLabel="Open Full-Screen"
              onSecondaryAction={() => setFullPreviewOpen(true)}
            />
          )}

          <p className="text-xs text-[#7D6C75] px-1">
            {isRetroTemplate
              ? 'Tip: Click the step buttons at the top of the preview—or play through from YES all the way to the retro love_note.txt popup.'
              : 'Tip: On mobile phones, tapping NO teleports it immediately to a safe spot away from the question and YES button.'}
          </p>
        </div>
      </div>

      {/* Full-Screen Preview Modal */}
      {fullPreviewOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs overflow-y-auto">
          <button
            type="button"
            onClick={() => setFullPreviewOpen(false)}
            className="fixed top-5 left-5 z-50 inline-flex items-center gap-2 rounded-xl bg-[#1B1418]/85 text-white px-4 py-2 text-xs font-semibold hover:bg-[#1B1418] transition-colors cursor-pointer backdrop-blur-md"
          >
            <X className="w-4 h-4" />
            Exit Preview
          </button>

          {isRetroTemplate ? (
            <RetroDatePlannerStage
              mode="fullscreen"
              isPreview={true}
              question={draft.question}
              yesText={draft.yesText}
              noText={draft.noText}
              senderName={draft.senderName}
              celebrationHeadline={draft.celebrationHeadline}
              secretMessage={draft.secretMessage}
              retroConfig={currentRetroConfig}
            />
          ) : (
            <InteractiveInvitationStage
              mode="fullscreen"
              question={draft.question}
              yesText={draft.yesText}
              noText={draft.noText}
              senderName={draft.senderName}
              celebrationHeadline={draft.celebrationHeadline}
              secretMessage={draft.secretMessage}
              themeId={draft.themeId}
              bgColorFrom={draft.bgColorFrom}
              bgColorTo={draft.bgColorTo}
              accentColor={draft.accentColor}
              emoji={draft.emoji}
              mediaUrl={draft.mediaUrl}
              allowReplay={true}
              secondaryActionLabel="Back to Editor"
              onSecondaryAction={() => setFullPreviewOpen(false)}
            />
          )}
        </div>
      )}

      {/* Gallery Image / GIF Enlarged Preview Modal */}
      {inspectMedia && (
        <div
          onClick={() => setInspectMedia(null)}
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-5"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-lg w-full bg-white border border-[#EFE6E2] rounded-2xl overflow-hidden shadow-xl"
          >
            <div className="aspect-[4/3] w-full bg-neutral-950 overflow-hidden">
              <img
                src={inspectMedia.url}
                alt={inspectMedia.label}
                referrerPolicy="no-referrer"
                className={`w-full h-full object-cover ${
                  draft.themeId === 'monochrome' ? 'grayscale' : ''
                }`}
              />
            </div>
            <div className="p-5 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <h3 className="font-display text-lg font-semibold text-[#1B1418] truncate">
                  {inspectMedia.label}
                </h3>
                <p className="text-xs text-[#65565E] truncate">
                  {inspectMedia.caption}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setInspectMedia(null)}
                  className="px-3.5 py-2 rounded-xl border border-[#E6D7D1] text-xs font-semibold text-[#65565E] hover:text-[#1B1418] cursor-pointer whitespace-nowrap"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDraft((prev) => ({
                      ...prev,
                      mediaUrl: inspectMedia.url,
                    }));
                    setInspectMedia(null);
                  }}
                  className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 cursor-pointer whitespace-nowrap"
                >
                  Use in Invitation
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      <BuyMeABurgerModal
        open={membershipModalOpen}
        onClose={() => setMembershipModalOpen(false)}
        contextNote={membershipGateNote}
      />
    </div>
  );
}

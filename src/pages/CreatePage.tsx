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
  Send,
  X,
} from 'lucide-react';
import { InteractiveInvitationStage } from '../components/InteractiveInvitationStage';
import { useAuth } from '../context/AuthContext';
import {
  INVITATION_TEMPLATES,
  MEDIA_GALLERY_CATEGORIES,
  MEDIA_GALLERY_ITEMS,
  MediaGalleryCategory,
  QUICK_EMOJIS,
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
  BLUEPRINT_LIMITS,
  InvitationDraft,
  ThemeId,
  validateInvitationDraft,
} from '../types/invitation';

export function CreatePage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, signInWithGoogle, signingIn, authError, clearAuthError } =
    useAuth();

  const editId = searchParams.get('edit');
  const templateParam = searchParams.get('template');

  const initialTemplate =
    INVITATION_TEMPLATES.find((t) => t.id === templateParam) ??
    INVITATION_TEMPLATES[0];

  const [draft, setDraft] = useState<InvitationDraft>({
    ...initialTemplate.draft,
  });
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
    const preset = THEME_PRESETS.find((t) => t.id === themeId);
    if (!preset) return;
    setDraft((prev) => ({
      ...prev,
      themeId: preset.id,
      bgColorFrom: preset.bgColorFrom,
      bgColorTo: preset.bgColorTo,
      accentColor: preset.accentColor,
    }));
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    clearAuthError();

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

    setSubmitting(true);
    try {
      if (editId) {
        await updateInvitation(activeUser.uid, editId, draft, editingActive);
        setPublishedId(editId);
      } else {
        const newId = await createInvitation(activeUser.uid, draft);
        setPublishedId(newId);
      }
    } catch (err) {
      let msg = 'Could not save your invitation. Please try again.';
      if (err instanceof Error) {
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

        <div className="flex items-center gap-3">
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
                Start from a ready-made template
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {INVITATION_TEMPLATES.map((tpl) => {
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
                  Escaping NO Button Text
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
                  placeholder="NO 💀"
                  className="w-full rounded-xl border border-[#E6D7D1] bg-[#FDFBF9] px-4 py-2.5 text-sm text-[#1B1418] focus:outline-none focus:border-rose-500 focus:bg-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
            </div>

            {/* Quick Emoji Picker */}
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
                  Secret Message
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
                placeholder="Write your hidden date plan, sweet confession, or surprise reveal..."
                className="w-full rounded-xl border border-[#E6D7D1] bg-[#FDFBF9] px-4 py-3 text-sm text-[#1B1418] leading-relaxed focus:outline-none focus:border-rose-500 focus:bg-white"
              />
            </div>
          </div>

          {/* 4. Theme & Custom Colors */}
          <div className="space-y-4 pt-6 border-t border-[#F4ECE8]">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#1B1418]">
              <Palette className="w-4 h-4 text-rose-600" />
              <span>Theme & Background Colors</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {THEME_PRESETS.map((theme) => {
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
              {MEDIA_GALLERY_ITEMS.filter(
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

          {/* Errors */}
          {(formError || authError) && (
            <div
              role="alert"
              className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-900"
            >
              {formError || authError}
            </div>
          )}

          {/* Submit */}
          <div className="pt-2">
            <button
              type="submit"
              disabled={submitting || signingIn}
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
              Test the escaping NO & secret reveal
            </span>
          </div>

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

          <p className="text-xs text-[#7D6C75] px-1">
            Tip: On mobile phones, tapping NO teleports it immediately to a safe spot
            away from the question and YES button.
          </p>
        </div>
      </div>

      {/* Full-Screen Preview Modal */}
      {fullPreviewOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs">
          <button
            type="button"
            onClick={() => setFullPreviewOpen(false)}
            className="fixed top-5 right-5 z-50 inline-flex items-center gap-2 rounded-xl bg-[#1B1418]/85 text-white px-4 py-2 text-xs font-semibold hover:bg-[#1B1418] transition-colors cursor-pointer backdrop-blur-md"
          >
            <X className="w-4 h-4" />
            Exit Preview
          </button>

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
    </div>
  );
}

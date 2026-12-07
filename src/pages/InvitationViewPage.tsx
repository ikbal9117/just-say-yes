import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Flag, Heart, HeartCrack, Lock, X } from 'lucide-react';
import { InteractiveInvitationStage } from '../components/InteractiveInvitationStage';
import { RetroDatePlannerStage } from '../components/retro/RetroDatePlannerStage';
import {
  commitYesAndRevealSecret,
  getOrCreateVisitorSessionId,
  getPublicInvitation,
  recordSessionVisit,
  submitDatePlanResponse,
  syncSessionNoAttempts,
} from '../lib/invitationsService';
import { submitAbuseReport } from '../lib/platformService';
import { InvitationPublicRecord } from '../types/invitation';

export function InvitationViewPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [invitation, setInvitation] = useState<InvitationPublicRecord | null>(
    null,
  );
  const [status, setStatus] = useState<
    'loading' | 'ready' | 'not_found' | 'expired' | 'error'
  >('loading');
  const [errorMessage, setErrorMessage] = useState('');
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('Harassment or spam');
  const [reportDetails, setReportDetails] = useState('');
  const [reportSent, setReportSent] = useState(false);
  const [reportSubmitting, setReportSubmitting] = useState(false);

  const sessionIdRef = useRef<string>('');
  const sessionCreatedRef = useRef<boolean>(false);
  const debounceTimerRef = useRef<number | null>(null);
  const hasSaidYesRef = useRef<boolean>(false);

  useEffect(() => {
    if (!id) {
      setStatus('not_found');
      return;
    }

    let cancelled = false;
    setStatus('loading');

    (async () => {
      try {
        const record = await getPublicInvitation(id);
        if (cancelled) return;

        if (!record) {
          setStatus('not_found');
          return;
        }
        if (!record.isActive) {
          setInvitation(record);
          setStatus('expired');
          return;
        }

        setInvitation(record);
        setStatus('ready');

        // Record single anonymous visit for creator analytics
        const { sessionId, alreadyVisited } = getOrCreateVisitorSessionId(
          record.id,
        );
        sessionIdRef.current = sessionId;

        if (!alreadyVisited) {
          const created = await recordSessionVisit(record.id, sessionId);
          sessionCreatedRef.current = created;
        } else {
          sessionCreatedRef.current = true;
        }
      } catch (err) {
        if (cancelled) return;
        setErrorMessage(
          err instanceof Error
            ? err.message
            : 'Unable to load this invitation right now.',
        );
        setStatus('error');
      }
    })();

    return () => {
      cancelled = true;
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }
    };
  }, [id]);

  // Debounced sync of NO escape attempts to respect Firestore quota efficiency
  const handleNoEscape = useCallback(
    (attemptCount: number) => {
      if (!invitation || !sessionIdRef.current || hasSaidYesRef.current) return;
      if (!sessionCreatedRef.current) return;

      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }

      debounceTimerRef.current = window.setTimeout(() => {
        if (hasSaidYesRef.current) return;
        void syncSessionNoAttempts(
          invitation.id,
          sessionIdRef.current,
          attemptCount,
        );
      }, 1600);
    },
    [invitation],
  );

  // Atomically commit YES and unlock the secret message vault
  const handleYesClick = useCallback(
    async (attemptCount: number): Promise<string> => {
      if (!invitation) return 'Thank you for saying YES! ❤️';
      hasSaidYesRef.current = true;

      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }

      const sid =
        sessionIdRef.current ||
        getOrCreateVisitorSessionId(invitation.id).sessionId;
      sessionIdRef.current = sid;

      const secret = await commitYesAndRevealSecret(
        invitation.id,
        sid,
        attemptCount,
        sessionCreatedRef.current,
      );
      sessionCreatedRef.current = true;
      return secret;
    },
    [invitation],
  );

  // Persist confirmed Retro Pixel Kawaii date plan to Firestore
  const handleConfirmDatePlan = useCallback(
    async (selection: { selectedDate: string; selectedActivity: string }) => {
      if (!invitation) return;
      const sid =
        sessionIdRef.current ||
        getOrCreateVisitorSessionId(invitation.id).sessionId;
      sessionIdRef.current = sid;

      await submitDatePlanResponse({
        invitationId: invitation.id,
        creatorUid: invitation.creatorUid,
        sessionId: sid,
        selectedDate: selection.selectedDate,
        selectedActivity: selection.selectedActivity,
      });
    },
    [invitation],
  );

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!invitation || reportSubmitting) return;
    setReportSubmitting(true);
    try {
      await submitAbuseReport({
        targetType: 'invitation',
        targetId: invitation.id,
        reason: reportReason,
        details: reportDetails,
      });
      setReportSent(true);
    } finally {
      setReportSubmitting(false);
    }
  };

  if (status === 'loading') {
    return (
      <div className="min-h-dvh bg-[#FFF5F7] flex flex-col items-center justify-center p-6 text-center">
        <Heart className="w-10 h-10 text-rose-500 animate-pulse mb-4 fill-rose-500/20" />
        <p className="font-display text-xl font-semibold text-[#2B1019]">
          Opening your invitation...
        </p>
      </div>
    );
  }

  if (status === 'not_found') {
    return (
      <div className="min-h-dvh bg-[#FDFBF9] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-[#EFE6E2] rounded-3xl p-8 text-center">
          <div className="w-12 h-12 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto mb-4">
            <HeartCrack className="w-6 h-6" />
          </div>
          <h1 className="font-display text-2xl font-bold text-[#1B1418] mb-2">
            Invitation not found
          </h1>
          <p className="text-sm text-[#65565E] leading-relaxed mb-6">
            This link might have a typo or the sender may have deleted it. Want to
            make your own playful question?
          </p>
          <Link
            to="/create"
            className="inline-flex items-center justify-center px-5 py-3 rounded-xl bg-rose-600 text-white text-sm font-semibold hover:bg-rose-700 transition-colors"
          >
            Create Your Own
          </Link>
        </div>
      </div>
    );
  }

  if (status === 'expired') {
    return (
      <div className="min-h-dvh bg-[#FDFBF9] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-[#EFE6E2] rounded-3xl p-8 text-center">
          <div className="w-12 h-12 rounded-full bg-amber-50 text-amber-700 flex items-center justify-center mx-auto mb-4">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="font-display text-2xl font-bold text-[#1B1418] mb-2">
            This invitation is closed
          </h1>
          <p className="text-sm text-[#65565E] leading-relaxed mb-6">
            The sender has paused or expired this invitation link.
          </p>
          <Link
            to="/create"
            className="inline-flex items-center justify-center px-5 py-3 rounded-xl bg-rose-600 text-white text-sm font-semibold hover:bg-rose-700 transition-colors"
          >
            Create a New Invitation
          </Link>
        </div>
      </div>
    );
  }

  if (status === 'error' || !invitation) {
    return (
      <div className="min-h-dvh bg-[#FDFBF9] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-[#EFE6E2] rounded-3xl p-8 text-center">
          <h1 className="font-display text-2xl font-bold text-[#1B1418] mb-2">
            Unable to open invitation
          </h1>
          <p className="text-sm text-[#65565E] leading-relaxed mb-6">
            {errorMessage || 'Please check your connection and try again.'}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex items-center justify-center px-5 py-3 rounded-xl bg-rose-600 text-white text-sm font-semibold hover:bg-rose-700 transition-colors cursor-pointer"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <main className="relative min-h-dvh w-full">
      {invitation.templateId === 'retro-pixel-kawaii' ? (
        <RetroDatePlannerStage
          mode="fullscreen"
          invitationId={invitation.id}
          question={invitation.question}
          yesText={invitation.yesText}
          noText={invitation.noText}
          senderName={invitation.senderName}
          celebrationHeadline={invitation.celebrationHeadline}
          retroConfig={invitation.retroConfig}
          onNoEscape={handleNoEscape}
          onYesClick={handleYesClick}
          onConfirmDatePlan={handleConfirmDatePlan}
        />
      ) : (
        <InteractiveInvitationStage
          mode="fullscreen"
          question={invitation.question}
          yesText={invitation.yesText}
          noText={invitation.noText}
          senderName={invitation.senderName}
          celebrationHeadline={invitation.celebrationHeadline}
          themeId={invitation.themeId}
          bgColorFrom={invitation.bgColorFrom}
          bgColorTo={invitation.bgColorTo}
          accentColor={invitation.accentColor}
          emoji={invitation.emoji}
          mediaUrl={invitation.mediaUrl}
          onNoEscape={handleNoEscape}
          onYesClick={handleYesClick}
          secondaryActionLabel="Create Your Own Question"
          onSecondaryAction={() => navigate('/create')}
        />
      )}

      {/* Unobtrusive abuse report button */}
      <button
        type="button"
        onClick={() => {
          setReportSent(false);
          setReportOpen(true);
        }}
        aria-label="Report inappropriate invitation"
        className="fixed bottom-3 right-3 z-40 inline-flex items-center gap-1 rounded-lg bg-black/25 px-2.5 py-1.5 text-[11px] font-medium text-white/85 hover:bg-black/45 cursor-pointer backdrop-blur-xs"
      >
        <Flag className="w-3 h-3" />
        <span>Report</span>
      </button>

      {reportOpen && (
        <div
          onClick={() => setReportOpen(false)}
          className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white border border-[#EFE6E2] rounded-2xl p-6"
          >
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-xl font-bold text-[#1B1418]">
                Report Invitation
              </h2>
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                className="p-1.5 rounded-lg text-[#65565E] hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {reportSent ? (
              <div className="py-4 text-sm text-[#1B1418]">
                Thank you. This report has been sent to our moderation queue for
                review.
              </div>
            ) : (
              <form onSubmit={handleSubmitReport} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-[#1B1418] mb-1">
                    Reason
                  </label>
                  <select
                    value={reportReason}
                    onChange={(e) => setReportReason(e.target.value)}
                    className="w-full rounded-xl border border-[#E6D7D1] bg-[#FDFBF9] px-3 py-2 text-sm text-[#1B1418]"
                  >
                    <option>Harassment or spam</option>
                    <option>Inappropriate content</option>
                    <option>Phishing or suspicious link</option>
                    <option>Other abuse</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#1B1418] mb-1">
                    Details (optional)
                  </label>
                  <textarea
                    rows={3}
                    maxLength={500}
                    value={reportDetails}
                    onChange={(e) => setReportDetails(e.target.value)}
                    placeholder="Tell us what looks wrong..."
                    className="w-full rounded-xl border border-[#E6D7D1] bg-[#FDFBF9] px-3 py-2 text-sm text-[#1B1418]"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setReportOpen(false)}
                    className="px-4 py-2 rounded-xl border border-[#E6D7D1] text-xs font-semibold text-[#65565E] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={reportSubmitting}
                    className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 cursor-pointer disabled:opacity-60"
                  >
                    {reportSubmitting ? 'Submitting...' : 'Submit Report'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </main>
  );
}

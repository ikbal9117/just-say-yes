import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { RetroDatePlannerConfig, sanitizeRetroConfig } from '../../types/invitation';
import { RetroPixelBackdrop } from './RetroPixelBackdrop';
import { RetroScreenInvitation } from './RetroScreenInvitation';
import { RetroScreenCelebration } from './RetroScreenCelebration';
import { RetroScreenPickDate } from './RetroScreenPickDate';
import { RetroScreenPickActivity } from './RetroScreenPickActivity';
import { RetroScreenConfirmed } from './RetroScreenConfirmed';
import { RetroNotepadModal } from './RetroNotepadModal';

export type RetroStep =
  | 'INVITATION'
  | 'CELEBRATION'
  | 'PICK_DATE'
  | 'PICK_ACTIVITY'
  | 'CONFIRMED';

interface PersistedRetroProgress {
  step: RetroStep;
  selectedDate: string;
  selectedActivity: string;
  noteOpened: boolean;
  confirmedSaved: boolean;
  revealedMessage?: string;
}

export interface RetroDatePlannerStageProps {
  mode: 'embedded' | 'fullscreen';
  invitationId?: string;
  question: string;
  yesText: string;
  noText: string;
  senderName?: string;
  celebrationHeadline?: string;
  secretMessage?: string;
  retroConfig?: RetroDatePlannerConfig;
  isPreview?: boolean;
  onNoEscape?: (attemptCount: number) => void;
  onYesClick?: (attemptCount: number) => Promise<string | void> | string | void;
  onConfirmDatePlan?: (selection: {
    selectedDate: string;
    selectedActivity: string;
  }) => Promise<void> | void;
}

const PREVIEW_STEPS: { id: RetroStep; label: string }[] = [
  { id: 'INVITATION', label: '1. Ask' },
  { id: 'CELEBRATION', label: '2. Yay!' },
  { id: 'PICK_DATE', label: '3. Date' },
  { id: 'PICK_ACTIVITY', label: '4. Plan' },
  { id: 'CONFIRMED', label: '5. Done' },
];

export const RetroDatePlannerStage: React.FC<RetroDatePlannerStageProps> = ({
  mode,
  invitationId,
  question,
  yesText,
  noText,
  senderName = '',
  celebrationHeadline = "YAY! I'M SO GLAD U SAID YES!",
  secretMessage = '',
  retroConfig,
  isPreview = false,
  onNoEscape,
  onYesClick,
  onConfirmDatePlan,
}) => {
  const safeConfig = useMemo(() => sanitizeRetroConfig(retroConfig), [retroConfig]);
  const storageKey =
    invitationId && !isPreview ? `jsy_retro_progress_${invitationId}` : null;

  const initialProgress = useMemo<PersistedRetroProgress>(() => {
    if (storageKey && typeof window !== 'undefined') {
      try {
        const raw = window.sessionStorage.getItem(storageKey);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<PersistedRetroProgress>;
          if (
            parsed.step &&
            ['INVITATION', 'CELEBRATION', 'PICK_DATE', 'PICK_ACTIVITY', 'CONFIRMED'].includes(
              parsed.step,
            )
          ) {
            return {
              step: parsed.step,
              selectedDate: typeof parsed.selectedDate === 'string' ? parsed.selectedDate : '',
              selectedActivity:
                typeof parsed.selectedActivity === 'string' ? parsed.selectedActivity : '',
              noteOpened: Boolean(parsed.noteOpened),
              confirmedSaved: Boolean(parsed.confirmedSaved),
              revealedMessage:
                typeof parsed.revealedMessage === 'string'
                  ? parsed.revealedMessage
                  : undefined,
            };
          }
        }
      } catch {
        // Ignore corrupt sessionStorage
      }
    }
    return {
      step: 'INVITATION',
      selectedDate: '',
      selectedActivity: '',
      noteOpened: false,
      confirmedSaved: false,
    };
  }, [storageKey]);

  const [step, setStep] = useState<RetroStep>(initialProgress.step);
  const [selectedDate, setSelectedDate] = useState<string>(
    initialProgress.selectedDate,
  );
  const [selectedActivity, setSelectedActivity] = useState<string>(
    initialProgress.selectedActivity,
  );
  const [noteOpened, setNoteOpened] = useState<boolean>(
    initialProgress.noteOpened,
  );
  const [confirmedSaved, setConfirmedSaved] = useState<boolean>(
    initialProgress.confirmedSaved,
  );
  const [revealedSecret, setRevealedSecret] = useState<string>(
    initialProgress.revealedMessage ?? secretMessage,
  );
  const [notepadOpen, setNotepadOpen] = useState<boolean>(false);
  const [isSubmittingYes, setIsSubmittingYes] = useState<boolean>(false);
  const [isSavingPlan, setIsSavingPlan] = useState<boolean>(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const submittingPlanRef = useRef<boolean>(false);

  // Sync live secretMessage updates in preview mode
  useEffect(() => {
    if (secretMessage && (!revealedSecret || isPreview)) {
      setRevealedSecret(secretMessage);
    }
  }, [secretMessage, revealedSecret, isPreview]);

  // Keep selectedActivity valid if creator edits activity list in preview
  useEffect(() => {
    if (
      selectedActivity &&
      !safeConfig.activities.includes(selectedActivity) &&
      isPreview
    ) {
      setSelectedActivity('');
    }
  }, [safeConfig.activities, selectedActivity, isPreview]);

  // Persist receiver step progress across refreshes on live invitations
  useEffect(() => {
    if (!storageKey || typeof window === 'undefined') return;
    try {
      const payload: PersistedRetroProgress = {
        step,
        selectedDate,
        selectedActivity,
        noteOpened,
        confirmedSaved,
        revealedMessage: revealedSecret || undefined,
      };
      window.sessionStorage.setItem(storageKey, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [
    storageKey,
    step,
    selectedDate,
    selectedActivity,
    noteOpened,
    confirmedSaved,
    revealedSecret,
  ]);

  const handleYesClick = useCallback(
    async (attemptCount: number) => {
      if (isSubmittingYes) return;
      setIsSubmittingYes(true);
      try {
        const maybeSecret = await onYesClick?.(attemptCount);
        if (typeof maybeSecret === 'string' && maybeSecret.trim()) {
          setRevealedSecret(maybeSecret);
        }
        setStep('CELEBRATION');
      } finally {
        setIsSubmittingYes(false);
      }
    },
    [isSubmittingYes, onYesClick],
  );

  const handleLockInPlan = useCallback(async () => {
    if (submittingPlanRef.current || isSavingPlan) return;
    if (!selectedDate.trim() || !selectedActivity.trim()) return;

    setSaveError(null);

    if (onConfirmDatePlan && !confirmedSaved) {
      submittingPlanRef.current = true;
      setIsSavingPlan(true);
      try {
        await onConfirmDatePlan({
          selectedDate: selectedDate.trim(),
          selectedActivity: selectedActivity.trim(),
        });
        setConfirmedSaved(true);
        setStep('CONFIRMED');
      } catch (err) {
        setSaveError(
          err instanceof Error
            ? err.message
            : 'Could not save your date plan right now. Please tap LOCK IT IN again.',
        );
      } finally {
        submittingPlanRef.current = false;
        setIsSavingPlan(false);
      }
    } else {
      setStep('CONFIRMED');
    }
  }, [
    isSavingPlan,
    selectedDate,
    selectedActivity,
    onConfirmDatePlan,
    confirmedSaved,
  ]);

  const handleOpenSecretNote = useCallback(() => {
    setNoteOpened(true);
    setNotepadOpen(true);
  }, []);

  const handleReplay = useCallback(() => {
    setStep('INVITATION');
    setSelectedDate('');
    setSelectedActivity('');
    setNoteOpened(false);
    setConfirmedSaved(false);
    setNotepadOpen(false);
    setSaveError(null);
  }, []);

  const compact = mode === 'embedded';

  return (
    <div
      className={`relative flex w-full flex-col items-center justify-center overflow-hidden ${
        compact
          ? 'min-h-[500px] rounded-2xl border-[3px] border-[#9D174D]'
          : 'min-h-screen'
      }`}
    >
      <RetroPixelBackdrop
        compact={compact}
        celebrating={step === 'CELEBRATION' || step === 'CONFIRMED'}
      />

      {/* Preview Step Switcher in Creator Studio Embedded Mode */}
      {isPreview && (
        <div className="relative z-30 mt-3 flex max-w-full flex-wrap items-center justify-center gap-1.5 px-3">
          {PREVIEW_STEPS.map((s) => {
            const active = step === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  if (s.id === 'CONFIRMED' && !selectedDate) {
                    const tomorrow = new Date();
                    tomorrow.setDate(tomorrow.getDate() + 1);
                    setSelectedDate(tomorrow.toISOString().slice(0, 10));
                  }
                  if (s.id === 'CONFIRMED' && !selectedActivity) {
                    setSelectedActivity(safeConfig.activities[0] ?? 'Dinner Date 🍽️');
                  }
                  setStep(s.id);
                }}
                className={`font-pixel cursor-pointer border-2 px-2 py-1 text-[8px] uppercase transition-colors ${
                  active
                    ? 'border-[#881337] bg-[#E11D48] text-white shadow-[0_2px_0_#881337]'
                    : 'border-[#F472B6] bg-[#FFF8FB]/90 text-[#9D174D] hover:bg-white'
                }`}
              >
                {s.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Multi-Step Interactive Stage */}
      <div className="relative z-10 flex w-full flex-1 items-center justify-center">
        <AnimatePresence mode="wait">
          {step === 'INVITATION' && (
            <RetroScreenInvitation
              key="retro-step-invitation"
              question={question}
              yesText={yesText}
              noText={noText}
              senderName={senderName}
              prankMode={safeConfig.prankMode}
              characterId={safeConfig.characterId}
              compact={compact}
              isSubmittingYes={isSubmittingYes}
              onNoAttempt={onNoEscape}
              onYesClick={handleYesClick}
            />
          )}

          {step === 'CELEBRATION' && (
            <RetroScreenCelebration
              key="retro-step-celebration"
              headline={celebrationHeadline}
              characterId={safeConfig.characterId}
              compact={compact}
              onContinue={() => setStep('PICK_DATE')}
            />
          )}

          {step === 'PICK_DATE' && (
            <RetroScreenPickDate
              key="retro-step-pick-date"
              selectedDate={selectedDate}
              compact={compact}
              onSelectDate={setSelectedDate}
              onContinue={() => setStep('PICK_ACTIVITY')}
              onBack={() => setStep('CELEBRATION')}
            />
          )}

          {step === 'PICK_ACTIVITY' && (
            <RetroScreenPickActivity
              key="retro-step-pick-activity"
              activities={safeConfig.activities}
              selectedDate={selectedDate}
              selectedActivity={selectedActivity}
              compact={compact}
              isSaving={isSavingPlan}
              saveError={saveError}
              onSelectActivity={setSelectedActivity}
              onLockIn={handleLockInPlan}
              onBack={() => setStep('PICK_DATE')}
            />
          )}

          {step === 'CONFIRMED' && (
            <RetroScreenConfirmed
              key="retro-step-confirmed"
              selectedDate={selectedDate}
              selectedActivity={selectedActivity}
              characterId={safeConfig.characterId}
              senderName={senderName}
              hasUnreadMessage={!noteOpened}
              compact={compact}
              isPreview={isPreview}
              onOpenSecretNote={handleOpenSecretNote}
              onReplay={handleReplay}
            />
          )}
        </AnimatePresence>
      </div>

      {/* Windows 95/98 Retro Notepad Secret Message Modal */}
      <RetroNotepadModal
        open={notepadOpen}
        message={revealedSecret || secretMessage}
        senderName={senderName}
        onClose={() => setNotepadOpen(false)}
      />
    </div>
  );
};

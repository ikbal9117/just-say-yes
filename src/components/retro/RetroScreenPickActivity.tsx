import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Check } from 'lucide-react';
import { RetroPixelButton } from './RetroPixelFrame';
import { formatRetroDateLabel } from './RetroScreenPickDate';

interface RetroScreenPickActivityProps {
  activities: string[];
  selectedDate: string;
  selectedActivity: string;
  compact?: boolean;
  isSaving?: boolean;
  saveError?: string | null;
  onSelectActivity: (activity: string) => void;
  onLockIn: () => void;
  onBack: () => void;
}

export const RetroScreenPickActivity: React.FC<RetroScreenPickActivityProps> = ({
  activities,
  selectedDate,
  selectedActivity,
  compact = false,
  isSaving = false,
  saveError = null,
  onSelectActivity,
  onLockIn,
  onBack,
}) => {
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleConfirm = () => {
    if (!selectedActivity.trim()) {
      setValidationError('Choose an activity first to lock in our date!');
      return;
    }
    setValidationError(null);
    onLockIn();
  };

  return (
    <motion.div
      initial={{ opacity: 0, x: 24 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -24 }}
      transition={{ duration: 0.24, ease: 'easeOut' }}
      className={`relative z-10 flex w-full max-w-xl flex-col items-center justify-center text-center ${
        compact ? 'min-h-[430px] px-4 py-6' : 'min-h-[78vh] px-4 py-8 sm:px-6'
      }`}
    >
      <div className="w-full border-[3px] border-[#9D174D] bg-[#FFF8FB]/96 p-5 pixel-card-shadow sm:p-6">
        <div className="font-pixel text-[9px] tracking-widest text-[#DB2777] uppercase">
          STEP 2 OF 2 · {formatRetroDateLabel(selectedDate) || 'OUR DATE'}
        </div>
        <h2
          className={`font-pixel mt-2 leading-relaxed text-[#881337] ${
            compact ? 'text-xs sm:text-sm' : 'text-sm sm:text-base'
          }`}
        >
          WHAT WOULD YOU LIKE TO DO?
        </h2>
        <p className="font-retro mt-1 text-2xl text-[#9D174D]">
          Pick your favorite vibe for the day 🎀
        </p>

        <div className="mt-4 grid max-h-64 grid-cols-1 gap-2.5 overflow-y-auto pr-0.5 sm:grid-cols-2">
          {activities.map((activity) => {
            const active = selectedActivity === activity;
            return (
              <button
                key={activity}
                type="button"
                disabled={isSaving}
                onClick={() => {
                  onSelectActivity(activity);
                  setValidationError(null);
                }}
                className={`flex cursor-pointer items-center justify-between gap-2 border-[3px] px-3.5 py-3 text-left transition-transform active:translate-y-[2px] ${
                  active
                    ? 'border-[#881337] bg-[#E11D48] text-white shadow-[0_4px_0_#881337]'
                    : 'border-[#F472B6] bg-[#FFFDF9] text-[#881337] shadow-[0_4px_0_#DB2777] hover:bg-[#FFF0F7]'
                }`}
              >
                <span className="font-retro text-2xl leading-tight font-medium">
                  {activity}
                </span>
                <span
                  className={`inline-flex h-5 w-5 shrink-0 items-center justify-center border-2 ${
                    active
                      ? 'border-white bg-[#FFF5FA] text-[#E11D48]'
                      : 'border-[#F472B6] bg-white text-transparent'
                  }`}
                >
                  <Check className="h-3.5 w-3.5 stroke-[3]" />
                </span>
              </button>
            );
          })}
        </div>

        {(validationError || saveError) && (
          <p
            role="alert"
            className="font-retro mt-3 border-2 border-[#991B1B] bg-[#FEE2E2] px-3 py-1.5 text-xl text-[#991B1B]"
          >
            {validationError || saveError}
          </p>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <RetroPixelButton
            type="button"
            variant="ghost"
            size="sm"
            disabled={isSaving}
            onClick={onBack}
          >
            ← BACK
          </RetroPixelButton>
          <RetroPixelButton
            type="button"
            variant="primary"
            size={compact ? 'sm' : 'md'}
            disabled={isSaving}
            onClick={handleConfirm}
          >
            {isSaving ? 'LOCKING IT IN...' : 'LOCK IT IN →'}
          </RetroPixelButton>
        </div>
      </div>
    </motion.div>
  );
};

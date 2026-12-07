import React, { useEffect } from 'react';
import { motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { Mail, RotateCcw } from 'lucide-react';
import { RetroCharacterId } from '../../types/invitation';
import { RetroPixelButton, RetroPixelCharacterCard } from './RetroPixelFrame';
import { formatRetroDateLabel } from './RetroScreenPickDate';

interface RetroScreenConfirmedProps {
  selectedDate: string;
  selectedActivity: string;
  characterId: RetroCharacterId;
  senderName?: string;
  hasUnreadMessage: boolean;
  compact?: boolean;
  isPreview?: boolean;
  onOpenSecretNote: () => void;
  onReplay?: () => void;
}

export const RetroScreenConfirmed: React.FC<RetroScreenConfirmedProps> = ({
  selectedDate,
  selectedActivity,
  characterId,
  senderName,
  hasUnreadMessage,
  compact = false,
  isPreview = false,
  onOpenSecretNote,
  onReplay,
}) => {
  useEffect(() => {
    if (compact) return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const palette = ['#FF6BAE', '#E11D48', '#FFD6E8', '#FFFFFF', '#FACC15'];
    try {
      confetti({
        particleCount: 70,
        spread: 90,
        origin: { y: 0.55 },
        colors: palette,
      });
    } catch {
      // Ignore confetti canvas errors
    }
  }, [compact]);

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.94 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.3, ease: 'easeOut' }}
      className={`relative z-10 flex w-full max-w-xl flex-col items-center justify-center text-center ${
        compact ? 'min-h-[430px] px-4 pt-14 pb-6' : 'min-h-[78vh] px-4 pt-16 pb-8 sm:px-6'
      }`}
    >
      {/* Top-Right Secret Message Notification Button */}
      <div className="absolute top-3 right-3 z-30 sm:top-4 sm:right-4">
        {hasUnreadMessage ? (
          <button
            type="button"
            onClick={onOpenSecretNote}
            className="animate-pixel-bob font-pixel flex cursor-pointer items-center gap-2 border-[3px] border-[#881337] bg-[#E11D48] px-3 py-2 text-[9px] text-white uppercase shadow-[0_4px_0_#881337] transition-colors hover:bg-[#F43F5E] sm:px-3.5 sm:text-[10px]"
          >
            <span className="relative flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping bg-[#FFF1F7] opacity-80" />
              <span className="relative inline-flex h-2.5 w-2.5 bg-[#FFFDF7]" />
            </span>
            <Mail className="h-3.5 w-3.5 shrink-0" />
            <span>1 NEW MESSAGE</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onOpenSecretNote}
            className="font-pixel flex cursor-pointer items-center gap-1.5 border-[3px] border-[#9D174D] bg-[#FFFDF7] px-3 py-2 text-[9px] text-[#881337] shadow-[0_4px_0_#9D174D] transition-colors hover:bg-[#FFE4F2]"
          >
            <Mail className="h-3.5 w-3.5 text-[#E11D48]" />
            <span>love_note.txt</span>
          </button>
        )}
      </div>

      <RetroPixelCharacterCard
        characterId={characterId}
        celebrating
        size={compact ? 'sm' : 'md'}
      />

      <div className="mt-5 w-full border-[3px] border-[#9D174D] bg-[#FFF8FB]/96 p-5 pixel-card-shadow sm:p-6">
        <div className="font-pixel text-[9px] tracking-widest text-[#DB2777] uppercase">
          ★ DATE LOCKED IN ★
        </div>
        <h2
          className={`font-pixel mt-2 text-[#E11D48] ${
            compact ? 'text-sm sm:text-base' : 'text-base sm:text-xl'
          }`}
        >
          IT&apos;S A DATE! 💗
        </h2>

        {/* Summary Pixel Ticket */}
        <div className="mt-4 grid grid-cols-1 gap-2.5 text-left sm:grid-cols-2">
          <div className="border-[3px] border-[#F472B6] bg-[#FFFDF9] p-3">
            <p className="font-pixel text-[8px] tracking-wider text-[#BE185D] uppercase">
              📅 DATE
            </p>
            <p className="font-retro mt-1 text-2xl leading-tight font-semibold text-[#881337]">
              {formatRetroDateLabel(selectedDate) || 'Soon!'}
            </p>
          </div>
          <div className="border-[3px] border-[#F472B6] bg-[#FFFDF9] p-3">
            <p className="font-pixel text-[8px] tracking-wider text-[#BE185D] uppercase">
              🎀 ACTIVITY
            </p>
            <p className="font-retro mt-1 text-2xl leading-tight font-semibold text-[#881337]">
              {selectedActivity || 'Cute Date Plan'}
            </p>
          </div>
        </div>

        <p className="font-retro mt-4 text-xl text-[#9D174D] sm:text-2xl">
          {senderName?.trim()
            ? `${senderName.trim()} just got your date plan! don't forget to open your love note 💌`
            : "your cute little date plan is officially confirmed! check your love note in the top-right 💌"}
        </p>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
          <RetroPixelButton
            type="button"
            variant="primary"
            size="sm"
            onClick={onOpenSecretNote}
          >
            <Mail className="h-3.5 w-3.5" />
            {hasUnreadMessage ? 'OPEN 1 NEW MESSAGE' : 'REOPEN love_note.txt'}
          </RetroPixelButton>

          {isPreview && onReplay && (
            <RetroPixelButton
              type="button"
              variant="ghost"
              size="sm"
              onClick={onReplay}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              REPLAY
            </RetroPixelButton>
          )}
        </div>
      </div>
    </motion.div>
  );
};

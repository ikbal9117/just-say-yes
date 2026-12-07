import React, { useEffect } from 'react';
import { motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { RetroCharacterId } from '../../types/invitation';
import { RetroPixelButton, RetroPixelCharacterCard } from './RetroPixelFrame';

interface RetroScreenCelebrationProps {
  headline?: string;
  characterId: RetroCharacterId;
  compact?: boolean;
  onContinue: () => void;
}

export const RetroScreenCelebration: React.FC<RetroScreenCelebrationProps> = ({
  headline,
  characterId,
  compact = false,
  onContinue,
}) => {
  useEffect(() => {
    if (compact) return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const palette = ['#FF6BAE', '#E11D48', '#FFD6E8', '#FFFFFF', '#FB7185'];
    try {
      confetti({
        particleCount: 55,
        spread: 75,
        origin: { y: 0.58 },
        colors: palette,
        ticks: 180,
      });
    } catch {
      // Ignore confetti canvas errors in restricted environments
    }
  }, [compact]);

  const title = headline?.trim() || "YAY! I'M SO GLAD U SAID YES!";

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.94 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ duration: 0.28, ease: 'easeOut' }}
      className={`relative z-10 flex w-full max-w-xl flex-col items-center justify-center text-center ${
        compact ? 'min-h-[430px] px-4 py-6' : 'min-h-[78vh] px-4 py-8 sm:px-6'
      }`}
    >
      <div className="font-pixel mb-4 border-2 border-[#9D174D] bg-[#FFFDF7] px-3 py-1 text-[9px] tracking-widest text-[#E11D48] uppercase shadow-[0_3px_0_#9D174D]">
        ★ ACHIEVEMENT UNLOCKED ★
      </div>

      <RetroPixelCharacterCard
        characterId={characterId}
        celebrating
        size={compact ? 'md' : 'lg'}
      />

      <div className="mt-5 w-full border-[3px] border-[#9D174D] bg-[#FFF8FB]/95 px-4 py-5 pixel-card-shadow sm:px-6">
        <h2
          className={`font-pixel leading-relaxed text-[#E11D48] ${
            compact ? 'text-xs sm:text-sm' : 'text-sm sm:text-base md:text-lg'
          }`}
        >
          {title}
        </h2>
        <p className="font-retro mt-2 text-2xl text-[#881337] sm:text-[26px]">
          now let&apos;s plan our cute little date together 💗✨
        </p>
      </div>

      <div className="mt-6">
        <RetroPixelButton
          type="button"
          variant="primary"
          size={compact ? 'md' : 'lg'}
          onClick={onContinue}
        >
          PRESS TO CONTINUE →
        </RetroPixelButton>
      </div>
    </motion.div>
  );
};

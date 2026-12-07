import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { RetroCharacterId, RetroPrankMode } from '../../types/invitation';
import {
  getProgressiveEscapeMessage,
  getRetroGrowingYesMessage,
} from '../../data/presets';
import { RetroPixelButton, RetroPixelCharacterCard } from './RetroPixelFrame';

interface RetroScreenInvitationProps {
  question: string;
  yesText: string;
  noText: string;
  senderName?: string;
  prankMode: RetroPrankMode;
  characterId: RetroCharacterId;
  compact?: boolean;
  isSubmittingYes?: boolean;
  onNoAttempt?: (attemptCount: number) => void;
  onYesClick: (noAttempts: number) => void;
}

interface Point {
  x: number;
  y: number;
}

function rectsOverlap(
  a: { left: number; top: number; right: number; bottom: number },
  b: { left: number; top: number; right: number; bottom: number },
  pad = 12,
): boolean {
  return !(
    a.right + pad < b.left ||
    a.left - pad > b.right ||
    a.bottom + pad < b.top ||
    a.top - pad > b.bottom
  );
}

export const RetroScreenInvitation: React.FC<RetroScreenInvitationProps> = ({
  question,
  yesText,
  noText,
  senderName,
  prankMode,
  characterId,
  compact = false,
  isSubmittingYes = false,
  onNoAttempt,
  onYesClick,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const headerRef = useRef<HTMLDivElement | null>(null);
  const yesRef = useRef<HTMLButtonElement | null>(null);
  const noRef = useRef<HTMLButtonElement | null>(null);
  const lastEscapeTsRef = useRef<number>(0);
  const lastPosRef = useRef<Point | null>(null);
  const lastDirRef = useRef<Point | null>(null);

  const [noAttempts, setNoAttempts] = useState(0);
  const [noEscapedPos, setNoEscapedPos] = useState<Point | null>(null);
  const [noWiggleKey, setNoWiggleKey] = useState(0);

  // Reset escape state when prank mode changes in Creator Studio live preview
  useEffect(() => {
    setNoAttempts(0);
    setNoEscapedPos(null);
    lastPosRef.current = null;
    lastDirRef.current = null;
  }, [prankMode]);

  const computeSafeEscapePosition = useCallback((): Point | null => {
    const stage = stageRef.current;
    const noBtn = noRef.current;
    if (!stage || !noBtn) return null;

    const stageRect = stage.getBoundingClientRect();
    const btnWidth = Math.max(noBtn.offsetWidth || 116, 96);
    const btnHeight = Math.max(noBtn.offsetHeight || 48, 44);
    const edgePad = compact ? 12 : 16;

    const minX = edgePad;
    const maxX = Math.max(edgePad, stageRect.width - btnWidth - edgePad);
    const minY = edgePad;
    const maxY = Math.max(edgePad, stageRect.height - btnHeight - edgePad);

    const forbidden: { left: number; top: number; right: number; bottom: number }[] = [];
    if (headerRef.current) {
      const r = headerRef.current.getBoundingClientRect();
      forbidden.push({
        left: r.left - stageRect.left,
        top: r.top - stageRect.top,
        right: r.right - stageRect.left,
        bottom: r.bottom - stageRect.top,
      });
    }
    if (yesRef.current) {
      const r = yesRef.current.getBoundingClientRect();
      forbidden.push({
        left: r.left - stageRect.left,
        top: r.top - stageRect.top,
        right: r.right - stageRect.left,
        bottom: r.bottom - stageRect.top,
      });
    }

    const prev = lastPosRef.current;
    const prevDir = lastDirRef.current;
    const candidates: { pt: Point; score: number }[] = [];

    for (let i = 0; i < 64; i++) {
      const x = minX + Math.random() * Math.max(1, maxX - minX);
      const y = minY + Math.random() * Math.max(1, maxY - minY);
      const box = { left: x, top: y, right: x + btnWidth, bottom: y + btnHeight };
      const collides = forbidden.some((f) => rectsOverlap(box, f, 10));
      if (collides) continue;

      let score = Math.random() * 40;
      if (prev) {
        const dx = x - prev.x;
        const dy = y - prev.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 70) continue; // Avoid tiny twitch or same spot
        score += Math.min(dist, 260) * 0.45;
        if (prevDir && dist > 1) {
          const nx = dx / dist;
          const ny = dy / dist;
          const dot = nx * prevDir.x + ny * prevDir.y;
          // Penalize straight back-and-forth bouncing (dot near -1)
          if (dot < -0.65) score -= 90;
          // Reward diagonal/varied angle moves
          if (Math.abs(dot) < 0.5) score += 35;
        }
      }
      candidates.push({ pt: { x: Math.round(x), y: Math.round(y) }, score });
    }

    if (candidates.length > 0) {
      candidates.sort((a, b) => b.score - a.score);
      const topPool = candidates.slice(0, Math.min(5, candidates.length));
      const chosen = topPool[Math.floor(Math.random() * topPool.length)].pt;
      if (prev) {
        const dist = Math.hypot(chosen.x - prev.x, chosen.y - prev.y) || 1;
        lastDirRef.current = {
          x: (chosen.x - prev.x) / dist,
          y: (chosen.y - prev.y) / dist,
        };
      }
      lastPosRef.current = chosen;
      return chosen;
    }

    // Fallback safe corners inside bottom area
    const fallback: Point = {
      x: Math.round(minX + Math.random() * Math.max(1, maxX - minX)),
      y: Math.round(Math.max(minY, maxY - 8)),
    };
    lastPosRef.current = fallback;
    return fallback;
  }, [compact]);

  // Keep escaped NO button inside bounds on resize/orientation change
  useEffect(() => {
    if (!noEscapedPos) return;
    const handleResize = () => {
      const next = computeSafeEscapePosition();
      if (next) setNoEscapedPos(next);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [noEscapedPos, computeSafeEscapePosition]);

  const triggerEscape = useCallback(() => {
    const now = Date.now();
    if (now - lastEscapeTsRef.current < 160) return;
    lastEscapeTsRef.current = now;

    const nextPos = computeSafeEscapePosition();
    if (nextPos) {
      setNoEscapedPos(nextPos);
    }
    setNoAttempts((prev) => {
      const next = prev + 1;
      onNoAttempt?.(next);
      return next;
    });
  }, [computeSafeEscapePosition, onNoAttempt]);

  // Desktop proximity detection for Mode A (Escaping NO)
  const handleStagePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (prankMode !== 'escaping-no' || e.pointerType !== 'mouse') return;
      const noBtn = noRef.current;
      if (!noBtn) return;
      const rect = noBtn.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dist = Math.hypot(e.clientX - cx, e.clientY - cy);
      if (dist < (compact ? 64 : 84)) {
        triggerEscape();
      }
    },
    [prankMode, compact, triggerEscape],
  );

  const handleNoInteraction = useCallback(
    (e: React.MouseEvent | React.TouchEvent) => {
      e.preventDefault();
      if (prankMode === 'escaping-no') {
        triggerEscape();
      } else {
        setNoWiggleKey((k) => k + 1);
        setNoAttempts((prev) => {
          const next = prev + 1;
          onNoAttempt?.(next);
          return next;
        });
      }
    },
    [prankMode, triggerEscape, onNoAttempt],
  );

  const promptMessage =
    prankMode === 'growing-yes'
      ? getRetroGrowingYesMessage(noAttempts)
      : getProgressiveEscapeMessage(noAttempts);

  // Mode B (Growing YES): compute clamped responsive growth
  const growthStep = prankMode === 'growing-yes' ? Math.min(noAttempts, 8) : 0;
  const yesFontSizePx = compact
    ? Math.min(20, 11 + growthStep * 1.15)
    : Math.min(26, 13 + growthStep * 1.6);
  const yesPadX = compact
    ? Math.min(36, 18 + growthStep * 2.5)
    : Math.min(54, 24 + growthStep * 4);
  const yesPadY = compact
    ? Math.min(20, 11 + growthStep * 1.3)
    : Math.min(28, 14 + growthStep * 1.8);

  return (
    <div
      ref={stageRef}
      onPointerMove={handleStagePointerMove}
      className={`relative flex w-full flex-col items-center justify-center ${
        compact ? 'min-h-[430px] px-4 py-6' : 'min-h-[78vh] px-4 py-8 sm:px-6'
      }`}
    >
      {/* Question + Pixel Character Block */}
      <div
        ref={headerRef}
        className="relative z-10 flex w-full max-w-xl flex-col items-center text-center"
      >
        {senderName?.trim() && (
          <div className="font-pixel mb-3 border-2 border-[#BE185D] bg-[#FFF5FA]/95 px-3 py-1 text-[9px] tracking-wider text-[#9D174D] uppercase shadow-[0_3px_0_#BE185D]">
            FROM {senderName.trim()} 💌
          </div>
        )}

        <RetroPixelCharacterCard
          characterId={characterId}
          size={compact ? 'sm' : 'md'}
        />

        <div className="mt-5 w-full border-[3px] border-[#9D174D] bg-[#FFF8FB]/95 px-4 py-4 pixel-card-shadow sm:px-6 sm:py-5">
          <h1
            className={`font-pixel leading-relaxed text-[#881337] ${
              compact
                ? 'text-xs sm:text-sm'
                : 'text-sm sm:text-base md:text-lg'
            }`}
          >
            {question.trim() || 'Will you go on a cute little date with me?'}
          </h1>
        </div>

        {/* Playful Rotating Prank Message Slot */}
        <div className="mt-3 flex min-h-[34px] items-center justify-center">
          {promptMessage ? (
            <motion.div
              key={`${prankMode}-${noAttempts}`}
              initial={{ opacity: 0, y: 6, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              className="font-retro border-2 border-[#BE185D] bg-[#FFFDF9] px-3.5 py-0.5 text-xl tracking-wide text-[#9D174D] shadow-[0_3px_0_#BE185D] sm:text-2xl"
            >
              {promptMessage}
            </motion.div>
          ) : (
            <span className="font-retro text-lg tracking-wide text-[#881337]/80 sm:text-xl">
              {prankMode === 'growing-yes'
                ? 'choose wisely... 💗'
                : 'try clicking your answer ✨'}
            </span>
          )}
        </div>
      </div>

      {/* Action Buttons Area */}
      <div
        className={`relative z-20 mt-4 flex w-full max-w-xl flex-wrap items-center justify-center gap-4 ${
          prankMode === 'escaping-no' ? 'min-h-[84px]' : ''
        }`}
      >
        <motion.button
          ref={yesRef}
          type="button"
          disabled={isSubmittingYes}
          onClick={() => onYesClick(noAttempts)}
          animate={
            prankMode === 'growing-yes'
              ? {
                  scale: [1, 1.04, 1],
                }
              : undefined
          }
          transition={{ duration: 0.25 }}
          style={
            prankMode === 'growing-yes'
              ? {
                  fontSize: `${yesFontSizePx}px`,
                  paddingLeft: `${yesPadX}px`,
                  paddingRight: `${yesPadX}px`,
                  paddingTop: `${yesPadY}px`,
                  paddingBottom: `${yesPadY}px`,
                }
              : undefined
          }
          className={`font-pixel max-w-full cursor-pointer border-[3px] border-[#881337] bg-[#E11D48] text-white uppercase shadow-[0_6px_0_#881337] transition-all duration-200 hover:bg-[#F43F5E] active:translate-y-[3px] active:shadow-[0_3px_0_#881337] disabled:opacity-60 ${
            prankMode === 'escaping-no'
              ? compact
                ? 'px-5 py-3 text-xs'
                : 'px-7 py-3.5 text-xs sm:text-sm'
              : 'leading-snug'
          }`}
        >
          {isSubmittingYes ? 'YAY!!...' : yesText.trim() || 'YES 💗'}
        </motion.button>

        {/* Stationary NO button (Mode B or Mode A before first escape) */}
        {(prankMode === 'growing-yes' || !noEscapedPos) && (
          <motion.div
            key={`no-wrap-${noWiggleKey}`}
            animate={
              noWiggleKey > 0 && prankMode === 'growing-yes'
                ? { x: [0, -6, 6, -4, 4, 0] }
                : undefined
            }
            transition={{ duration: 0.28 }}
          >
            <RetroPixelButton
              ref={noRef as React.Ref<HTMLButtonElement>}
              type="button"
              variant="secondary"
              size={compact ? 'sm' : 'md'}
              onMouseEnter={() => {
                if (prankMode === 'escaping-no') triggerEscape();
              }}
              onClick={handleNoInteraction}
              onTouchStart={(e) => {
                if (prankMode === 'escaping-no') handleNoInteraction(e);
              }}
            >
              {noText.trim() || 'NO :('}
            </RetroPixelButton>
          </motion.div>
        )}
      </div>

      {/* Escaping NO button floating inside stage (Mode A after first dodge) */}
      {prankMode === 'escaping-no' && noEscapedPos && (
        <motion.button
          ref={noRef}
          type="button"
          initial={false}
          animate={{ x: noEscapedPos.x, y: noEscapedPos.y }}
          transition={{ type: 'spring', stiffness: 360, damping: 24 }}
          onMouseEnter={triggerEscape}
          onClick={handleNoInteraction}
          onTouchStart={handleNoInteraction}
          style={{ position: 'absolute', left: 0, top: 0, zIndex: 30 }}
          className={`font-pixel cursor-pointer border-[3px] border-[#9D174D] bg-[#FFF5FA] text-[#881337] uppercase shadow-[0_5px_0_#9D174D] select-none hover:bg-[#FFE4F2] ${
            compact ? 'px-3.5 py-2 text-[10px]' : 'px-5 py-3 text-xs sm:text-sm'
          }`}
        >
          {noText.trim() || 'NO :('}
        </motion.button>
      )}
    </div>
  );
};

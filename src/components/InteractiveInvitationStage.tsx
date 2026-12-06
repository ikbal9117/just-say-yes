import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import confetti from 'canvas-confetti';
import { Heart, RotateCcw, Sparkles } from 'lucide-react';
import {
  getProgressiveEscapeMessage,
  getThemePreset,
} from '../data/presets';
import { ThemeId } from '../types/invitation';

export interface InteractiveInvitationProps {
  question: string;
  yesText: string;
  noText: string;
  senderName?: string;
  celebrationHeadline: string;
  secretMessage?: string;
  themeId: ThemeId;
  bgColorFrom: string;
  bgColorTo: string;
  accentColor: string;
  emoji?: string;
  mediaUrl?: string;
  mode?: 'fullscreen' | 'embedded';
  onNoEscape?: (attemptCount: number) => void;
  onYesClick?: (attemptCount: number) => Promise<string | void> | string | void;
  onSecondaryAction?: () => void;
  secondaryActionLabel?: string;
  allowReplay?: boolean;
}

interface RectBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

function rectsOverlap(a: RectBox, b: RectBox): boolean {
  return !(
    a.right <= b.left ||
    a.left >= b.right ||
    a.bottom <= b.top ||
    a.top >= b.bottom
  );
}

interface FloatingParticle {
  id: number;
  leftPct: number;
  delay: number;
  duration: number;
  size: number;
  symbol: string;
}

export function InteractiveInvitationStage({
  question,
  yesText,
  noText,
  senderName,
  celebrationHeadline,
  secretMessage: initialSecretMessage,
  themeId,
  bgColorFrom,
  bgColorTo,
  accentColor,
  emoji,
  mediaUrl,
  mode = 'fullscreen',
  onNoEscape,
  onYesClick,
  onSecondaryAction,
  secondaryActionLabel,
  allowReplay = false,
}: InteractiveInvitationProps) {
  const theme = useMemo(() => getThemePreset(themeId), [themeId]);

  const stageRef = useRef<HTMLDivElement>(null);
  const questionZoneRef = useRef<HTMLDivElement>(null);
  const yesBtnRef = useRef<HTMLButtonElement>(null);
  const noBtnRef = useRef<HTMLButtonElement>(null);

  const [noAttempts, setNoAttempts] = useState(0);
  const [hasEscaped, setHasEscaped] = useState(false);
  const [noPos, setNoPos] = useState<{ x: number; y: number; rotate: number }>({
    x: 0,
    y: 0,
    rotate: 0,
  });
  const [funnyMessage, setFunnyMessage] = useState('');
  const [saidYes, setSaidYes] = useState(false);
  const [revealingYes, setRevealingYes] = useState(false);
  const [revealedSecret, setRevealedSecret] = useState<string>(
    initialSecretMessage ?? '',
  );
  const [imgError, setImgError] = useState(false);

  const lastEscapeTsRef = useRef(0);
  const attemptsRef = useRef(0);

  // Reset image error state when mediaUrl changes (e.g. in live studio preview)
  useEffect(() => {
    setImgError(false);
  }, [mediaUrl]);

  // Keep preview secret message synced when in preview/demo mode
  useEffect(() => {
    if (initialSecretMessage !== undefined) {
      setRevealedSecret(initialSecretMessage);
    }
  }, [initialSecretMessage]);

  const floatingParticles = useMemo<FloatingParticle[]>(() => {
    const symbols = theme.floatingSymbols;
    return Array.from({ length: mode === 'fullscreen' ? 14 : 8 }, (_, idx) => ({
      id: idx,
      leftPct: 6 + ((idx * 17) % 88),
      delay: (idx * 0.65) % 4.5,
      duration: 5.2 + (idx % 4) * 1.1,
      size: 16 + (idx % 3) * 6,
      symbol: symbols[idx % symbols.length],
    }));
  }, [theme.floatingSymbols, mode]);

  /**
   * Computes a collision-free, viewport-safe position for the escaping NO button.
   */
  const computeSafeEscapePosition = useCallback(
    (pointerClientX?: number, pointerClientY?: number) => {
      const stageEl = stageRef.current;
      const noEl = noBtnRef.current;
      if (!stageEl || !noEl) return null;

      const stageRect = stageEl.getBoundingClientRect();
      const noRect = noEl.getBoundingClientRect();
      const btnW = Math.max(noRect.width, 108);
      const btnH = Math.max(noRect.height, 48);

      const padX = mode === 'fullscreen' ? 24 : 16;
      const padY = mode === 'fullscreen' ? 28 : 16;

      const minX = padX;
      const maxX = Math.max(minX, stageRect.width - btnW - padX);
      const minY = padY;
      const maxY = Math.max(minY, stageRect.height - btnH - padY);

      const forbiddenZones: RectBox[] = [];

      // Keep clear of the question + emoji + image header
      if (questionZoneRef.current) {
        const qRect = questionZoneRef.current.getBoundingClientRect();
        const margin = mode === 'fullscreen' ? 20 : 12;
        forbiddenZones.push({
          left: qRect.left - stageRect.left - margin,
          top: qRect.top - stageRect.top - margin,
          right: qRect.right - stageRect.left + margin,
          bottom: qRect.bottom - stageRect.top + margin,
        });
      }

      // Keep clear of the YES button with generous padding
      if (yesBtnRef.current) {
        const yRect = yesBtnRef.current.getBoundingClientRect();
        const margin = mode === 'fullscreen' ? 28 : 18;
        forbiddenZones.push({
          left: yRect.left - stageRect.left - margin,
          top: yRect.top - stageRect.top - margin,
          right: yRect.right - stageRect.left + margin,
          bottom: yRect.bottom - stageRect.top + margin,
        });
      }

      const pointerRelX =
        pointerClientX !== undefined ? pointerClientX - stageRect.left : null;
      const pointerRelY =
        pointerClientY !== undefined ? pointerClientY - stageRect.top : null;

      const currentX = hasEscaped
        ? noPos.x
        : noRect.left - stageRect.left;
      const currentY = hasEscaped
        ? noPos.y
        : noRect.top - stageRect.top;

      const minJumpDist = mode === 'fullscreen' ? 120 : 75;
      const pointerClearance = mode === 'fullscreen' ? 130 : 95;

      const validCandidates: { x: number; y: number; score: number }[] = [];
      let bestFallback = { x: minX, y: maxY, score: -Infinity };

      for (let i = 0; i < 64; i++) {
        const cx = minX + Math.random() * (maxX - minX);
        const cy = minY + Math.random() * (maxY - minY);

        const candidateBox: RectBox = {
          left: cx,
          top: cy,
          right: cx + btnW,
          bottom: cy + btnH,
        };

        const overlapsForbidden = forbiddenZones.some((zone) =>
          rectsOverlap(candidateBox, zone),
        );

        const centerX = cx + btnW / 2;
        const centerY = cy + btnH / 2;

        const distFromCurrent = Math.hypot(cx - currentX, cy - currentY);
        const distFromPointer =
          pointerRelX !== null && pointerRelY !== null
            ? Math.hypot(centerX - pointerRelX, centerY - pointerRelY)
            : 200;

        // Track best fallback even on cramped screens (never overlaps YES button)
        const yesZone = forbiddenZones[1];
        const overlapsYes = yesZone ? rectsOverlap(candidateBox, yesZone) : false;
        const fallbackScore =
          (overlapsYes ? -1000 : 0) +
          (overlapsForbidden ? -300 : 200) +
          distFromPointer +
          distFromCurrent * 0.6;

        if (fallbackScore > bestFallback.score) {
          bestFallback = { x: cx, y: cy, score: fallbackScore };
        }

        if (
          !overlapsForbidden &&
          distFromCurrent >= minJumpDist &&
          distFromPointer >= pointerClearance
        ) {
          validCandidates.push({
            x: cx,
            y: cy,
            score: distFromPointer + Math.random() * 80,
          });
        }
      }

      const chosen =
        validCandidates.length > 0
          ? validCandidates[Math.floor(Math.random() * validCandidates.length)]
          : bestFallback;

      const rotate = Math.round((Math.random() - 0.5) * 16);
      return {
        x: Math.max(minX, Math.min(maxX, chosen.x)),
        y: Math.max(minY, Math.min(maxY, chosen.y)),
        rotate,
      };
    },
    [hasEscaped, mode, noPos.x, noPos.y],
  );

  const triggerEscape = useCallback(
    (pointerClientX?: number, pointerClientY?: number) => {
      if (saidYes || revealingYes) return;

      const now = performance.now();
      // Cooldown prevents 60fps mousemove from incrementing attempts multiple times during one jump
      if (now - lastEscapeTsRef.current < 160) return;
      lastEscapeTsRef.current = now;

      const nextPos = computeSafeEscapePosition(pointerClientX, pointerClientY);
      if (!nextPos) return;

      const nextAttempts = attemptsRef.current + 1;
      attemptsRef.current = nextAttempts;

      setHasEscaped(true);
      setNoPos(nextPos);
      setNoAttempts(nextAttempts);
      setFunnyMessage(getProgressiveEscapeMessage(nextAttempts));
      onNoEscape?.(nextAttempts);
    },
    [computeSafeEscapePosition, onNoEscape, revealingYes, saidYes],
  );

  // Desktop cursor proximity detector on the stage container
  const handleStagePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.pointerType === 'touch' || saidYes || revealingYes) return;
      const noEl = noBtnRef.current;
      if (!noEl) return;

      const rect = noEl.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;

      // Distance from pointer to nearest edge of the NO button
      const dx = Math.max(rect.left - e.clientX, 0, e.clientX - rect.right);
      const dy = Math.max(rect.top - e.clientY, 0, e.clientY - rect.bottom);
      const edgeDist = Math.hypot(dx, dy);

      const proximityThreshold = mode === 'fullscreen' ? 78 : 54;
      if (edgeDist < proximityThreshold) {
        triggerEscape(e.clientX, e.clientY);
      } else if (
        Math.hypot(e.clientX - centerX, e.clientY - centerY) <
        Math.max(rect.width, rect.height) * 0.65
      ) {
        triggerEscape(e.clientX, e.clientY);
      }
    },
    [mode, revealingYes, saidYes, triggerEscape],
  );

  // Keep escaped button strictly inside stage bounds if window resizes
  useEffect(() => {
    if (!hasEscaped) return;
    const handleResize = () => {
      const stageEl = stageRef.current;
      const noEl = noBtnRef.current;
      if (!stageEl || !noEl) return;
      const stageRect = stageEl.getBoundingClientRect();
      const noRect = noEl.getBoundingClientRect();
      const pad = mode === 'fullscreen' ? 24 : 16;
      const maxX = Math.max(pad, stageRect.width - noRect.width - pad);
      const maxY = Math.max(pad, stageRect.height - noRect.height - pad);

      setNoPos((prev) => ({
        ...prev,
        x: Math.max(pad, Math.min(maxX, prev.x)),
        y: Math.max(pad, Math.min(maxY, prev.y)),
      }));
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [hasEscaped, mode]);

  const fireCelebrationConfetti = useCallback(() => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const palette = [accentColor, '#FB7185', '#FBBF24', '#FFFFFF', '#F43F5E'];

    confetti({
      particleCount: 75,
      spread: 75,
      origin: { y: 0.6 },
      colors: palette,
    });

    window.setTimeout(() => {
      confetti({
        particleCount: 45,
        angle: 60,
        spread: 58,
        origin: { x: 0.05, y: 0.68 },
        colors: palette,
      });
      confetti({
        particleCount: 45,
        angle: 120,
        spread: 58,
        origin: { x: 0.95, y: 0.68 },
        colors: palette,
      });
    }, 240);
  }, [accentColor]);

  const handleYesInteraction = async () => {
    if (revealingYes || saidYes) return;
    setRevealingYes(true);
    try {
      const fetchedSecret = await onYesClick?.(attemptsRef.current);
      if (typeof fetchedSecret === 'string' && fetchedSecret.trim().length > 0) {
        setRevealedSecret(fetchedSecret);
      }
      setSaidYes(true);
      fireCelebrationConfetti();
    } finally {
      setRevealingYes(false);
    }
  };

  const handleReplay = () => {
    attemptsRef.current = 0;
    setNoAttempts(0);
    setHasEscaped(false);
    setNoPos({ x: 0, y: 0, rotate: 0 });
    setFunnyMessage('');
    setSaidYes(false);
  };

  // Gentle growth of YES button as receiver keeps chasing NO
  const yesScale = Math.min(1 + noAttempts * 0.025, 1.16);

  const stageStyle: React.CSSProperties = {
    backgroundImage: `radial-gradient(circle at 20% 18%, ${bgColorFrom}, transparent 60%), linear-gradient(145deg, ${bgColorFrom} 0%, ${bgColorTo} 100%)`,
  };

  const isFullscreen = mode === 'fullscreen';

  return (
    <div
      ref={stageRef}
      onPointerMove={handleStagePointerMove}
      style={stageStyle}
      className={`relative overflow-hidden select-none flex flex-col items-center justify-center ${
        isFullscreen
          ? 'min-h-dvh w-full px-5 py-10'
          : 'min-h-[470px] sm:min-h-[510px] w-full rounded-2xl border border-[#EFE6E2] px-5 py-8'
      }`}
    >
      {/* Subtle floating decorative ambient symbols */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        {floatingParticles.map((p) => (
          <span
            key={p.id}
            style={{
              left: `${p.leftPct}%`,
              bottom: '-28px',
              fontSize: `${p.size}px`,
              animationDelay: `${p.delay}s`,
              animationDuration: `${p.duration}s`,
            }}
            className="animate-float-drift absolute opacity-0"
          >
            {p.symbol}
          </span>
        ))}
      </div>

      <AnimatePresence mode="wait">
        {!saidYes ? (
          <motion.div
            key="question-view"
            initial={{ opacity: 0, y: 14, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.92, y: -18 }}
            transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
            className={`relative z-10 w-full flex flex-col items-center text-center ${
              isFullscreen ? 'max-w-xl' : 'max-w-md'
            }`}
          >
            <div
              ref={questionZoneRef}
              className={`w-full backdrop-blur-xl border rounded-3xl shadow-[0_24px_60px_-24px_rgba(27,20,24,0.16)] ${
                theme.cardBgClass
              } ${isFullscreen ? 'px-7 py-9 sm:px-12 sm:py-12' : 'px-6 py-7'}`}
            >
              {/* Optional photo or GIF */}
              {mediaUrl && !imgError && (
                <div className="mb-6 overflow-hidden rounded-2xl border border-black/5 aspect-[16/10] max-h-56 mx-auto bg-black/5">
                  <img
                    src={mediaUrl}
                    alt="Invitation artwork"
                    referrerPolicy="no-referrer"
                    onError={() => setImgError(true)}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              {/* Hero Emoji */}
              {emoji && (
                <motion.div
                  animate={{ y: [0, -6, 0] }}
                  transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
                  className={isFullscreen ? 'text-5xl sm:text-6xl mb-4' : 'text-4xl mb-3'}
                >
                  {emoji}
                </motion.div>
              )}

              {/* Optional sender attribution */}
              {senderName && senderName.trim() !== '' && (
                <p
                  className={`text-xs sm:text-sm font-medium tracking-wide mb-2.5 ${theme.textSecondaryClass}`}
                >
                  A question from {senderName}
                </p>
              )}

              {/* Main Question */}
              <h1
                className={`font-display font-bold tracking-tight [text-wrap:balance] ${
                  theme.textPrimaryClass
                } ${
                  isFullscreen
                    ? 'text-3xl sm:text-5xl leading-[1.14]'
                    : 'text-2xl sm:text-3xl leading-[1.18]'
                }`}
              >
                {question || 'Do you love me?'}
              </h1>

              {/* Funny rotating quip message */}
              <div className="min-h-[32px] mt-4 flex items-center justify-center">
                <AnimatePresence mode="wait">
                  {funnyMessage ? (
                    <motion.p
                      key={`${funnyMessage}-${noAttempts}`}
                      initial={{ opacity: 0, y: 6, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.18 }}
                      className={`text-sm sm:text-base font-semibold ${theme.textSecondaryClass}`}
                    >
                      {funnyMessage}
                    </motion.p>
                  ) : (
                    <p className={`text-xs sm:text-sm opacity-75 ${theme.textSecondaryClass}`}>
                      Choose carefully…
                    </p>
                  )}
                </AnimatePresence>
              </div>
            </div>

            {/* Action Buttons Row (YES anchored cleanly, NO starts side-by-side then escapes anywhere in stage) */}
            <div className="mt-7 flex items-center justify-center gap-4 min-h-[60px]">
              <motion.button
                ref={yesBtnRef}
                type="button"
                disabled={revealingYes}
                onClick={handleYesInteraction}
                animate={{ scale: yesScale }}
                whileHover={{ scale: yesScale + 0.04 }}
                whileTap={{ scale: yesScale - 0.04 }}
                transition={{ type: 'spring', stiffness: 420, damping: 22 }}
                style={{ backgroundColor: accentColor }}
                className="relative z-20 inline-flex items-center justify-center gap-2 rounded-2xl px-7 py-3.5 text-base sm:text-lg font-semibold text-white shadow-[0_14px_30px_-10px_rgba(225,29,72,0.48)] hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-rose-500 cursor-pointer whitespace-nowrap min-h-[48px] disabled:opacity-75"
              >
                {revealingYes ? (
                  <span>Opening surprise...</span>
                ) : (
                  <span>{yesText || 'YES ❤️'}</span>
                )}
              </motion.button>

              {/* Inline initial NO button before first escape */}
              {!hasEscaped && (
                <button
                  ref={noBtnRef}
                  type="button"
                  onMouseEnter={(e) => triggerEscape(e.clientX, e.clientY)}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    triggerEscape(e.clientX, e.clientY);
                  }}
                  onTouchStart={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    const touch = e.touches[0];
                    triggerEscape(touch?.clientX, touch?.clientY);
                  }}
                  onFocus={() => triggerEscape()}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    triggerEscape(e.clientX, e.clientY);
                  }}
                  className={`inline-flex items-center justify-center rounded-2xl border px-6 py-3.5 text-base sm:text-lg font-semibold shadow-sm transition-colors cursor-pointer whitespace-nowrap min-h-[48px] ${theme.noButtonClass}`}
                >
                  {noText || 'NO 💀'}
                </button>
              )}
            </div>

            {noAttempts > 0 && (
              <p
                className={`mt-4 text-xs font-medium tabular-nums opacity-70 ${theme.textSecondaryClass}`}
              >
                NO escaped {noAttempts} {noAttempts === 1 ? 'time' : 'times'}
              </p>
            )}
          </motion.div>
        ) : (
          /* Celebration & Secret Surprise Reveal Screen */
          <motion.div
            key="celebration-view"
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className={`relative z-20 w-full ${
              isFullscreen ? 'max-w-xl' : 'max-w-md'
            }`}
          >
            <div
              className={`backdrop-blur-xl border rounded-3xl shadow-[0_28px_70px_-24px_rgba(27,20,24,0.22)] text-center ${
                theme.cardBgClass
              } ${isFullscreen ? 'px-7 py-9 sm:px-11 sm:py-11' : 'px-6 py-7'}`}
            >
              <motion.div
                initial={{ scale: 0, rotate: -25 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{
                  type: 'spring',
                  stiffness: 340,
                  damping: 18,
                  delay: 0.1,
                }}
                style={{ backgroundColor: accentColor }}
                className="w-16 h-16 rounded-full mx-auto mb-5 flex items-center justify-center text-white shadow-lg"
              >
                <Heart className="w-8 h-8 fill-current" />
              </motion.div>

              <h2
                className={`font-display font-bold tracking-tight [text-wrap:balance] mb-4 ${
                  theme.textPrimaryClass
                } ${isFullscreen ? 'text-3xl sm:text-4xl' : 'text-2xl'}`}
              >
                {celebrationHeadline || 'OMG! I knew you would say YES! ❤️'}
              </h2>

              {mediaUrl && !imgError && (
                <div className="mb-5 overflow-hidden rounded-2xl border border-black/5 aspect-[16/10] max-h-48 mx-auto">
                  <img
                    src={mediaUrl}
                    alt="Celebration memory"
                    referrerPolicy="no-referrer"
                    onError={() => setImgError(true)}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              {/* Secret Message Reveal Card */}
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.22, duration: 0.35 }}
                className={`rounded-2xl border p-5 sm:p-6 text-left ${
                  theme.isDark
                    ? 'bg-white/8 border-white/15 text-rose-50'
                    : 'bg-white/90 border-black/8 text-[#1B1418]'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider opacity-65 mb-3">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Secret Message Unlocked</span>
                </div>
                <p className="text-sm sm:text-base leading-relaxed whitespace-pre-line">
                  {revealedSecret || 'You just made my entire day! ❤️'}
                </p>
                {senderName && senderName.trim() !== '' && (
                  <p className="mt-4 pt-3 border-t border-current/10 text-sm font-display italic opacity-85">
                    — {senderName}
                  </p>
                )}
              </motion.div>

              {noAttempts > 0 && (
                <p
                  className={`mt-4 text-xs font-medium opacity-75 ${theme.textSecondaryClass}`}
                >
                  After dodging NO {noAttempts}{' '}
                  {noAttempts === 1 ? 'time' : 'times'}, destiny still won.
                </p>
              )}

              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                {allowReplay && (
                  <button
                    type="button"
                    onClick={handleReplay}
                    className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${theme.noButtonClass}`}
                  >
                    <RotateCcw className="w-4 h-4" />
                    Replay Demo
                  </button>
                )}
                {onSecondaryAction && secondaryActionLabel && (
                  <button
                    type="button"
                    onClick={onSecondaryAction}
                    style={{ backgroundColor: accentColor }}
                    className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:brightness-105 transition-all cursor-pointer whitespace-nowrap"
                  >
                    {secondaryActionLabel}
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Escaping NO Button Layer (rendered smoothly with compositor transform across the entire stage) */}
      {hasEscaped && !saidYes && (
        <motion.button
          ref={noBtnRef}
          type="button"
          initial={false}
          animate={{
            x: noPos.x,
            y: noPos.y,
            rotate: noPos.rotate,
          }}
          transition={{
            type: 'spring',
            stiffness: 480,
            damping: 26,
            mass: 0.65,
          }}
          onMouseEnter={(e) => triggerEscape(e.clientX, e.clientY)}
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            triggerEscape(e.clientX, e.clientY);
          }}
          onTouchStart={(e) => {
            e.preventDefault();
            e.stopPropagation();
            const touch = e.touches[0];
            triggerEscape(touch?.clientX, touch?.clientY);
          }}
          onFocus={() => triggerEscape()}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            triggerEscape(e.clientX, e.clientY);
          }}
          style={{ left: 0, top: 0 }}
          className={`absolute z-30 inline-flex items-center justify-center rounded-2xl border px-6 py-3.5 text-base sm:text-lg font-semibold shadow-md cursor-pointer whitespace-nowrap min-h-[48px] touch-none ${theme.noButtonClass}`}
        >
          {noText || 'NO 💀'}
        </motion.button>
      )}
    </div>
  );
}

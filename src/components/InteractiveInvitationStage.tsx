import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import confetti from 'canvas-confetti';
import { Heart, RotateCcw, Sparkles } from 'lucide-react';
import {
  getProgressiveEscapeMessage,
  getThemePreset,
} from '../data/presets';
import { getContrastTextColor, ThemeId } from '../types/invitation';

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

/**
 * Shortest angular distance in radians between two angles in [-PI, PI].
 */
function angularDiff(a: number, b: number): number {
  let diff = Math.abs(a - b) % (Math.PI * 2);
  if (diff > Math.PI) diff = Math.PI * 2 - diff;
  return diff;
}

interface FloatingParticle {
  id: number;
  leftPct: number;
  delay: number;
  duration: number;
  size: number;
  symbol: string;
}

interface MovementMemory {
  recentPositions: { x: number; y: number }[];
  lastAngle: number | null;
  lastSector: string | null;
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
  const isMonochrome = themeId === 'monochrome' || Boolean(theme.disableAnimations);
  const yesTextColor = useMemo(
    () => getContrastTextColor(accentColor),
    [accentColor],
  );

  const stageRef = useRef<HTMLDivElement>(null);
  const dedicatedArenaRef = useRef<HTMLDivElement>(null);
  const questionZoneRef = useRef<HTMLDivElement>(null);
  const yesBtnRef = useRef<HTMLButtonElement>(null);
  const noBtnRef = useRef<HTMLButtonElement>(null);

  const [stageSize, setStageSize] = useState<{ width: number; height: number }>({
    width: typeof window !== 'undefined' ? window.innerWidth : 1024,
    height: typeof window !== 'undefined' ? window.innerHeight : 768,
  });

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
  const movementMemoryRef = useRef<MovementMemory>({
    recentPositions: [],
    lastAngle: null,
    lastSector: null,
  });

  // Track container dimensions for intelligent portrait/landscape mobile & desktop layout
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setStageSize({ width: rect.width, height: rect.height });
      }
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const isFullscreen = mode === 'fullscreen';
  const isCompactLandscape =
    isFullscreen && stageSize.height < 540 && stageSize.width > stageSize.height;
  const isCompactPortrait =
    (isFullscreen && stageSize.width < 680 && stageSize.height >= stageSize.width) ||
    (!isFullscreen && stageSize.width < 480);
  const useDedicatedArena = isCompactPortrait || isCompactLandscape;

  // Reset image error state when mediaUrl changes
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
    if (isMonochrome || theme.floatingSymbols.length === 0) return [];
    const symbols = theme.floatingSymbols;
    return Array.from({ length: isFullscreen ? 14 : 8 }, (_, idx) => ({
      id: idx,
      leftPct: 6 + ((idx * 17) % 88),
      delay: (idx * 0.65) % 4.5,
      duration: 5.2 + (idx % 4) * 1.1,
      size: 16 + (idx % 3) * 6,
      symbol: symbols[idx % symbols.length],
    }));
  }, [isMonochrome, theme.floatingSymbols, isFullscreen]);

  /**
   * Anti-loop, multi-directional safe placement engine.
   * Uses stratified sector sampling + direction/history penalties so the NO button
   * never repeats predictable up/down or back-and-forth paths and never leaves bounds.
   */
  const computeSafeEscapePosition = useCallback(
    (pointerClientX?: number, pointerClientY?: number) => {
      const arenaEl =
        useDedicatedArena && dedicatedArenaRef.current
          ? dedicatedArenaRef.current
          : stageRef.current;
      const noEl = noBtnRef.current;
      if (!arenaEl || !noEl) return null;

      const arenaRect = arenaEl.getBoundingClientRect();
      const noRect = noEl.getBoundingClientRect();
      const btnW = Math.min(Math.max(noRect.width, 96), arenaRect.width - 20);
      const btnH = Math.min(Math.max(noRect.height, 44), arenaRect.height - 20);

      const padX = useDedicatedArena ? 10 : isFullscreen ? 24 : 14;
      const padY = useDedicatedArena ? 10 : isFullscreen ? 24 : 14;

      const minX = padX;
      const maxX = Math.max(minX, arenaRect.width - btnW - padX);
      const minY = padY;
      const maxY = Math.max(minY, arenaRect.height - btnH - padY);

      const spanX = Math.max(1, maxX - minX);
      const spanY = Math.max(1, maxY - minY);

      // Build collision-free forbidden zones (relative to arenaEl)
      const forbiddenZones: RectBox[] = [];
      if (!useDedicatedArena) {
        if (questionZoneRef.current) {
          const qRect = questionZoneRef.current.getBoundingClientRect();
          const margin = isFullscreen ? 18 : 10;
          forbiddenZones.push({
            left: qRect.left - arenaRect.left - margin,
            top: qRect.top - arenaRect.top - margin,
            right: qRect.right - arenaRect.left + margin,
            bottom: qRect.bottom - arenaRect.top + margin,
          });
        }
        if (yesBtnRef.current) {
          const yRect = yesBtnRef.current.getBoundingClientRect();
          const margin = isFullscreen ? 26 : 16;
          forbiddenZones.push({
            left: yRect.left - arenaRect.left - margin,
            top: yRect.top - arenaRect.top - margin,
            right: yRect.right - arenaRect.left + margin,
            bottom: yRect.bottom - arenaRect.top + margin,
          });
        }
      }

      const pointerRelX =
        pointerClientX !== undefined ? pointerClientX - arenaRect.left : null;
      const pointerRelY =
        pointerClientY !== undefined ? pointerClientY - arenaRect.top : null;

      const currentX = hasEscaped
        ? noPos.x
        : Math.max(minX, Math.min(maxX, noRect.left - arenaRect.left));
      const currentY = hasEscaped
        ? noPos.y
        : Math.max(minY, Math.min(maxY, noRect.top - arenaRect.top));

      const cols = arenaRect.width >= 520 ? 4 : 3;
      const rows = arenaRect.height >= 420 ? 4 : 3;

      const rawCandidates: { x: number; y: number; sector: string }[] = [];

      // 1. Stratified grid candidates: guarantees coverage across corners, sides, diagonals, top & bottom
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          for (let sample = 0; sample < 2; sample++) {
            const cellX0 = minX + (c / cols) * spanX;
            const cellX1 = minX + ((c + 1) / cols) * spanX;
            const cellY0 = minY + (r / rows) * spanY;
            const cellY1 = minY + ((r + 1) / rows) * spanY;

            const cx = cellX0 + Math.random() * Math.max(1, cellX1 - cellX0);
            const cy = cellY0 + Math.random() * Math.max(1, cellY1 - cellY0);
            rawCandidates.push({ x: cx, y: cy, sector: `${c}:${r}` });
          }
        }
      }

      // 2. Pure uniform random candidates for extra organic unpredictability
      for (let i = 0; i < 24; i++) {
        const cx = minX + Math.random() * spanX;
        const cy = minY + Math.random() * spanY;
        const col = Math.min(cols - 1, Math.floor(((cx - minX) / spanX) * cols));
        const row = Math.min(rows - 1, Math.floor(((cy - minY) / spanY) * rows));
        rawCandidates.push({ x: cx, y: cy, sector: `${col}:${row}` });
      }

      const memory = movementMemoryRef.current;
      const diag = Math.hypot(spanX, spanY);
      const minJumpDist = Math.max(58, Math.min(130, diag * 0.24));
      const pointerClearance = useDedicatedArena
        ? 85
        : isFullscreen
          ? 125
          : 90;

      interface ScoredCandidate {
        x: number;
        y: number;
        sector: string;
        angle: number;
        score: number;
      }

      const validScored: ScoredCandidate[] = [];
      let bestFallback: ScoredCandidate = {
        x: minX,
        y: maxY,
        sector: '0:0',
        angle: 0,
        score: -Infinity,
      };

      for (const cand of rawCandidates) {
        const cx = Math.max(minX, Math.min(maxX, cand.x));
        const cy = Math.max(minY, Math.min(maxY, cand.y));

        const candBox: RectBox = {
          left: cx,
          top: cy,
          right: cx + btnW,
          bottom: cy + btnH,
        };

        const overlapsForbidden = forbiddenZones.some((zone) =>
          rectsOverlap(candBox, zone),
        );

        const dx = cx - currentX;
        const dy = cy - currentY;
        const distFromCurrent = Math.hypot(dx, dy);
        const angle = Math.atan2(dy, dx);

        const centerX = cx + btnW / 2;
        const centerY = cy + btnH / 2;
        const distFromPointer =
          pointerRelX !== null && pointerRelY !== null
            ? Math.hypot(centerX - pointerRelX, centerY - pointerRelY)
            : 220;

        // History anti-repeat score: penalize landing near any of the last 4 spots
        let historyPenalty = 0;
        for (let idx = 0; idx < memory.recentPositions.length; idx++) {
          const prev = memory.recentPositions[idx];
          const dPrev = Math.hypot(cx - prev.x, cy - prev.y);
          const recencyWeight = idx === memory.recentPositions.length - 1 ? 1.5 : 0.85;
          if (dPrev < Math.max(70, diag * 0.18)) {
            historyPenalty += 190 * recencyWeight;
          }
        }

        // Sector repeat penalty
        const sectorPenalty = memory.lastSector === cand.sector ? 140 : 0;

        // Direction anti-loop score: heavily penalize BOTH same direction AND 180° reverse ping-pong!
        let directionBonus = 0;
        if (memory.lastAngle !== null && distFromCurrent > 10) {
          const sameDirDiff = angularDiff(angle, memory.lastAngle);
          const reverseAngle =
            memory.lastAngle > 0
              ? memory.lastAngle - Math.PI
              : memory.lastAngle + Math.PI;
          const reverseDirDiff = angularDiff(angle, reverseAngle);

          if (reverseDirDiff < 0.55) {
            // Directly reversing (e.g. up -> down -> up -> down)
            directionBonus -= 260;
          } else if (sameDirDiff < 0.42) {
            // Repeating exact same axis
            directionBonus -= 110;
          } else if (sameDirDiff >= 0.7 && reverseDirDiff >= 0.7) {
            // Crisp diagonal, perpendicular, or sideways turn!
            directionBonus += 150;
          }
        }

        // Encourage both horizontal and vertical travel variety
        const horizontalTravelBonus =
          Math.abs(dx) > Math.max(45, spanX * 0.22) ? 75 : 0;

        // Vary jump distance naturally (medium hops + dramatic far leaps)
        const distanceScore = Math.min(distFromCurrent, diag * 0.75) * 0.45;
        const randomJitter = Math.random() * 145;

        const totalScore =
          distanceScore +
          Math.min(distFromPointer, 260) * 0.55 +
          directionBonus +
          horizontalTravelBonus -
          historyPenalty -
          sectorPenalty +
          randomJitter;

        // Track collision-free fallback even in tight containers
        const fallbackScore =
          (overlapsForbidden ? -2000 : 0) +
          distFromPointer * 0.7 +
          distFromCurrent * 0.6 -
          historyPenalty * 0.5;
        if (fallbackScore > bestFallback.score) {
          bestFallback = {
            x: cx,
            y: cy,
            sector: cand.sector,
            angle,
            score: fallbackScore,
          };
        }

        if (
          !overlapsForbidden &&
          distFromCurrent >= minJumpDist &&
          distFromPointer >= pointerClearance
        ) {
          validScored.push({
            x: cx,
            y: cy,
            sector: cand.sector,
            angle,
            score: totalScore,
          });
        }
      }

      let chosen: ScoredCandidate;
      if (validScored.length > 0) {
        validScored.sort((a, b) => b.score - a.score);
        // Pick randomly from top 6 high-diversity candidates so it's never deterministic
        const poolSize = Math.min(6, validScored.length);
        chosen = validScored[Math.floor(Math.random() * poolSize)];
      } else {
        chosen = bestFallback;
      }

      // Record movement memory for anti-looping on the next escape
      memory.recentPositions = [
        ...memory.recentPositions.slice(-3),
        { x: chosen.x, y: chosen.y },
      ];
      memory.lastAngle = chosen.angle;
      memory.lastSector = chosen.sector;

      const rotate = isMonochrome ? 0 : Math.round((Math.random() - 0.5) * 14);
      return {
        x: Math.max(minX, Math.min(maxX, chosen.x)),
        y: Math.max(minY, Math.min(maxY, chosen.y)),
        rotate,
      };
    },
    [hasEscaped, isFullscreen, isMonochrome, noPos.x, noPos.y, useDedicatedArena],
  );

  const triggerEscape = useCallback(
    (pointerClientX?: number, pointerClientY?: number) => {
      if (saidYes || revealingYes) return;

      const now = performance.now();
      if (now - lastEscapeTsRef.current < 150) return;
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

  // Desktop cursor proximity detector
  const handleStagePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.pointerType === 'touch' || saidYes || revealingYes) return;
      const noEl = noBtnRef.current;
      if (!noEl) return;

      const rect = noEl.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;

      const dx = Math.max(rect.left - e.clientX, 0, e.clientX - rect.right);
      const dy = Math.max(rect.top - e.clientY, 0, e.clientY - rect.bottom);
      const edgeDist = Math.hypot(dx, dy);

      const proximityThreshold = isFullscreen ? 76 : 52;
      if (
        edgeDist < proximityThreshold ||
        Math.hypot(e.clientX - centerX, e.clientY - centerY) <
          Math.max(rect.width, rect.height) * 0.65
      ) {
        triggerEscape(e.clientX, e.clientY);
      }
    },
    [isFullscreen, revealingYes, saidYes, triggerEscape],
  );

  // Clamp NO button strictly inside the active movement arena on resize or orientation change
  useEffect(() => {
    if (!hasEscaped) return;
    const arenaEl =
      useDedicatedArena && dedicatedArenaRef.current
        ? dedicatedArenaRef.current
        : stageRef.current;
    const noEl = noBtnRef.current;
    if (!arenaEl || !noEl) return;

    const arenaRect = arenaEl.getBoundingClientRect();
    const noRect = noEl.getBoundingClientRect();
    const pad = useDedicatedArena ? 10 : isFullscreen ? 24 : 14;
    const maxX = Math.max(pad, arenaRect.width - noRect.width - pad);
    const maxY = Math.max(pad, arenaRect.height - noRect.height - pad);

    setNoPos((prev) => ({
      ...prev,
      x: Math.max(pad, Math.min(maxX, prev.x)),
      y: Math.max(pad, Math.min(maxY, prev.y)),
    }));
  }, [hasEscaped, isFullscreen, stageSize.height, stageSize.width, useDedicatedArena]);

  const fireCelebrationConfetti = useCallback(() => {
    if (isMonochrome) return;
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
  }, [accentColor, isMonochrome]);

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
    movementMemoryRef.current = {
      recentPositions: [],
      lastAngle: null,
      lastSector: null,
    };
    setNoAttempts(0);
    setHasEscaped(false);
    setNoPos({ x: 0, y: 0, rotate: 0 });
    setFunnyMessage('');
    setSaidYes(false);
  };

  const yesScale = isMonochrome ? 1 : Math.min(1 + noAttempts * 0.025, 1.15);

  const stageStyle: React.CSSProperties = isMonochrome
    ? {
        backgroundColor: bgColorFrom,
        backgroundImage: `linear-gradient(180deg, ${bgColorFrom} 0%, ${bgColorTo} 100%)`,
      }
    : {
        backgroundImage: `radial-gradient(circle at 20% 18%, ${bgColorFrom}, transparent 60%), linear-gradient(145deg, ${bgColorFrom} 0%, ${bgColorTo} 100%)`,
      };

  const noButtonEventHandlers = {
    onMouseEnter: (e: React.MouseEvent<HTMLButtonElement>) =>
      triggerEscape(e.clientX, e.clientY),
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.stopPropagation();
      triggerEscape(e.clientX, e.clientY);
    },
    onTouchStart: (e: React.TouchEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.stopPropagation();
      const touch = e.touches[0];
      triggerEscape(touch?.clientX, touch?.clientY);
    },
    onFocus: () => triggerEscape(),
    onClick: (e: React.MouseEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.stopPropagation();
      triggerEscape(e.clientX, e.clientY);
    },
  };

  const renderEscapingNoButton = () => {
    if (!hasEscaped || saidYes) return null;

    if (isMonochrome) {
      return (
        <button
          ref={noBtnRef}
          type="button"
          {...noButtonEventHandlers}
          style={{
            left: 0,
            top: 0,
            transform: `translate3d(${noPos.x}px, ${noPos.y}px, 0)`,
          }}
          className={`absolute z-30 inline-flex items-center justify-center rounded-2xl border px-6 py-3 text-base font-semibold cursor-pointer whitespace-nowrap min-h-[46px] touch-none ${theme.noButtonClass}`}
        >
          {noText || 'NO'}
        </button>
      );
    }

    return (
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
          stiffness: 390,
          damping: 25,
          mass: 0.72,
        }}
        {...noButtonEventHandlers}
        style={{ left: 0, top: 0 }}
        className={`absolute z-30 inline-flex items-center justify-center rounded-2xl border px-6 py-3 sm:py-3.5 text-base sm:text-lg font-semibold shadow-md cursor-pointer whitespace-nowrap min-h-[46px] touch-none ${theme.noButtonClass}`}
      >
        {noText || 'NO 💀'}
      </motion.button>
    );
  };

  const renderYesButton = (compact = false) => {
    const baseClasses = `relative z-20 inline-flex items-center justify-center gap-2 rounded-2xl font-semibold cursor-pointer whitespace-nowrap disabled:opacity-75 ${
      compact
        ? 'px-6 py-3 text-base min-h-[46px]'
        : 'px-7 py-3.5 text-base sm:text-lg min-h-[48px]'
    } ${
      isMonochrome
        ? 'border border-neutral-500 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white'
        : 'shadow-[0_14px_30px_-10px_rgba(225,29,72,0.48)] hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-rose-500'
    }`;

    if (isMonochrome) {
      return (
        <button
          ref={yesBtnRef}
          type="button"
          disabled={revealingYes}
          onClick={handleYesInteraction}
          style={{ backgroundColor: accentColor, color: yesTextColor }}
          className={baseClasses}
        >
          <span>{revealingYes ? 'Opening surprise...' : yesText || 'YES'}</span>
        </button>
      );
    }

    return (
      <motion.button
        ref={yesBtnRef}
        type="button"
        disabled={revealingYes}
        onClick={handleYesInteraction}
        animate={{ scale: yesScale }}
        whileHover={{ scale: yesScale + 0.04 }}
        whileTap={{ scale: yesScale - 0.04 }}
        transition={{ type: 'spring', stiffness: 420, damping: 22 }}
        style={{ backgroundColor: accentColor, color: yesTextColor }}
        className={baseClasses}
      >
        <span>{revealingYes ? 'Opening surprise...' : yesText || 'YES ❤️'}</span>
      </motion.button>
    );
  };

  const renderQuestionCard = (compact: boolean) => (
    <div
      ref={questionZoneRef}
      className={`w-full border rounded-3xl ${theme.cardBgClass} ${
        isMonochrome
          ? ''
          : 'backdrop-blur-xl shadow-[0_24px_60px_-24px_rgba(27,20,24,0.16)]'
      } ${
        compact
          ? 'px-5 py-4 sm:px-6 sm:py-5'
          : isFullscreen
            ? 'px-7 py-9 sm:px-12 sm:py-11'
            : 'px-6 py-7'
      }`}
    >
      {/* Optional photo or GIF (intelligently compact on mobile so NO arena stays roomy!) */}
      {mediaUrl && !imgError && (
        <div
          className={`overflow-hidden rounded-2xl border border-black/10 mx-auto bg-black/5 ${
            compact
              ? isCompactLandscape
                ? 'mb-2.5 max-h-20 aspect-[16/9]'
                : 'mb-3 max-h-28 aspect-[16/10]'
              : 'mb-5 max-h-52 aspect-[16/10]'
          }`}
        >
          <img
            src={mediaUrl}
            alt="Invitation artwork"
            referrerPolicy="no-referrer"
            loading="eager"
            onError={() => setImgError(true)}
            className={`w-full h-full object-cover ${
              isMonochrome ? 'grayscale contrast-110' : ''
            }`}
          />
        </div>
      )}

      {/* Hero Emoji */}
      {emoji &&
        (isMonochrome ? (
          <div
            className={`${
              compact ? 'text-2xl mb-1.5' : isFullscreen ? 'text-5xl mb-3' : 'text-4xl mb-2.5'
            } grayscale`}
          >
            {emoji}
          </div>
        ) : (
          <motion.div
            animate={{ y: [0, -6, 0] }}
            transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
            className={
              compact
                ? 'text-3xl mb-1.5'
                : isFullscreen
                  ? 'text-5xl sm:text-6xl mb-4'
                  : 'text-4xl mb-3'
            }
          >
            {emoji}
          </motion.div>
        ))}

      {/* Optional sender attribution */}
      {senderName && senderName.trim() !== '' && (
        <p
          className={`text-xs font-medium tracking-wide ${
            compact ? 'mb-1' : 'mb-2'
          } ${theme.textSecondaryClass}`}
        >
          A question from {senderName}
        </p>
      )}

      {/* Main Question */}
      <h1
        className={`font-display font-bold tracking-tight [text-wrap:balance] ${
          theme.textPrimaryClass
        } ${
          compact
            ? isCompactLandscape
              ? 'text-xl leading-snug'
              : 'text-2xl leading-[1.18]'
            : isFullscreen
              ? 'text-3xl sm:text-5xl leading-[1.14]'
              : 'text-2xl sm:text-3xl leading-[1.18]'
        }`}
      >
        {question || 'Do you love me?'}
      </h1>

      {/* Funny rotating quip message */}
      <div
        className={`flex items-center justify-center ${
          compact ? 'min-h-[24px] mt-2' : 'min-h-[32px] mt-4'
        }`}
      >
        {isMonochrome ? (
          <p
            className={`text-xs sm:text-sm font-semibold ${theme.textSecondaryClass}`}
          >
            {funnyMessage || 'Choose carefully.'}
          </p>
        ) : (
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
              <p
                className={`text-xs sm:text-sm opacity-75 ${theme.textSecondaryClass}`}
              >
                Choose carefully…
              </p>
            )}
          </AnimatePresence>
        )}
      </div>
    </div>
  );

  const renderCelebrationCard = () => {
    const content = (
      <div
        className={`border rounded-3xl text-center ${theme.cardBgClass} ${
          isMonochrome
            ? ''
            : 'backdrop-blur-xl shadow-[0_28px_70px_-24px_rgba(27,20,24,0.22)]'
        } ${isFullscreen ? 'px-7 py-8 sm:px-11 sm:py-11' : 'px-6 py-7'}`}
      >
        {isMonochrome ? (
          <div
            style={{ backgroundColor: accentColor, color: yesTextColor }}
            className="w-14 h-14 rounded-full mx-auto mb-5 flex items-center justify-center border border-neutral-500"
          >
            <Heart className="w-7 h-7 fill-current" />
          </div>
        ) : (
          <motion.div
            initial={{ scale: 0, rotate: -25 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{
              type: 'spring',
              stiffness: 340,
              damping: 18,
              delay: 0.1,
            }}
            style={{ backgroundColor: accentColor, color: yesTextColor }}
            className="w-16 h-16 rounded-full mx-auto mb-5 flex items-center justify-center shadow-lg"
          >
            <Heart className="w-8 h-8 fill-current" />
          </motion.div>
        )}

        <h2
          className={`font-display font-bold tracking-tight [text-wrap:balance] mb-4 ${
            theme.textPrimaryClass
          } ${isFullscreen ? 'text-2xl sm:text-4xl' : 'text-2xl'}`}
        >
          {celebrationHeadline || 'OMG! I knew you would say YES! ❤️'}
        </h2>

        {mediaUrl && !imgError && (
          <div className="mb-5 overflow-hidden rounded-2xl border border-black/10 aspect-[16/10] max-h-44 mx-auto">
            <img
              src={mediaUrl}
              alt="Celebration memory"
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className={`w-full h-full object-cover ${
                isMonochrome ? 'grayscale contrast-110' : ''
              }`}
            />
          </div>
        )}

        <div
          className={`rounded-2xl border p-5 sm:p-6 text-left ${
            isMonochrome
              ? 'bg-black border-neutral-700 text-neutral-100'
              : theme.isDark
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
            <p className="mt-4 pt-3 border-t border-current/15 text-sm font-display italic opacity-85">
              — {senderName}
            </p>
          )}
        </div>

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
              className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold cursor-pointer whitespace-nowrap ${theme.noButtonClass}`}
            >
              <RotateCcw className="w-4 h-4" />
              Replay Demo
            </button>
          )}
          {onSecondaryAction && secondaryActionLabel && (
            <button
              type="button"
              onClick={onSecondaryAction}
              style={{ backgroundColor: accentColor, color: yesTextColor }}
              className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold cursor-pointer whitespace-nowrap"
            >
              {secondaryActionLabel}
            </button>
          )}
        </div>
      </div>
    );

    if (isMonochrome) {
      return (
        <div
          className={`relative z-20 w-full ${
            isFullscreen ? 'max-w-xl' : 'max-w-md'
          }`}
        >
          {content}
        </div>
      );
    }

    return (
      <motion.div
        key="celebration-view"
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        className={`relative z-20 w-full ${
          isFullscreen ? 'max-w-xl' : 'max-w-md'
        }`}
      >
        {content}
      </motion.div>
    );
  };

  return (
    <div
      ref={stageRef}
      onPointerMove={handleStagePointerMove}
      style={stageStyle}
      className={`relative overflow-hidden select-none flex flex-col items-center justify-center ${
        isFullscreen
          ? useDedicatedArena && !saidYes
            ? 'h-dvh w-full p-4'
            : 'min-h-dvh w-full px-5 py-10'
          : useDedicatedArena && !saidYes
            ? 'h-[530px] w-full rounded-2xl border border-[#EFE6E2] p-4'
            : 'min-h-[480px] sm:min-h-[520px] w-full rounded-2xl border border-[#EFE6E2] px-5 py-8'
      }`}
    >
      {/* Floating ambient particles (strictly omitted in Monochrome theme) */}
      {!isMonochrome && floatingParticles.length > 0 && (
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
      )}

      {saidYes ? (
        renderCelebrationCard()
      ) : useDedicatedArena ? (
        /* Dedicated Mobile Portrait / Mobile Landscape Two-Zone Layout */
        <div
          className={`relative z-10 w-full h-full ${
            isCompactLandscape
              ? 'grid grid-cols-12 gap-4 items-stretch max-w-4xl mx-auto'
              : 'flex flex-col justify-between gap-3 max-w-md mx-auto'
          }`}
        >
          {/* Fixed Compact Question & YES Zone */}
          <div
            className={`${
              isCompactLandscape
                ? 'col-span-6 flex flex-col justify-center items-center text-center'
                : 'shrink-0 flex flex-col items-center text-center'
            }`}
          >
            {renderQuestionCard(true)}
            <div className="mt-3 flex flex-wrap items-center justify-center gap-3">
              {renderYesButton(true)}
              {noAttempts > 0 && (
                <span
                  className={`text-xs font-medium tabular-nums opacity-75 ${theme.textSecondaryClass}`}
                >
                  NO escaped {noAttempts}×
                </span>
              )}
            </div>
          </div>

          {/* Dedicated Unobstructed NO Movement Arena */}
          <div
            ref={dedicatedArenaRef}
            className={`relative overflow-hidden ${
              isCompactLandscape
                ? 'col-span-6 h-full min-h-[220px] rounded-2xl'
                : 'flex-1 w-full min-h-[200px] rounded-2xl'
            }`}
          >
            {!hasEscaped && (
              <div className="w-full h-full flex items-start justify-center pt-4">
                <button
                  ref={noBtnRef}
                  type="button"
                  {...noButtonEventHandlers}
                  className={`inline-flex items-center justify-center rounded-2xl border px-6 py-3 text-base font-semibold cursor-pointer whitespace-nowrap min-h-[46px] touch-none ${theme.noButtonClass} ${
                    isMonochrome ? '' : 'shadow-sm transition-colors'
                  }`}
                >
                  {noText || 'NO 💀'}
                </button>
              </div>
            )}
            {renderEscapingNoButton()}
          </div>
        </div>
      ) : (
        /* Desktop / Wide Tablet Full-Viewport Stage */
        <>
          <div
            className={`relative z-10 w-full flex flex-col items-center text-center ${
              isFullscreen ? 'max-w-xl' : 'max-w-md'
            }`}
          >
            {renderQuestionCard(false)}

            <div className="mt-7 flex items-center justify-center gap-4 min-h-[60px]">
              {renderYesButton(false)}

              {!hasEscaped && (
                <button
                  ref={noBtnRef}
                  type="button"
                  {...noButtonEventHandlers}
                  className={`inline-flex items-center justify-center rounded-2xl border px-6 py-3.5 text-base sm:text-lg font-semibold cursor-pointer whitespace-nowrap min-h-[48px] ${theme.noButtonClass} ${
                    isMonochrome ? '' : 'shadow-sm transition-colors'
                  }`}
                >
                  {noText || 'NO 💀'}
                </button>
              )}
            </div>

            {noAttempts > 0 && (
              <p
                className={`mt-4 text-xs font-medium tabular-nums opacity-75 ${theme.textSecondaryClass}`}
              >
                NO escaped {noAttempts} {noAttempts === 1 ? 'time' : 'times'}
              </p>
            )}
          </div>

          {renderEscapingNoButton()}
        </>
      )}
    </div>
  );
}

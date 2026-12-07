import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Calendar } from 'lucide-react';
import { RetroPixelButton } from './RetroPixelFrame';

interface RetroScreenPickDateProps {
  selectedDate: string;
  compact?: boolean;
  onSelectDate: (dateIso: string) => void;
  onContinue: () => void;
  onBack: () => void;
}

function toLocalIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatRetroDateLabel(isoDate: string): string {
  if (!isoDate) return '';
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
  const dateObj = new Date(parts[0], parts[1] - 1, parts[2]);
  return dateObj.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export const RetroScreenPickDate: React.FC<RetroScreenPickDateProps> = ({
  selectedDate,
  compact = false,
  onSelectDate,
  onContinue,
  onBack,
}) => {
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const todayIso = useMemo(() => toLocalIsoDate(new Date()), []);

  const quickDates = useMemo(() => {
    const now = new Date();
    const options: { label: string; sub: string; iso: string }[] = [];

    const tomorrow = new Date(now);
    tomorrow.setDate(now.getDate() + 1);
    options.push({
      label: 'Tomorrow',
      sub: tomorrow.toLocaleDateString(undefined, {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      }),
      iso: toLocalIsoDate(tomorrow),
    });

    // Find next Friday, Saturday, Sunday
    const targetDays: { dayIndex: number; prefix: string }[] = [
      { dayIndex: 5, prefix: 'Friday' },
      { dayIndex: 6, prefix: 'Saturday' },
      { dayIndex: 0, prefix: 'Sunday' },
    ];
    for (const target of targetDays) {
      const candidate = new Date(now);
      let diff = (target.dayIndex - now.getDay() + 7) % 7;
      if (diff === 0) diff = 7;
      candidate.setDate(now.getDate() + diff);
      const iso = toLocalIsoDate(candidate);
      if (!options.some((o) => o.iso === iso)) {
        options.push({
          label: target.prefix,
          sub: candidate.toLocaleDateString(undefined, {
            month: 'short',
            day: 'numeric',
          }),
          iso,
        });
      }
    }
    return options.slice(0, 4);
  }, []);

  const handleNext = () => {
    if (!selectedDate.trim()) {
      setErrorMsg('Pick a day on the calendar first so we can lock it in!');
      return;
    }
    setErrorMsg(null);
    onContinue();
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
          STEP 1 OF 2 · DATE PICKER
        </div>
        <h2
          className={`font-pixel mt-2 text-[#881337] ${
            compact ? 'text-sm' : 'text-base sm:text-xl'
          }`}
        >
          PICK A DATE
        </h2>
        <p className="font-retro mt-1.5 text-2xl text-[#9D174D]">
          Choose the day for our cute little plan.
        </p>

        {/* Quick Upcoming Picks */}
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          {quickDates.map((item) => {
            const active = selectedDate === item.iso;
            return (
              <button
                key={item.iso}
                type="button"
                onClick={() => {
                  onSelectDate(item.iso);
                  setErrorMsg(null);
                }}
                className={`cursor-pointer border-[3px] px-3 py-2.5 text-left transition-transform active:translate-y-[2px] ${
                  active
                    ? 'border-[#881337] bg-[#E11D48] text-white shadow-[0_4px_0_#881337]'
                    : 'border-[#F472B6] bg-[#FFFDF9] text-[#881337] shadow-[0_4px_0_#DB2777] hover:bg-[#FFF0F7]'
                }`}
              >
                <p className="font-pixel text-[10px] uppercase">{item.label}</p>
                <p
                  className={`font-retro mt-0.5 text-xl ${
                    active ? 'text-[#FFE4F2]' : 'text-[#BE185D]'
                  }`}
                >
                  {item.sub}
                </p>
              </button>
            );
          })}
        </div>

        {/* Custom Calendar Input */}
        <div className="mt-4 text-left">
          <label
            htmlFor="retro-date-input"
            className="font-pixel flex items-center gap-2 text-[9px] tracking-wider text-[#9D174D] uppercase"
          >
            <Calendar className="h-3.5 w-3.5 text-[#E11D48]" />
            Or choose any calendar date
          </label>
          <input
            id="retro-date-input"
            type="date"
            min={todayIso}
            value={selectedDate}
            onChange={(e) => {
              onSelectDate(e.target.value);
              setErrorMsg(null);
            }}
            className="font-retro mt-2 w-full border-[3px] border-[#9D174D] bg-white px-3.5 py-2.5 text-2xl text-[#881337] shadow-[inset_2px_2px_0_rgba(157,23,77,0.12)] focus:border-[#E11D48] focus:outline-none"
          />
        </div>

        {selectedDate && (
          <div className="font-retro mt-3 border-2 border-dashed border-[#F472B6] bg-[#FFEBF4] px-3 py-1.5 text-xl text-[#881337]">
            Selected: <span className="font-bold">{formatRetroDateLabel(selectedDate)}</span> 💗
          </div>
        )}

        {errorMsg && (
          <p
            role="alert"
            className="font-retro mt-3 border-2 border-[#991B1B] bg-[#FEE2E2] px-3 py-1.5 text-xl text-[#991B1B]"
          >
            {errorMsg}
          </p>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <RetroPixelButton
            type="button"
            variant="ghost"
            size="sm"
            onClick={onBack}
          >
            ← BACK
          </RetroPixelButton>
          <RetroPixelButton
            type="button"
            variant="primary"
            size={compact ? 'sm' : 'md'}
            onClick={handleNext}
          >
            CONTINUE →
          </RetroPixelButton>
        </div>
      </div>
    </motion.div>
  );
};

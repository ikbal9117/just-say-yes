import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface RetroNotepadModalProps {
  open: boolean;
  message: string;
  senderName?: string;
  onClose: () => void;
}

export const RetroNotepadModal: React.FC<RetroNotepadModalProps> = ({
  open,
  message,
  senderName,
  onClose,
}) => {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#4C0519]/55 p-4 backdrop-blur-[2px]"
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-labelledby="retro-notepad-title"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 8 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md overflow-hidden border-[3px] border-[#881337] bg-[#FFE8F3] pixel-notepad-shadow"
          >
            {/* Windows 95/98 Retro Title Bar */}
            <div className="flex items-center justify-between gap-2 border-b-[3px] border-[#881337] bg-gradient-to-r from-[#BE185D] via-[#E11D48] to-[#F43F5E] px-2.5 py-2 text-white">
              <div className="flex min-w-0 items-center gap-2">
                {/* Tiny pixel notepad icon */}
                <span
                  className="inline-flex h-5 w-5 shrink-0 items-center justify-center border-2 border-[#881337] bg-[#FFFDF7] text-[10px] leading-none text-[#BE185D]"
                  aria-hidden="true"
                >
                  💌
                </span>
                <span
                  id="retro-notepad-title"
                  className="font-pixel truncate text-[10px] tracking-wide sm:text-[11px]"
                >
                  love_note.txt
                </span>
              </div>

              {/* Classic Window Controls */}
              <div className="flex shrink-0 items-center gap-1">
                <span
                  className="font-pixel inline-flex h-6 w-6 items-center justify-center border-2 border-[#881337] bg-[#FFD6E8] text-[9px] text-[#881337] shadow-[inset_-1px_-1px_0_#F472B6,inset_1px_1px_0_#FFFFFF]"
                  aria-hidden="true"
                >
                  _
                </span>
                <span
                  className="font-pixel inline-flex h-6 w-6 items-center justify-center border-2 border-[#881337] bg-[#FFD6E8] text-[9px] text-[#881337] shadow-[inset_-1px_-1px_0_#F472B6,inset_1px_1px_0_#FFFFFF]"
                  aria-hidden="true"
                >
                  □
                </span>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close love_note.txt"
                  className="font-pixel inline-flex h-6 w-6 cursor-pointer items-center justify-center border-2 border-[#500724] bg-[#EF4444] text-[10px] text-white shadow-[inset_-1px_-1px_0_#991B1B,inset_1px_1px_0_#FCA5A5] transition-colors hover:bg-[#DC2626] active:translate-y-[1px]"
                >
                  X
                </button>
              </div>
            </div>

            {/* Classic Notepad Menu Bar */}
            <div className="font-retro flex items-center gap-4 border-b-2 border-[#F472B6] bg-[#FFF2F8] px-3 py-1 text-base tracking-wide text-[#881337] select-none">
              <span>
                <span className="underline">F</span>ile
              </span>
              <span>
                <span className="underline">E</span>dit
              </span>
              <span>
                <span className="underline">F</span>ormat
              </span>
              <span>
                <span className="underline">H</span>elp
              </span>
            </div>

            {/* Notepad Paper Body */}
            <div className="p-3 sm:p-4">
              <div className="max-h-72 overflow-y-auto border-2 border-[#BE185D] bg-[#FFFDF9] p-4 shadow-[inset_2px_2px_0_rgba(190,24,93,0.12)]">
                <p className="font-retro text-2xl leading-snug whitespace-pre-wrap text-[#4C0519] sm:text-[26px]">
                  {message.trim() ||
                    "You said YES! I can't wait for our cute little date together 💗"}
                </p>

                {senderName?.trim() && (
                  <p className="font-pixel mt-5 border-t-2 border-dashed border-[#F9A8D4] pt-3 text-right text-[10px] text-[#BE185D]">
                    — {senderName.trim()} 💗
                  </p>
                )}
              </div>

              {/* Status Bar + Close Button */}
              <div className="mt-3 flex items-center justify-between gap-2">
                <span className="font-retro text-lg text-[#9D174D]">
                  UTF-8 · Saved with 💗
                </span>
                <button
                  type="button"
                  onClick={onClose}
                  className="font-pixel cursor-pointer border-2 border-[#881337] bg-[#E11D48] px-3.5 py-2 text-[10px] text-white shadow-[0_3px_0_#881337] transition-transform hover:bg-[#F43F5E] active:translate-y-[2px] active:shadow-[0_1px_0_#881337]"
                >
                  CLOSE NOTE
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

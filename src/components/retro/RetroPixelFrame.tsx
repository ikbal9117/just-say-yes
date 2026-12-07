import React, { useState } from 'react';
import { RetroCharacterId } from '../../types/invitation';
import { getRetroCharacter } from '../../data/presets';

interface RetroPixelCharacterCardProps {
  characterId?: RetroCharacterId;
  celebrating?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export const RetroPixelCharacterCard: React.FC<RetroPixelCharacterCardProps> = ({
  characterId,
  celebrating = false,
  size = 'md',
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const character = getRetroCharacter(characterId);
  const src = celebrating ? character.celebrateUrl : character.imageUrl;

  const sizeClass =
    size === 'sm'
      ? 'h-24 w-24 sm:h-28 sm:w-28'
      : size === 'lg'
        ? 'h-32 w-32 sm:h-40 sm:w-40'
        : 'h-28 w-28 sm:h-36 sm:w-36';

  return (
    <div
      className={`relative inline-flex items-center justify-center border-[3px] border-[#9D174D] bg-[#FFF8FB] p-2 pixel-card-shadow ${
        celebrating ? 'animate-pixel-bob' : ''
      }`}
    >
      {/* Cute pixel corner accents */}
      <span
        className="pointer-events-none absolute top-1 left-1 h-1.5 w-1.5 bg-[#F472B6]"
        aria-hidden="true"
      />
      <span
        className="pointer-events-none absolute top-1 right-1 h-1.5 w-1.5 bg-[#F472B6]"
        aria-hidden="true"
      />
      <span
        className="pointer-events-none absolute bottom-1 left-1 h-1.5 w-1.5 bg-[#F472B6]"
        aria-hidden="true"
      />
      <span
        className="pointer-events-none absolute right-1 bottom-1 h-1.5 w-1.5 bg-[#F472B6]"
        aria-hidden="true"
      />

      <div
        className={`relative overflow-hidden border-2 border-[#F9A8D4] bg-[#FFE8F3] ${sizeClass}`}
      >
        {!imgFailed ? (
          <img
            src={src}
            alt={character.caption}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="pixelated h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-[#FFD6E8] text-4xl">
            💗
          </div>
        )}
      </div>
    </div>
  );
};

interface RetroPixelButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'cream' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
}

export const RetroPixelButton = React.forwardRef<
  HTMLButtonElement,
  RetroPixelButtonProps
>(function RetroPixelButton(
  {
    variant = 'primary',
    size = 'md',
    className = '',
    children,
    ...props
  },
  ref,
) {
  const variantClasses: Record<
    NonNullable<RetroPixelButtonProps['variant']>,
    string
  > = {
    primary:
      'bg-[#E11D48] text-white border-[#881337] shadow-[0_5px_0_#881337] hover:bg-[#F43F5E] active:translate-y-[3px] active:shadow-[0_2px_0_#881337]',
    secondary:
      'bg-[#FFF5FA] text-[#881337] border-[#9D174D] shadow-[0_5px_0_#9D174D] hover:bg-[#FFE4F2] active:translate-y-[3px] active:shadow-[0_2px_0_#9D174D]',
    cream:
      'bg-[#FFFDF7] text-[#881337] border-[#BE185D] shadow-[0_4px_0_#BE185D] hover:bg-[#FFF0F7] active:translate-y-[2px] active:shadow-[0_2px_0_#BE185D]',
    ghost:
      'bg-white/75 text-[#9D174D] border-[#F472B6] shadow-[0_3px_0_#DB2777] hover:bg-white active:translate-y-[2px] active:shadow-[0_1px_0_#DB2777]',
  };

  const sizeClasses: Record<NonNullable<RetroPixelButtonProps['size']>, string> = {
    sm: 'px-3.5 py-2 text-[10px] sm:text-xs',
    md: 'px-5 py-3 text-xs sm:text-sm',
    lg: 'px-6 py-3.5 text-xs sm:text-sm',
  };

  return (
    <button
      ref={ref}
      {...props}
      className={`font-pixel inline-flex cursor-pointer items-center justify-center gap-2 border-[3px] tracking-wide uppercase transition-transform duration-100 select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#881337] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-55 ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
    >
      {children}
    </button>
  );
});

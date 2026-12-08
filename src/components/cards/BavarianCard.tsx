import React from 'react';
import {Card, RANK_SHORT, SUIT_LABELS, Suit} from '../../engine/index.ts';

export const SuitIcon: React.FC<{suit: Suit; className?: string}> = ({
  suit,
  className = 'w-5 h-5',
}) => {
  switch (suit) {
    case 'eichel':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          {/* Stem */}
          <path d="M16 3 C17 5 18.5 6.5 18 8.5 L14 8.5 C13.5 6.5 15 5 16 3 Z" fill="#166534" />
          {/* Acorn cap */}
          <path
            d="M8 12 C8 8.5 24 8.5 24 12 L23 15 L9 15 Z"
            fill="#5C3A1B"
            stroke="#3B2310"
            strokeWidth="1.2"
          />
          <path d="M10.5 11.5 L21.5 11.5 M11.5 13.5 L20.5 13.5" stroke="#8C5D32" strokeWidth="0.9" />
          {/* Acorn nut */}
          <path
            d="M9.5 15 C9.5 22.5 13 27 16 28.5 C19 27 22.5 22.5 22.5 15 Z"
            fill="#B45309"
            stroke="#5C3A1B"
            strokeWidth="1.2"
          />
          <path d="M12.5 17 C12.5 21 13.8 24 15 25.5" stroke="#F59E0B" strokeWidth="1.3" fill="none" strokeLinecap="round" opacity="0.65" />
        </svg>
      );
    case 'gras':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <path
            d="M16 3 C22 8 26 14 25 20 C24 24 20 26 16 24.5 C12 26 8 24 7 20 C6 14 10 8 16 3 Z"
            fill="#15803D"
            stroke="#14532D"
            strokeWidth="1.3"
          />
          <path d="M16 6 L16 29" stroke="#DCFCE7" strokeWidth="1.4" strokeLinecap="round" />
          <path
            d="M16 12 L21 16 M16 12 L11 16 M16 17 L21.5 20.5 M16 17 L10.5 20.5"
            stroke="#86EFAC"
            strokeWidth="1.1"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'herz':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <path
            d="M16 27.5 C16 27.5 5 20.2 5 12.2 C5 8.2 8.2 5.5 11.5 5.5 C13.8 5.5 15.2 6.8 16 8.3 C16.8 6.8 18.2 5.5 20.5 5.5 C23.8 5.5 27 8.2 27 12.2 C27 20.2 16 27.5 16 27.5 Z"
            fill="#DC2626"
            stroke="#7F1D1D"
            strokeWidth="1.3"
          />
          <path
            d="M9.5 10.5 C9.5 9.2 10.8 8.3 12.2 8.5"
            stroke="#FCA5A5"
            strokeWidth="1.4"
            strokeLinecap="round"
            fill="none"
          />
        </svg>
      );
    case 'schellen':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          {/* Top ring */}
          <circle cx="16" cy="5.5" r="2.3" fill="none" stroke="#92400E" strokeWidth="1.6" />
          {/* Bell sphere */}
          <circle cx="16" cy="17.5" r="9.5" fill="#EAB308" stroke="#854D0E" strokeWidth="1.4" />
          {/* Center band */}
          <path d="M6.8 16.5 Q16 19.5 25.2 16.5" fill="none" stroke="#854D0E" strokeWidth="1.6" />
          {/* Clapper slit */}
          <path d="M16 20 L16 26.5" stroke="#451A03" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="16" cy="20" r="1.7" fill="#451A03" />
          {/* Highlight */}
          <path d="M10.5 12 C12 10 14.5 9.5 16 9.5" stroke="#FEF08A" strokeWidth="1.5" strokeLinecap="round" fill="none" />
        </svg>
      );
  }
};

const SUIT_TEXT_COLOR: Record<Suit, string> = {
  eichel: 'text-amber-900',
  gras: 'text-emerald-800',
  herz: 'text-red-700',
  schellen: 'text-amber-700',
};

const SUIT_ACCENT_HEX: Record<Suit, string> = {
  eichel: '#78350F',
  gras: '#166534',
  herz: '#B91C1C',
  schellen: '#B45309',
};

function renderCenterArt(card: Card) {
  const accent = SUIT_ACCENT_HEX[card.suit];

  if (card.rank === 'sau') {
    return (
      <div className="relative flex flex-col items-center justify-center w-full h-full">
        <svg viewBox="0 0 60 80" className="w-full h-full max-w-[56px]" aria-hidden="true">
          <ellipse cx="30" cy="40" rx="22" ry="30" fill="none" stroke={accent} strokeWidth="1.3" strokeDasharray="3 2" opacity="0.55" />
          <path d="M14 54 Q30 66 46 54" fill="none" stroke="#15803D" strokeWidth="2" />
          <path d="M14 26 Q30 14 46 26" fill="none" stroke="#15803D" strokeWidth="2" />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <SuitIcon suit={card.suit} className="w-8 h-8 sm:w-10 sm:h-10 drop-shadow-sm" />
        </div>
      </div>
    );
  }

  if (card.rank === 'koenig' || card.rank === 'ober' || card.rank === 'unter') {
    const isKing = card.rank === 'koenig';
    const isOber = card.rank === 'ober';
    const tunicColor =
      card.suit === 'herz'
        ? '#B91C1C'
        : card.suit === 'gras'
          ? '#15803D'
          : card.suit === 'eichel'
            ? '#78350F'
            : '#B45309';

    return (
      <div className="relative flex items-center justify-center w-full h-full">
        <svg viewBox="0 0 64 88" className="w-full h-full" aria-hidden="true">
          {/* Subtle inner court frame */}
          <rect x="4" y="4" width="56" height="80" rx="5" fill="#F8F1E2" stroke={accent} strokeWidth="1" opacity="0.7" />
          {/* Headgear */}
          {isKing ? (
            <path d="M21 25 L23 14 L28 20 L32 12 L36 20 L41 14 L43 25 Z" fill="#EAB308" stroke="#78350F" strokeWidth="1.2" />
          ) : isOber ? (
            <path d="M18 25 C20 17 44 17 46 25 L48 27 L16 27 Z" fill={tunicColor} stroke="#1F2937" strokeWidth="1.1" />
          ) : (
            <path d="M21 26 C22 19 42 19 43 26 Z" fill="#334155" stroke="#1E293B" strokeWidth="1.1" />
          )}
          {/* Plume for Ober */}
          {isOber && (
            <path d="M40 19 Q48 12 52 17" fill="none" stroke="#F59E0B" strokeWidth="2.2" strokeLinecap="round" />
          )}
          {/* Face */}
          <circle cx="32" cy="34" r="8.5" fill="#FDE6C4" stroke="#78350F" strokeWidth="1" />
          {/* Beard / Collar */}
          {isKing && (
            <path d="M26 37 Q32 45 38 37" fill="none" stroke="#451A03" strokeWidth="2" strokeLinecap="round" />
          )}
          {/* Tunic / Coat */}
          <path d="M16 74 C16 51 22 45 32 45 C42 45 48 51 48 74 Z" fill={tunicColor} stroke="#1F2937" strokeWidth="1.2" />
          <path d="M32 45 L32 74" stroke="#FDE68A" strokeWidth="1.6" />
          {/* Emblem badge */}
          <circle cx="32" cy="60" r="8" fill="#FFFBEB" stroke={accent} strokeWidth="1" />
        </svg>
        <div className="absolute bottom-[20%] flex items-center justify-center">
          <SuitIcon suit={card.suit} className="w-4 h-4 sm:w-5 sm:h-5" />
        </div>
      </div>
    );
  }

  // Pip layouts for 10, 9, 8, 7
  const pipCount = card.rank === '10' ? 10 : card.rank === '9' ? 9 : card.rank === '8' ? 8 : 7;
  const pipsPositions: Record<number, Array<[number, number]>> = {
    7: [
      [25, 20], [75, 20],
      [50, 35],
      [25, 50], [75, 50],
      [25, 80], [75, 80],
    ],
    8: [
      [25, 18], [75, 18],
      [25, 40], [75, 40],
      [25, 62], [75, 62],
      [25, 84], [75, 84],
    ],
    9: [
      [25, 16], [75, 16],
      [25, 38], [75, 38],
      [50, 50],
      [25, 62], [75, 62],
      [25, 84], [75, 84],
    ],
    10: [
      [25, 15], [75, 15],
      [50, 27],
      [25, 39], [75, 39],
      [25, 61], [75, 61],
      [50, 73],
      [25, 85], [75, 85],
    ],
  };

  return (
    <div className="relative w-full h-full">
      {pipsPositions[pipCount].map(([x, y], idx) => (
        <div
          key={idx}
          className="absolute -translate-x-1/2 -translate-y-1/2"
          style={{left: `${x}%`, top: `${y}%`}}
        >
          <SuitIcon suit={card.suit} className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
        </div>
      ))}
    </div>
  );
}

export interface BavarianCardProps {
  card: Card;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  playable?: boolean;
  disabled?: boolean;
  highlighted?: boolean;
  selected?: boolean;
  isTrumpCard?: boolean;
  onClick?: () => void;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<BavarianCardProps['size']>, string> = {
  xs: 'w-11 h-16 rounded-md',
  sm: 'w-14 h-20 sm:w-16 sm:h-24 rounded-lg',
  md: 'w-[66px] h-[100px] sm:w-[82px] sm:h-[124px] lg:w-[92px] lg:h-[138px] rounded-xl',
  lg: 'w-[76px] h-[116px] sm:w-[92px] sm:h-[138px] rounded-xl',
};

export const BavarianCard: React.FC<BavarianCardProps> = ({
  card,
  size = 'md',
  playable = true,
  disabled = false,
  highlighted = false,
  selected = false,
  isTrumpCard = false,
  onClick,
  className = '',
}) => {
  const shortRank = RANK_SHORT[card.rank];
  const label = `${SUIT_LABELS[card.suit]} ${card.rank === 'sau' ? 'Sau' : shortRank}`;
  const InteractiveTag = onClick ? 'button' : 'div';

  return (
    <InteractiveTag
      type={onClick ? 'button' : undefined}
      onClick={disabled ? undefined : onClick}
      disabled={onClick ? disabled : undefined}
      aria-label={label}
      data-card-id={card.id}
      data-playable={playable ? 'true' : 'false'}
      className={[
        'relative select-none overflow-hidden bg-[#FCF9F2] text-left transition-transform duration-150 ease-out',
        SIZE_CLASSES[size],
        disabled
          ? 'opacity-45 grayscale-[38%] cursor-not-allowed border border-stone-400/70 shadow-sm'
          : playable && onClick
            ? 'cursor-pointer border border-stone-300 shadow-[0_6px_16px_rgba(0,0,0,0.38)] hover:-translate-y-2.5 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-amber-400'
            : 'border border-stone-300 shadow-[0_4px_12px_rgba(0,0,0,0.35)]',
        highlighted ? 'ring-3 ring-amber-400 -translate-y-3' : '',
        selected ? 'ring-2 ring-emerald-400 -translate-y-2' : '',
        className,
      ].join(' ')}
    >
      {/* Subtle parchment inner border */}
      <div className="absolute inset-[3px] rounded-[7px] border border-amber-900/15 pointer-events-none" />

      {/* Subtle gold corner dot if active Trump */}
      {isTrumpCard && !disabled && (
        <div
          className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-amber-500/80 pointer-events-none"
          title="Trumpf"
        />
      )}

      {/* Top-Left Corner Index */}
      <div className={`absolute top-1 left-1 sm:top-1.5 sm:left-1.5 flex flex-col items-center leading-none ${SUIT_TEXT_COLOR[card.suit]}`}>
        <span className="font-display font-bold text-[12px] sm:text-[15px] tracking-tight">
          {shortRank}
        </span>
        <SuitIcon suit={card.suit} className="w-3 h-3 sm:w-3.5 sm:h-3.5 mt-0.5" />
      </div>

      {/* Center Artwork */}
      <div className="absolute inset-x-3 inset-y-4 sm:inset-x-4 sm:inset-y-5 pointer-events-none">
        {renderCenterArt(card)}
      </div>

      {/* Bottom-Right Rotated Index */}
      <div className={`absolute bottom-1 right-1 sm:bottom-1.5 sm:right-1.5 flex flex-col items-center leading-none rotate-180 ${SUIT_TEXT_COLOR[card.suit]}`}>
        <span className="font-display font-bold text-[12px] sm:text-[15px] tracking-tight">
          {shortRank}
        </span>
        <SuitIcon suit={card.suit} className="w-3 h-3 sm:w-3.5 sm:h-3.5 mt-0.5" />
      </div>
    </InteractiveTag>
  );
};

export const CardBack: React.FC<{size?: 'xs' | 'sm' | 'md'; className?: string}> = ({
  size = 'xs',
  className = '',
}) => {
  return (
    <div
      aria-hidden="true"
      className={[
        'relative overflow-hidden bg-[#FCF9F2] border border-stone-300 shadow-md p-[3px]',
        SIZE_CLASSES[size],
        className,
      ].join(' ')}
    >
      <div className="w-full h-full rounded-[4px] bg-[#1E4E8C] relative overflow-hidden border border-[#143764]">
        <svg viewBox="0 0 40 60" className="w-full h-full" preserveAspectRatio="none">
          <defs>
            <pattern id="rauten" width="12" height="16" patternUnits="userSpaceOnUse">
              <polygon points="6,0 12,8 6,16 0,8" fill="#F8FAFC" opacity="0.92" />
            </pattern>
          </defs>
          <rect width="40" height="60" fill="url(#rauten)" opacity="0.88" />
          <rect x="4" y="4" width="32" height="52" fill="none" stroke="#F8FAFC" strokeWidth="0.9" opacity="0.7" />
        </svg>
      </div>
    </div>
  );
};

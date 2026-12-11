import React, {useId} from 'react';
import {Card, RANK_SHORT, SUIT_LABELS, Suit, getCardPoints} from '../../engine/index.ts';

function renderSuitShapes(suit: Suit) {
  switch (suit) {
    case 'eichel':
      return (
        <>
          <path
            d="M16 2.5 C17.2 4.5 18.6 6.2 18 8.5 L14 8.5 C13.4 6.2 14.8 4.5 16 2.5 Z"
            fill="#166534"
          />
          <path
            d="M7.5 12 C7.5 8 24.5 8 24.5 12 L23.2 15.2 L8.8 15.2 Z"
            fill="#5C3A1B"
            stroke="#3B2310"
            strokeWidth="1.3"
          />
          <path
            d="M10.5 11.2 L21.5 11.2 M11.5 13.3 L20.5 13.3"
            stroke="#A16A3A"
            strokeWidth="0.9"
          />
          <path
            d="M9.2 15.2 C9.2 22.8 12.8 27.5 16 29 C19.2 27.5 22.8 22.8 22.8 15.2 Z"
            fill="#B45309"
            stroke="#451A03"
            strokeWidth="1.3"
          />
          <path
            d="M12.5 17.5 C12.5 21.5 13.8 24.2 15 25.8"
            stroke="#FBBF24"
            strokeWidth="1.4"
            fill="none"
            strokeLinecap="round"
            opacity="0.7"
          />
        </>
      );
    case 'gras':
      return (
        <>
          <path
            d="M16 2.5 C22.5 8 26.5 14 25.2 20.2 C24.2 24.5 20 26.5 16 24.8 C12 26.5 7.8 24.5 6.8 20.2 C5.5 14 9.5 8 16 2.5 Z"
            fill="#15803D"
            stroke="#14532D"
            strokeWidth="1.3"
          />
          <path
            d="M16 5.5 L16 29.5"
            stroke="#DCFCE7"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <path
            d="M16 11.5 L21.2 15.8 M16 11.5 L10.8 15.8 M16 17 L21.8 20.8 M16 17 L10.2 20.8"
            stroke="#86EFAC"
            strokeWidth="1.15"
            strokeLinecap="round"
          />
        </>
      );
    case 'herz':
      return (
        <>
          <path
            d="M16 28 C16 28 4.5 20.5 4.5 12 C4.5 7.8 7.8 5 11.4 5 C13.8 5 15.2 6.4 16 8 C16.8 6.4 18.2 5 20.6 5 C24.2 5 27.5 7.8 27.5 12 C27.5 20.5 16 28 16 28 Z"
            fill="#DC2626"
            stroke="#7F1D1D"
            strokeWidth="1.3"
          />
          <path
            d="M9 10.4 C9 9 10.4 8 12 8.2"
            stroke="#FCA5A5"
            strokeWidth="1.4"
            strokeLinecap="round"
            fill="none"
          />
        </>
      );
    case 'schellen':
      return (
        <>
          <circle
            cx="16"
            cy="5.2"
            r="2.3"
            fill="none"
            stroke="#92400E"
            strokeWidth="1.7"
          />
          <circle
            cx="16"
            cy="17.8"
            r="9.8"
            fill="#EAB308"
            stroke="#854D0E"
            strokeWidth="1.4"
          />
          <path
            d="M6.6 16.8 Q16 19.8 25.4 16.8"
            fill="none"
            stroke="#854D0E"
            strokeWidth="1.6"
          />
          <path
            d="M16 20.2 L16 26.8"
            stroke="#451A03"
            strokeWidth="2.3"
            strokeLinecap="round"
          />
          <circle cx="16" cy="20.2" r="1.8" fill="#451A03" />
          <path
            d="M10.4 12.2 C11.9 10.1 14.5 9.5 16 9.5"
            stroke="#FEF08A"
            strokeWidth="1.5"
            strokeLinecap="round"
            fill="none"
          />
        </>
      );
  }
}

export const SuitIcon: React.FC<{suit: Suit; className?: string}> = ({
  suit,
  className = 'w-5 h-5',
}) => (
  <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
    {renderSuitShapes(suit)}
  </svg>
);

const SuitGlyph: React.FC<{
  suit: Suit;
  cx: number;
  cy: number;
  size: number;
  inverted?: boolean;
}> = ({suit, cx, cy, size, inverted = false}) => {
  const scale = size / 32;
  const transform = inverted
    ? `translate(${cx}, ${cy}) rotate(180) scale(${scale}) translate(-16, -16)`
    : `translate(${cx}, ${cy}) scale(${scale}) translate(-16, -16)`;
  return <g transform={transform}>{renderSuitShapes(suit)}</g>;
};

const SUIT_TEXT_COLOR: Record<Suit, string> = {
  eichel: 'text-amber-950',
  gras: 'text-emerald-900',
  herz: 'text-red-700',
  schellen: 'text-amber-800',
};

const COURT_PALETTE: Record<
  Suit,
  {robe: string; trim: string; accent: string; frame: string}
> = {
  eichel: {
    robe: '#7C2D12',
    trim: '#D97706',
    accent: '#FEF3C7',
    frame: '#78350F',
  },
  gras: {
    robe: '#166534',
    trim: '#CA8A04',
    accent: '#DCFCE7',
    frame: '#14532D',
  },
  herz: {
    robe: '#B91C1C',
    trim: '#EAB308',
    accent: '#FEE2E2',
    frame: '#7F1D1D',
  },
  schellen: {
    robe: '#1D4ED8',
    trim: '#F59E0B',
    accent: '#FEF08A',
    frame: '#92400E',
  },
};

const PIP_COORDS: Record<7 | 8 | 9 | 10, Array<[number, number, boolean]>> = {
  7: [
    [36, 30, false],
    [64, 30, false],
    [50, 52, false],
    [36, 75, false],
    [64, 75, false],
    [36, 120, true],
    [64, 120, true],
  ],
  8: [
    [36, 28, false],
    [64, 28, false],
    [36, 59, false],
    [64, 59, false],
    [36, 91, true],
    [64, 91, true],
    [36, 122, true],
    [64, 122, true],
  ],
  9: [
    [36, 28, false],
    [64, 28, false],
    [36, 59, false],
    [64, 59, false],
    [50, 75, false],
    [36, 91, true],
    [64, 91, true],
    [36, 122, true],
    [64, 122, true],
  ],
  10: [
    [36, 28, false],
    [64, 28, false],
    [50, 44, false],
    [36, 58, false],
    [64, 58, false],
    [36, 92, true],
    [64, 92, true],
    [50, 106, true],
    [36, 122, true],
    [64, 122, true],
  ],
};

function renderCardArtwork(card: Card) {
  if (card.rank === 'sau') {
    const pal = COURT_PALETTE[card.suit];
    return (
      <svg
        viewBox="0 0 100 150"
        className="w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        {/* Inner ornamental Bavarian cartouche */}
        <rect
          x="26"
          y="16"
          width="48"
          height="118"
          rx="10"
          fill="#FAF4E6"
          stroke={pal.frame}
          strokeWidth="1"
          opacity="0.7"
        />
        {/* Top oak/laurel garland */}
        <path
          d="M31 44 C35 28 45 22 50 22 C55 22 65 28 69 44"
          fill="none"
          stroke="#15803D"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <ellipse cx="36" cy="34" rx="4" ry="2.2" transform="rotate(-35 36 34)" fill="#22C55E" stroke="#14532D" strokeWidth="0.8" />
        <ellipse cx="43" cy="26" rx="4" ry="2.2" transform="rotate(-15 43 26)" fill="#16A34A" stroke="#14532D" strokeWidth="0.8" />
        <ellipse cx="57" cy="26" rx="4" ry="2.2" transform="rotate(15 57 26)" fill="#16A34A" stroke="#14532D" strokeWidth="0.8" />
        <ellipse cx="64" cy="34" rx="4" ry="2.2" transform="rotate(35 64 34)" fill="#22C55E" stroke="#14532D" strokeWidth="0.8" />
        <circle cx="50" cy="23" r="2.2" fill="#D97706" />

        {/* Bottom oak/laurel garland */}
        <path
          d="M31 106 C35 122 45 128 50 128 C55 128 65 122 69 106"
          fill="none"
          stroke="#15803D"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <ellipse cx="36" cy="116" rx="4" ry="2.2" transform="rotate(35 36 116)" fill="#22C55E" stroke="#14532D" strokeWidth="0.8" />
        <ellipse cx="43" cy="124" rx="4" ry="2.2" transform="rotate(15 43 124)" fill="#16A34A" stroke="#14532D" strokeWidth="0.8" />
        <ellipse cx="57" cy="124" rx="4" ry="2.2" transform="rotate(-15 57 124)" fill="#16A34A" stroke="#14532D" strokeWidth="0.8" />
        <ellipse cx="64" cy="116" rx="4" ry="2.2" transform="rotate(-35 64 116)" fill="#22C55E" stroke="#14532D" strokeWidth="0.8" />
        <circle cx="50" cy="127" r="2.2" fill="#D97706" />

        {/* Subtle warm medallion behind main suit */}
        <circle cx="50" cy="75" r="21" fill="#FEF7E5" stroke={pal.trim} strokeWidth="1" opacity="0.85" />
        <SuitGlyph suit={card.suit} cx={50} cy={75} size={36} />
      </svg>
    );
  }

  if (card.rank === 'koenig' || card.rank === 'ober' || card.rank === 'unter') {
    const pal = COURT_PALETTE[card.suit];
    const isKing = card.rank === 'koenig';
    const isOber = card.rank === 'ober';

    return (
      <svg
        viewBox="0 0 100 150"
        className="w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        {/* Framed court card panel clearing corner indices cleanly */}
        <rect
          x="26"
          y="15"
          width="48"
          height="120"
          rx="4"
          fill="#F6EEDB"
          stroke={pal.frame}
          strokeWidth="1.2"
        />
        <rect
          x="28.5"
          y="17.5"
          width="43"
          height="115"
          rx="2.5"
          fill="none"
          stroke={pal.trim}
          strokeWidth="0.7"
          opacity="0.6"
        />

        {/* Hair / Background curls */}
        <path
          d="M39 43 C36 47 36 56 40 59 L60 59 C64 56 64 47 61 43 Z"
          fill={isKing ? '#57534E' : '#451A03'}
        />

        {/* Headgear */}
        {isKing && (
          <g>
            {/* Royal cap inside crown */}
            <path d="M40 37 C43 29 57 29 60 37 Z" fill="#991B1B" />
            {/* Golden 5-peak Bavarian crown */}
            <path
              d="M38 38 L37 25 L43 32 L50 22 L57 32 L63 25 L62 38 Z"
              fill="#F59E0B"
              stroke="#451A03"
              strokeWidth="1.1"
              strokeLinejoin="round"
            />
            <rect x="38" y="36.5" width="24" height="3.2" rx="1" fill="#D97706" stroke="#451A03" strokeWidth="0.9" />
            <circle cx="50" cy="22" r="1.4" fill="#FEF08A" />
            <circle cx="44" cy="38" r="1" fill="#DC2626" />
            <circle cx="50" cy="38" r="1" fill="#16A34A" />
            <circle cx="56" cy="38" r="1" fill="#DC2626" />
          </g>
        )}

        {isOber && (
          <g>
            {/* Sweeping Bavarian plume */}
            <path
              d="M52 29 C60 20 69 21 71 29 C66 27 60 28 56 32 Z"
              fill={pal.trim}
              stroke="#451A03"
              strokeWidth="0.8"
            />
            {/* Noble Bavarian feathered hat */}
            <path
              d="M38 38 C40 28 59 27 62 37 Z"
              fill={pal.robe}
              stroke="#292524"
              strokeWidth="1.1"
            />
            <path
              d="M35 38.5 Q50 35 65 38.5 Q50 40.5 35 38.5 Z"
              fill="#292524"
            />
          </g>
        )}

        {!isKing && !isOber && (
          <g>
            {/* Bavarian knave/page cap with side brim */}
            <path
              d="M39 38 C40 28 59 28 61 38 Z"
              fill="#334155"
              stroke="#1E293B"
              strokeWidth="1.1"
            />
            <path
              d="M36 38 L64 38 L62 41 L38 41 Z"
              fill={pal.robe}
              stroke="#1E293B"
              strokeWidth="0.9"
            />
            <circle cx="43" cy="34" r="2" fill={pal.trim} />
          </g>
        )}

        {/* Expressive Portrait Face */}
        <circle
          cx="50"
          cy="49"
          r="9.2"
          fill="#F6D5B0"
          stroke="#451A03"
          strokeWidth="1"
        />
        {/* Eyes & Brows */}
        <path d="M44.5 46.2 Q46.5 45.2 48.2 46.2" stroke="#292524" strokeWidth="0.9" fill="none" strokeLinecap="round" />
        <path d="M51.8 46.2 Q53.5 45.2 55.5 46.2" stroke="#292524" strokeWidth="0.9" fill="none" strokeLinecap="round" />
        <circle cx="46.5" cy="48" r="0.9" fill="#1C1917" />
        <circle cx="53.5" cy="48" r="0.9" fill="#1C1917" />
        {/* Nose */}
        <path d="M50 47.5 L49.4 51 L50.8 51.3" stroke="#78350F" strokeWidth="0.8" fill="none" strokeLinecap="round" />

        {/* Beard / Mustache */}
        {isKing ? (
          <path
            d="M42 52 C43 58 46 61.5 50 62 C54 61.5 57 58 58 52 Q54 54.5 50 53.5 Q46 54.5 42 52 Z"
            fill="#57534E"
            stroke="#292524"
            strokeWidth="0.8"
          />
        ) : isOber ? (
          <path
            d="M44.5 53.2 Q47.5 51.5 50 53 Q52.5 51.5 55.5 53.2"
            stroke="#292524"
            strokeWidth="1.3"
            fill="none"
            strokeLinecap="round"
          />
        ) : (
          <path
            d="M46.5 53.8 Q50 55 53.5 53.8"
            stroke="#451A03"
            strokeWidth="1"
            fill="none"
            strokeLinecap="round"
          />
        )}

        {/* White Collar / Ruff */}
        <path
          d="M41 59 Q50 64.5 59 59 L61 63 Q50 68 39 63 Z"
          fill="#FFFBEB"
          stroke="#451A03"
          strokeWidth="0.9"
        />

        {/* Robe / Doublet */}
        <path
          d="M30 130 L32 76 C33 65 40 61 50 61 C60 61 67 65 68 76 L70 130 Z"
          fill={pal.robe}
          stroke="#292524"
          strokeWidth="1.2"
        />
        {/* Decorative Sash / Mantle Detail */}
        {isKing ? (
          <>
            {/* Ermine royal cape collar */}
            <path
              d="M32 74 C36 64 42 62 50 62 C58 62 64 64 68 74 L62 79 Q50 74 38 79 Z"
              fill="#FEFCE8"
              stroke="#451A03"
              strokeWidth="0.9"
            />
            <circle cx="41" cy="72" r="0.9" fill="#1C1917" />
            <circle cx="50" cy="69" r="0.9" fill="#1C1917" />
            <circle cx="59" cy="72" r="0.9" fill="#1C1917" />
            {/* Royal Scepter */}
            <line x1="34" y1="62" x2="34" y2="124" stroke="#FBBF24" strokeWidth="2" />
            <circle cx="34" cy="59" r="2.8" fill="#F59E0B" stroke="#451A03" strokeWidth="0.9" />
          </>
        ) : isOber ? (
          <>
            {/* Vertical gold buttons & belt */}
            <line x1="50" y1="64" x2="50" y2="129" stroke={pal.trim} strokeWidth="1.6" />
            <rect x="31" y="96" width="38" height="5.5" fill="#292524" stroke={pal.trim} strokeWidth="0.8" />
            <rect x="46.5" y="95.5" width="7" height="6.5" rx="1" fill={pal.trim} />
          </>
        ) : (
          <>
            {/* Diagonal Bavarian tunic sash & halberd shaft */}
            <path d="M36 65 L65 112 L61 118 L33 71 Z" fill={pal.trim} opacity="0.92" />
            <line x1="33" y1="54" x2="33" y2="128" stroke="#94A3B8" strokeWidth="1.8" />
            <path d="M33 48 L36.5 55 L29.5 55 Z" fill="#CBD5E1" stroke="#334155" strokeWidth="0.7" />
          </>
        )}

        {/* Suit Emblem Shield — High on Ober, Center-Shield on König, Low-Hip on Unter */}
        {isKing && (
          <g>
            <path
              d="M42 86 L62 86 L62 103 C62 111 52 116 52 116 C52 116 42 111 42 103 Z"
              fill="#FFFBEB"
              stroke={pal.frame}
              strokeWidth="1.2"
            />
            <SuitGlyph suit={card.suit} cx={52} cy={100} size={17} />
          </g>
        )}

        {isOber && (
          <g>
            <circle
              cx="38"
              cy="76"
              r="11"
              fill="#FFFBEB"
              stroke={pal.frame}
              strokeWidth="1.2"
            />
            <SuitGlyph suit={card.suit} cx={38} cy={76} size={17} />
          </g>
        )}

        {!isKing && !isOber && (
          <g>
            <circle
              cx="56"
              cy="108"
              r="11"
              fill="#FFFBEB"
              stroke={pal.frame}
              strokeWidth="1.2"
            />
            <SuitGlyph suit={card.suit} cx={56} cy={108} size={17} />
          </g>
        )}
      </svg>
    );
  }

  // Pip layouts for 7, 8, 9, 10
  const pipKey = (
    card.rank === '10' ? 10 : card.rank === '9' ? 9 : card.rank === '8' ? 8 : 7
  ) as 7 | 8 | 9 | 10;

  return (
    <svg
      viewBox="0 0 100 150"
      className="w-full h-full pointer-events-none"
      aria-hidden="true"
    >
      {PIP_COORDS[pipKey].map(([cx, cy, inverted], idx) => (
        <SuitGlyph
          key={idx}
          suit={card.suit}
          cx={cx}
          cy={cy}
          size={13.5}
          inverted={inverted}
        />
      ))}
    </svg>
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
  showPoints?: boolean;
  onClick?: () => void;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<BavarianCardProps['size']>, string> = {
  xs: 'w-11 h-16 rounded-md',
  sm: 'w-14 h-20 sm:w-16 sm:h-24 rounded-lg',
  md: 'w-[68px] h-[102px] sm:w-[82px] sm:h-[124px] lg:w-[92px] lg:h-[138px] rounded-xl',
  lg: 'w-[78px] h-[118px] sm:w-[92px] sm:h-[138px] rounded-xl',
};

export const BavarianCard: React.FC<BavarianCardProps> = ({
  card,
  size = 'md',
  playable = false,
  disabled = false,
  highlighted = false,
  selected = false,
  isTrumpCard = false,
  showPoints = false,
  onClick,
  className = '',
}) => {
  const shortRank = RANK_SHORT[card.rank];
  const baseLabel = `${SUIT_LABELS[card.suit]} ${card.rank === 'sau' ? 'Sau' : shortRank}`;
  const points = getCardPoints(card);
  const label = disabled
    ? `${baseLabel}, nicht spielbar`
    : isTrumpCard
      ? `${baseLabel}, Trumpf`
      : baseLabel;
  const isTen = shortRank === '10';
  const canInteract = Boolean(onClick) && playable && !disabled;
  const InteractiveTag = canInteract || disabled ? 'button' : 'div';

  return (
    <InteractiveTag
      type={InteractiveTag === 'button' ? 'button' : undefined}
      onClick={canInteract ? onClick : undefined}
      disabled={InteractiveTag === 'button' ? !canInteract : undefined}
      aria-label={label}
      aria-disabled={disabled ? 'true' : undefined}
      data-card-id={card.id}
      data-playable={canInteract ? 'true' : 'false'}
      data-locked={disabled ? 'true' : 'false'}
      className={[
        'relative select-none overflow-hidden text-left transition-transform duration-150 ease-out',
        SIZE_CLASSES[size],
        disabled
          ? 'bg-[#C9C2B3] cursor-not-allowed border border-stone-500/80 shadow-sm translate-y-0'
          : canInteract
            ? 'bg-[#FCF9F2] cursor-pointer border border-amber-400/75 shadow-[0_8px_18px_rgba(0,0,0,0.44)] -translate-y-1.5 hover:-translate-y-3.5 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-amber-400'
            : 'bg-[#FCF9F2] border border-stone-300 shadow-[0_4px_12px_rgba(0,0,0,0.35)]',
        highlighted ? 'ring-[3px] ring-amber-400 -translate-y-3.5' : '',
        selected ? 'ring-2 ring-emerald-400 -translate-y-2' : '',
        className,
      ].join(' ')}
    >
      {/* Card interior (darkened & desaturated when locked, 100% opaque so fans never bleed through) */}
      <div
        className={[
          'w-full h-full relative transition-[filter] duration-150',
          disabled ? 'brightness-[0.72] saturate-[0.38]' : '',
        ].join(' ')}
      >
        {/* Subtle parchment inner border */}
        <div className="absolute inset-[3px] rounded-[7px] border border-amber-900/15 pointer-events-none" />

        {/* Brass bar along the top edge marks an active trump */}
        {isTrumpCard && !disabled && (
          <div
            aria-hidden="true"
            className="absolute inset-x-1.5 top-0 h-[3px] rounded-b-full bg-gradient-to-r from-brass-600 via-brass-300 to-brass-600 pointer-events-none"
          />
        )}

        {/* Eye value pill (hand cards only, on request) */}
        {showPoints && points > 0 && !disabled && (
          <div
            aria-hidden="true"
            className="absolute bottom-[5px] left-1/2 -translate-x-1/2 px-1.5 py-px rounded-full bg-stone-950/75 text-brass-300 text-[9px] font-bold font-mono-num leading-tight pointer-events-none"
          >
            {points}
          </div>
        )}

        {/* Top-Left Corner Index */}
        <div
          className={`absolute top-[4px] left-[4px] sm:top-[5px] sm:left-[5px] w-[14px] sm:w-[17px] flex flex-col items-center leading-none pointer-events-none ${SUIT_TEXT_COLOR[card.suit]}`}
        >
          <span
            className={`font-display font-bold ${
              isTen
                ? 'text-[9.5px] sm:text-[11.5px] tracking-tighter'
                : 'text-[10.5px] sm:text-[13px] tracking-tight'
            }`}
          >
            {shortRank}
          </span>
          <SuitIcon suit={card.suit} className="w-2.5 h-2.5 sm:w-3 sm:h-3 mt-0.5" />
        </div>

        {/* Full-Card SVG Center Artwork */}
        <div className="absolute inset-0 pointer-events-none">
          {renderCardArtwork(card)}
        </div>

        {/* Bottom-Right Rotated Index */}
        <div
          className={`absolute bottom-[4px] right-[4px] sm:bottom-[5px] sm:right-[5px] w-[14px] sm:w-[17px] flex flex-col items-center leading-none rotate-180 pointer-events-none ${SUIT_TEXT_COLOR[card.suit]}`}
        >
          <span
            className={`font-display font-bold ${
              isTen
                ? 'text-[9.5px] sm:text-[11.5px] tracking-tighter'
                : 'text-[10.5px] sm:text-[13px] tracking-tight'
            }`}
          >
            {shortRank}
          </span>
          <SuitIcon suit={card.suit} className="w-2.5 h-2.5 sm:w-3 sm:h-3 mt-0.5" />
        </div>
      </div>
    </InteractiveTag>
  );
};

export const CardBack: React.FC<{size?: 'xs' | 'sm' | 'md'; className?: string}> = ({
  size = 'xs',
  className = '',
}) => {
  const uid = useId();
  const patternId = `rauten-${uid.replace(/:/g, '')}`;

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
        <svg
          viewBox="0 0 60 90"
          className="w-full h-full"
          preserveAspectRatio="xMidYMid slice"
        >
          <defs>
            <pattern
              id={patternId}
              width="12"
              height="16"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(8)"
            >
              <polygon points="6,0 12,8 6,16 0,8" fill="#F8FAFC" opacity="0.92" />
            </pattern>
          </defs>
          <rect width="60" height="90" fill={`url(#${patternId})`} opacity="0.9" />
          <rect
            x="4"
            y="4"
            width="52"
            height="82"
            rx="2"
            fill="none"
            stroke="#F8FAFC"
            strokeWidth="1.1"
            opacity="0.75"
          />
        </svg>
      </div>
    </div>
  );
};

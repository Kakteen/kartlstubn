import {Card, Contract, NonHerzSuit, Rank, Suit} from './types.ts';

export const SUITS: readonly Suit[] = ['eichel', 'gras', 'herz', 'schellen'] as const;

export const NON_HERZ_SUITS: readonly NonHerzSuit[] = ['eichel', 'gras', 'schellen'] as const;

export const RANKS: readonly Rank[] = [
  'sau',
  '10',
  'koenig',
  'ober',
  'unter',
  '9',
  '8',
  '7',
] as const;

export const SUIT_LABELS: Record<Suit, string> = {
  eichel: 'Eichel',
  gras: 'Gras',
  herz: 'Herz',
  schellen: 'Schellen',
};

export const RANK_LABELS: Record<Rank, string> = {
  sau: 'Sau',
  '10': '10er',
  koenig: 'König',
  ober: 'Ober',
  unter: 'Unter',
  '9': '9er',
  '8': '8er',
  '7': '7er',
};

export const RANK_SHORT: Record<Rank, string> = {
  sau: 'A',
  '10': '10',
  koenig: 'K',
  ober: 'O',
  unter: 'U',
  '9': '9',
  '8': '8',
  '7': '7',
};

export const SUIT_ORDER: Record<Suit, number> = {
  eichel: 4,
  gras: 3,
  herz: 2,
  schellen: 1,
};

export const CARD_POINTS: Record<Rank, number> = {
  sau: 11,
  '10': 10,
  koenig: 4,
  ober: 3,
  unter: 2,
  '9': 0,
  '8': 0,
  '7': 0,
};

export function createCard(suit: Suit, rank: Rank): Card {
  return {
    id: `${suit}-${rank}`,
    suit,
    rank,
  };
}

export function createDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push(createCard(suit, rank));
    }
  }
  return deck;
}

export function shuffleDeck(deck: readonly Card[], rng: () => number = Math.random): Card[] {
  const copy = [...deck];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

export function isCardEqual(a: Card, b: Card): boolean {
  return a.suit === b.suit && a.rank === b.rank;
}

export function getCardPoints(card: Card): number {
  return CARD_POINTS[card.rank];
}

export function getTrickPoints(cards: readonly Card[]): number {
  let total = 0;
  for (const card of cards) {
    total += CARD_POINTS[card.rank];
  }
  return total;
}

export function getTrumpSuit(contract: Contract | null): Suit | null {
  if (!contract) return 'herz';
  switch (contract.type) {
    case 'sauspiel':
    case 'ramsch':
      return 'herz';
    case 'farbsolo':
      return contract.suit;
    case 'wenz':
    case 'geier':
    case 'sie':
      return null;
  }
}

export function isTrump(card: Card, contract: Contract | null): boolean {
  if (!contract || contract.type === 'sauspiel' || contract.type === 'ramsch') {
    return card.rank === 'ober' || card.rank === 'unter' || card.suit === 'herz';
  }
  if (contract.type === 'farbsolo') {
    return card.rank === 'ober' || card.rank === 'unter' || card.suit === contract.suit;
  }
  if (contract.type === 'wenz') {
    return card.rank === 'unter';
  }
  if (contract.type === 'geier') {
    return card.rank === 'ober';
  }
  // sie: Ober and Unter are trumps
  return card.rank === 'ober' || card.rank === 'unter';
}

const NON_TRUMP_RANK_STRENGTH: Record<Rank, number> = {
  sau: 8,
  '10': 7,
  koenig: 6,
  ober: 5,
  unter: 4,
  '9': 3,
  '8': 2,
  '7': 1,
};

/**
 * Returns the strict trump strength order (higher wins).
 * Returns 0 if not a trump under the given contract.
 */
export function getTrumpStrength(card: Card, contract: Contract | null): number {
  if (!isTrump(card, contract)) return 0;

  const mode = contract?.type ?? 'sauspiel';
  if (mode === 'wenz') {
    // Only Unter: Eichel > Gras > Herz > Schellen
    return 100 + SUIT_ORDER[card.suit];
  }
  if (mode === 'geier') {
    // Only Ober: Eichel > Gras > Herz > Schellen
    return 100 + SUIT_ORDER[card.suit];
  }
  if (mode === 'sie') {
    if (card.rank === 'ober') return 200 + SUIT_ORDER[card.suit];
    return 100 + SUIT_ORDER[card.suit];
  }

  // Sauspiel, Ramsch, Farbsolo: Ober > Unter > Trump Suit (A, 10, K, 9, 8, 7)
  if (card.rank === 'ober') return 300 + SUIT_ORDER[card.suit];
  if (card.rank === 'unter') return 200 + SUIT_ORDER[card.suit];
  return 100 + NON_TRUMP_RANK_STRENGTH[card.rank];
}

/**
 * Returns all trumps ordered from highest to lowest for the given contract.
 */
export function getOrderedTrumps(contract: Contract): Card[] {
  const deck = createDeck();
  return deck
    .filter((c) => isTrump(c, contract))
    .sort((a, b) => getTrumpStrength(b, contract) - getTrumpStrength(a, contract));
}

export function getNonTrumpStrength(card: Card): number {
  return NON_TRUMP_RANK_STRENGTH[card.rank];
}

/**
 * Sorts a hand cleanly for display: Trumps on the left (strongest first),
 * then Eichel, Gras, Herz, Schellen (strongest first).
 */
export function sortHand(hand: readonly Card[], contract: Contract | null): Card[] {
  return [...hand].sort((a, b) => {
    const aTrump = isTrump(a, contract);
    const bTrump = isTrump(b, contract);
    if (aTrump && !bTrump) return -1;
    if (!aTrump && bTrump) return 1;
    if (aTrump && bTrump) {
      return getTrumpStrength(b, contract) - getTrumpStrength(a, contract);
    }
    const suitDiff = SUIT_ORDER[b.suit] - SUIT_ORDER[a.suit];
    if (suitDiff !== 0) return suitDiff;
    return getNonTrumpStrength(b) - getNonTrumpStrength(a);
  });
}

export function formatCardName(card: Card): string {
  return `${SUIT_LABELS[card.suit]} ${RANK_LABELS[card.rank]}`;
}

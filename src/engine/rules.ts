import {
  NON_HERZ_SUITS,
  SUITS,
  SUIT_LABELS,
  getNonTrumpStrength,
  getTrumpStrength,
  isCardEqual,
  isTrump,
} from './deck.ts';
import {
  BidOption,
  Card,
  Contract,
  GameState,
  LobbyRules,
  NonHerzSuit,
  SeatIndex,
  TrickPlay,
} from './types.ts';

export function nextSeat(seat: SeatIndex): SeatIndex {
  return ((seat + 1) % 4) as SeatIndex;
}

export function seatDistanceFromVorhand(seat: SeatIndex, dealer: SeatIndex): number {
  const vorhand = nextSeat(dealer);
  return (seat - vorhand + 4) % 4;
}

export function hasSieHand(hand: readonly Card[]): boolean {
  const obers = hand.filter((c) => c.rank === 'ober').length;
  const unters = hand.filter((c) => c.rank === 'unter').length;
  return obers === 4 && unters === 4;
}

export function canCallSuit(hand: readonly Card[], suit: NonHerzSuit): boolean {
  const sauspielContract: Contract = {type: 'sauspiel', calledSuit: suit};
  const hasAce = hand.some((c) => c.suit === suit && c.rank === 'sau');
  if (hasAce) return false;
  return hand.some((c) => c.suit === suit && !isTrump(c, sauspielContract));
}

export function getCallableSuits(hand: readonly Card[]): NonHerzSuit[] {
  return NON_HERZ_SUITS.filter((suit) => canCallSuit(hand, suit));
}

/**
 * Class hierarchy for Schafkopf bidding:
 * Sie (7) > Farbsolo Tout (6) > Wenz Tout (5) > Geier Tout (4)
 * > Farbsolo (3) > Wenz (2) > Geier (1) > Sauspiel (0) > Pass (-1)
 */
export function getBidClassRank(bid: BidOption): number {
  switch (bid.type) {
    case 'pass':
      return -1;
    case 'sauspiel':
      return 0;
    case 'geier':
      return bid.tout ? 4 : 1;
    case 'wenz':
      return bid.tout ? 5 : 2;
    case 'farbsolo':
      return bid.tout ? 6 : 3;
    case 'sie':
      return 7;
  }
}

export function canBidBeatOrMatch(
  candidate: Exclude<BidOption, {type: 'pass'}>,
  candidateSeat: SeatIndex,
  currentHighest: Exclude<BidOption, {type: 'pass'}> | null,
  currentHighestSeat: SeatIndex | null,
  dealer: SeatIndex,
): boolean {
  if (!currentHighest || currentHighestSeat === null) return true;
  if (candidateSeat === currentHighestSeat) return false;

  const candRank = getBidClassRank(candidate);
  const currRank = getBidClassRank(currentHighest);
  if (candRank > currRank) return true;
  if (candRank < currRank) return false;

  // Same game class: earlier seat from Vorhand wins!
  return (
    seatDistanceFromVorhand(candidateSeat, dealer) <
    seatDistanceFromVorhand(currentHighestSeat, dealer)
  );
}

export function getAllPossibleBidsForHand(
  hand: readonly Card[],
  rules: LobbyRules,
): Exclude<BidOption, {type: 'pass'}>[] {
  const options: Exclude<BidOption, {type: 'pass'}>[] = [];

  for (const suit of getCallableSuits(hand)) {
    options.push({type: 'sauspiel', calledSuit: suit});
  }

  if (rules.geier) {
    options.push({type: 'geier', tout: false});
  }

  options.push({type: 'wenz', tout: false});

  for (const suit of SUITS) {
    options.push({type: 'farbsolo', suit, tout: false});
  }

  if (rules.tout) {
    if (rules.geier) {
      options.push({type: 'geier', tout: true});
    }
    options.push({type: 'wenz', tout: true});
    for (const suit of SUITS) {
      options.push({type: 'farbsolo', suit, tout: true});
    }
  }

  if (rules.sie && hasSieHand(hand)) {
    options.push({type: 'sie'});
  }

  return options;
}

export function getLegalBids(state: GameState, seat: SeatIndex): BidOption[] {
  if (state.phase !== 'bidding' || state.currentTurn !== seat || state.passedBidding[seat]) {
    return [];
  }

  const hand = state.hands[seat];
  const all = getAllPossibleBidsForHand(hand, state.rules);
  const validContracts = all.filter((bid) =>
    canBidBeatOrMatch(bid, seat, state.highestBid, state.highestBidder, state.dealer),
  );

  return [{type: 'pass'}, ...validContracts];
}

export function bidToContract(bid: Exclude<BidOption, {type: 'pass'}>): Contract {
  return {...bid};
}

export function formatContractName(contract: Contract): string {
  switch (contract.type) {
    case 'sauspiel':
      return `Sauspiel auf die ${SUIT_LABELS[contract.calledSuit]}-Sau`;
    case 'wenz':
      return contract.tout ? 'Wenz Tout' : 'Wenz';
    case 'geier':
      return contract.tout ? 'Geier Tout' : 'Geier';
    case 'farbsolo':
      return contract.tout
        ? `${SUIT_LABELS[contract.suit]}-Solo Tout`
        : `${SUIT_LABELS[contract.suit]}-Solo`;
    case 'sie':
      return 'Sie';
    case 'ramsch':
      return 'Ramsch';
  }
}

export function formatBidShort(bid: BidOption): string {
  if (bid.type === 'pass') return 'Weiter';
  if (bid.type === 'sauspiel') return `Sauspiel (${SUIT_LABELS[bid.calledSuit]})`;
  return formatContractName(bid);
}

/**
 * Determines which cards a player is legally allowed to play in the current trick.
 * Enforces Farbzwang, Trumpfzwang, and Sauspiel Ruf-Sau rules:
 * - Zugabepflicht when the called suit is led (unless already escaped)
 * - Schmierverbot (cannot discard the called Ace when void, unless last card in hand)
 * - Davonlaufen (allowed to lead another non-trump card of the called suit only if holding >= 4 non-trump cards of that suit)
 */
export function getLegalCards(state: GameState, seat: SeatIndex): Card[] {
  if (state.phase !== 'playing' || state.currentTurn !== seat || !state.contract) {
    return [];
  }

  const hand = state.hands[seat];
  if (hand.length === 0) return [];
  if (hand.length === 1) return [...hand];

  const contract = state.contract;
  const trick = state.currentTrick;

  const calledSuit: NonHerzSuit | null =
    contract.type === 'sauspiel' ? contract.calledSuit : null;
  const calledAce: Card | null = calledSuit
    ? {id: `${calledSuit}-sau`, suit: calledSuit, rank: 'sau'}
    : null;
  const holdsCalledAce =
    calledAce !== null && hand.some((c) => isCardEqual(c, calledAce));
  const calledAceLocked =
    holdsCalledAce && !state.calledAcePlayed && !state.calledAceEscaped;

  // Leading a trick
  if (trick.plays.length === 0) {
    if (!calledAceLocked || !calledSuit || !calledAce) {
      return [...hand];
    }

    const calledSuitNonTrumps = hand.filter(
      (c) => c.suit === calledSuit && !isTrump(c, contract),
    );
    // Davonlaufen allowed if holding >= 4 non-trump cards of the called suit
    if (calledSuitNonTrumps.length >= 4) {
      return [...hand];
    }

    // Cannot lead another non-trump card of the called suit while holding the locked Ruf-Sau
    return hand.filter(
      (c) =>
        !(c.suit === calledSuit && !isTrump(c, contract) && c.rank !== 'sau'),
    );
  }

  // Following an existing trick
  const leadCard = trick.plays[0].card;
  const leadIsTrump = isTrump(leadCard, contract);

  if (leadIsTrump) {
    const trumpsInHand = hand.filter((c) => isTrump(c, contract));
    if (trumpsInHand.length > 0) {
      return trumpsInHand;
    }
    // Void in trump: can discard anything except locked Ruf-Sau (Schmierverbot)
    if (calledAceLocked && calledAce) {
      const withoutCalledAce = hand.filter((c) => !isCardEqual(c, calledAce));
      if (withoutCalledAce.length > 0) return withoutCalledAce;
    }
    return [...hand];
  }

  // Lead card is a non-trump suit
  const leadSuit = leadCard.suit;

  // If the called suit was led and player holds the locked Ruf-Sau -> MUST play the Ruf-Sau!
  if (calledAceLocked && calledAce && leadSuit === calledSuit) {
    return hand.filter((c) => isCardEqual(c, calledAce));
  }

  // Normal Farbzwang (non-trump cards of leadSuit)
  const matchingSuitCards = hand.filter(
    (c) => c.suit === leadSuit && !isTrump(c, contract),
  );
  if (matchingSuitCards.length > 0) {
    return matchingSuitCards;
  }

  // Void in led suit: can play trump or discard, except locked Ruf-Sau (Schmierverbot)
  if (calledAceLocked && calledAce) {
    const withoutCalledAce = hand.filter((c) => !isCardEqual(c, calledAce));
    if (withoutCalledAce.length > 0) return withoutCalledAce;
  }
  return [...hand];
}

/**
 * Determines which play wins a completed 4-card trick.
 */
export function determineTrickWinner(
  plays: readonly TrickPlay[],
  contract: Contract,
): SeatIndex {
  let winningPlay = plays[0];
  const leadIsTrump = isTrump(winningPlay.card, contract);
  const leadSuit = winningPlay.card.suit;

  for (let i = 1; i < plays.length; i++) {
    const challenger = plays[i];
    const winTrump = isTrump(winningPlay.card, contract);
    const chalTrump = isTrump(challenger.card, contract);

    if (chalTrump && !winTrump) {
      winningPlay = challenger;
    } else if (chalTrump && winTrump) {
      if (getTrumpStrength(challenger.card, contract) > getTrumpStrength(winningPlay.card, contract)) {
        winningPlay = challenger;
      }
    } else if (!winTrump && !leadIsTrump && challenger.card.suit === leadSuit) {
      if (getNonTrumpStrength(challenger.card) > getNonTrumpStrength(winningPlay.card)) {
        winningPlay = challenger;
      }
    }
  }

  return winningPlay.seat;
}

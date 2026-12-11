import {
  SUITS,
  getCardPoints,
  getNonTrumpStrength,
  getOrderedTrumps,
  getTrumpStrength,
  isCardEqual,
  isTrump,
} from './deck.ts';
import {determineTrickWinner, getBidClassRank, nextSeat} from './rules.ts';
import {
  BidOption,
  BotDifficulty,
  Card,
  Contract,
  NonHerzSuit,
  PlayerView,
  SeatIndex,
  Suit,
  TrickPlay,
} from './types.ts';

function getPlayedCards(view: PlayerView): Card[] {
  const played: Card[] = [];
  for (const trick of view.completedTricks) {
    for (const play of trick.plays) {
      played.push(play.card);
    }
  }
  for (const play of view.currentTrick.plays) {
    played.push(play.card);
  }
  return played;
}

function getUnplayedHigherTrumpsCount(
  card: Card,
  contract: Contract,
  view: PlayerView,
): number {
  const ordered = getOrderedTrumps(contract);
  const myStrength = getTrumpStrength(card, contract);
  const played = getPlayedCards(view);

  let higherUnseen = 0;
  for (const t of ordered) {
    if (getTrumpStrength(t, contract) <= myStrength) break;
    const inMyHand = view.myHand.some((c) => isCardEqual(c, t));
    const alreadyPlayed = played.some((c) => isCardEqual(c, t));
    if (!inMyHand && !alreadyPlayed) {
      higherUnseen++;
    }
  }
  return higherUnseen;
}

function isPartnerKnown(view: PlayerView, seat: SeatIndex): boolean {
  if (!view.contract) return false;
  if (view.contract.type === 'ramsch') return false;
  if (seat === view.mySeat) return true;

  if (view.contract.type !== 'sauspiel') {
    // 1 vs 3: defenders are all partners to each other
    if (view.mySeat === view.declarerSeat) return false;
    return seat !== view.declarerSeat;
  }

  // Sauspiel (2 vs 2)
  const calledSuit = view.contract.calledSuit;
  const iHoldCalledAce = view.myHand.some(
    (c) => c.suit === calledSuit && c.rank === 'sau',
  );

  // If I am declarer and partner is revealed
  if (view.mySeat === view.declarerSeat) {
    return view.publicPartnerSeat === seat;
  }

  // If I hold the called Ace, I know declarer is my partner!
  if (iHoldCalledAce) {
    return seat === view.declarerSeat;
  }

  // If I am a defender and partner is publicly revealed, the remaining seat is my partner
  if (view.publicPartnerSeat !== null) {
    return seat !== view.declarerSeat && seat !== view.publicPartnerSeat;
  }

  return false;
}

function isDefinitelyOpponent(view: PlayerView, seat: SeatIndex): boolean {
  if (!view.contract) return false;
  if (view.contract.type === 'ramsch') return seat !== view.mySeat;
  if (seat === view.mySeat) return false;

  if (view.contract.type !== 'sauspiel') {
    if (view.mySeat === view.declarerSeat) return true;
    return seat === view.declarerSeat;
  }

  const calledSuit = view.contract.calledSuit;
  const iHoldCalledAce = view.myHand.some(
    (c) => c.suit === calledSuit && c.rank === 'sau',
  );

  if (view.mySeat === view.declarerSeat) {
    if (view.publicPartnerSeat !== null) {
      return seat !== view.publicPartnerSeat;
    }
    return false; // unknown yet
  }

  if (iHoldCalledAce) {
    return seat !== view.declarerSeat;
  }

  if (seat === view.declarerSeat) return true;
  if (view.publicPartnerSeat !== null) {
    return seat === view.publicPartnerSeat;
  }
  return false;
}

function scoreSauspielHand(hand: readonly Card[], calledSuit: NonHerzSuit): number {
  const contract: Contract = {type: 'sauspiel', calledSuit};
  const trumps = hand.filter((c) => isTrump(c, contract));
  const obers = hand.filter((c) => c.rank === 'ober').length;
  const unters = hand.filter((c) => c.rank === 'unter').length;
  const standingAces = hand.filter(
    (c) => c.rank === 'sau' && !isTrump(c, contract) && c.suit !== calledSuit,
  ).length;
  const herzCount = hand.filter((c) => c.suit === 'herz' && c.rank !== 'ober' && c.rank !== 'unter').length;
  const calledSuitCards = hand.filter((c) => c.suit === calledSuit && !isTrump(c, contract)).length;

  // Prefer having a short called suit (1 card) and plenty of trumps
  let score = trumps.length * 14 + obers * 12 + unters * 8 + standingAces * 14 + herzCount * 2;
  if (calledSuitCards === 1) score += 8;
  if (calledSuitCards >= 3) score -= 6;
  return score;
}

function scoreFarbsoloHand(hand: readonly Card[], suit: Suit): number {
  const contract: Contract = {type: 'farbsolo', suit, tout: false};
  const trumps = hand.filter((c) => isTrump(c, contract));
  const topObers = hand.filter((c) => c.rank === 'ober' && (c.suit === 'eichel' || c.suit === 'gras')).length;
  const obers = hand.filter((c) => c.rank === 'ober').length;
  const unters = hand.filter((c) => c.rank === 'unter').length;
  const standingAces = hand.filter((c) => c.rank === 'sau' && !isTrump(c, contract)).length;

  // Need ~6+ trumps or 5 strong trumps + standing Aces
  return trumps.length * 16 + obers * 11 + topObers * 6 + unters * 7 + standingAces * 15;
}

function scoreWenzHand(hand: readonly Card[]): number {
  const unters = hand.filter((c) => c.rank === 'unter');
  const hasEichelUnter = unters.some((c) => c.suit === 'eichel');
  const hasGrasUnter = unters.some((c) => c.suit === 'gras');
  const aces = hand.filter((c) => c.rank === 'sau').length;
  const guardedTens = hand.filter(
    (c) => c.rank === '10' && hand.some((a) => a.suit === c.suit && a.rank === 'sau'),
  ).length;

  let score = unters.length * 22 + aces * 16 + guardedTens * 10;
  if (hasEichelUnter) score += 10;
  if (hasGrasUnter) score += 6;
  return score;
}

function scoreGeierHand(hand: readonly Card[]): number {
  const obers = hand.filter((c) => c.rank === 'ober');
  const hasEichelOber = obers.some((c) => c.suit === 'eichel');
  const aces = hand.filter((c) => c.rank === 'sau').length;
  const guardedTens = hand.filter(
    (c) => c.rank === '10' && hand.some((a) => a.suit === c.suit && a.rank === 'sau'),
  ).length;

  let score = obers.length * 22 + aces * 16 + guardedTens * 10;
  if (hasEichelOber) score += 10;
  return score;
}

export function chooseBotKnock(view: PlayerView, difficulty: BotDifficulty): boolean {
  const hand = view.myHand; // first 4 cards during knocking
  const obers = hand.filter((c) => c.rank === 'ober').length;
  const unters = hand.filter((c) => c.rank === 'unter').length;
  const aces = hand.filter((c) => c.rank === 'sau').length;
  const trumps = hand.filter((c) => c.rank === 'ober' || c.rank === 'unter' || c.suit === 'herz').length;

  if (difficulty === 'leicht') {
    return trumps >= 4 || (obers >= 2 && aces >= 1);
  }
  if (difficulty === 'mittel') {
    return obers + unters >= 3 || (obers >= 2 && aces >= 1) || trumps === 4;
  }
  // schwer: sharp knock when having strong solo/sauspiel potential
  return (obers >= 2 && trumps >= 3) || obers + unters >= 3 || (trumps >= 3 && aces >= 1 && obers >= 1);
}

export function chooseBotBid(view: PlayerView, difficulty: BotDifficulty): BidOption {
  const legal = view.legalBids;
  if (legal.length <= 1) return {type: 'pass'};

  // Always play Sie if available
  const sie = legal.find((b) => b.type === 'sie');
  if (sie) return sie;

  const hand = view.myHand;

  // Thresholds calibrated against bot-vs-bot win rates (score bands):
  // Farbsolo reaches ~50% at score 140, Sauspiel at ~100, Wenz only with
  // almost all Unter. Bidding below these loses money in the long run.
  const soloThreshold = difficulty === 'schwer' ? 138 : difficulty === 'mittel' ? 146 : 154;
  const soloToutThreshold = difficulty === 'schwer' ? 168 : difficulty === 'mittel' ? 176 : 186;
  const wenzThreshold = difficulty === 'schwer' ? 106 : difficulty === 'mittel' ? 114 : 124;
  const wenzToutThreshold = difficulty === 'schwer' ? 128 : 136;
  const geierThreshold = difficulty === 'schwer' ? 104 : difficulty === 'mittel' ? 112 : 122;
  const geierToutThreshold = difficulty === 'schwer' ? 126 : 134;
  const sauspielThreshold = difficulty === 'schwer' ? 96 : difficulty === 'mittel' ? 104 : 112;

  const passes = (bid: BidOption): boolean => {
    switch (bid.type) {
      case 'farbsolo':
        return (
          scoreFarbsoloHand(hand, bid.suit) >= (bid.tout ? soloToutThreshold : soloThreshold)
        );
      case 'wenz':
        return scoreWenzHand(hand) >= (bid.tout ? wenzToutThreshold : wenzThreshold);
      case 'geier':
        return scoreGeierHand(hand) >= (bid.tout ? geierToutThreshold : geierThreshold);
      case 'sauspiel':
        return scoreSauspielHand(hand, bid.calledSuit) >= sauspielThreshold;
      default:
        return false;
    }
  };

  // Highest legal bid class that passes its own threshold wins. This mirrors
  // the bidding hierarchy: a bot that can safely play Solo should not settle
  // for a Sauspiel, and a bot without a Solo hand must not drift into one
  // just because several weak hands are compared by raw margin.
  let bestBid: BidOption = {type: 'pass'};
  let bestRank = -1;
  for (const bid of legal) {
    if (bid.type === 'pass' || !passes(bid)) continue;
    const rank = getBidClassRank(bid);
    if (rank > bestRank) {
      bestRank = rank;
      bestBid = bid;
    }
  }

  if (bestBid.type === 'pass' && difficulty === 'leicht') {
    // Easy bots occasionally play a looser Sauspiel (still near break-even).
    const sauspiels = legal.filter(
      (b): b is Extract<BidOption, {type: 'sauspiel'}> => b.type === 'sauspiel',
    );
    if (sauspiels.length > 0) {
      const top = [...sauspiels].sort(
        (a, b) => scoreSauspielHand(hand, b.calledSuit) - scoreSauspielHand(hand, a.calledSuit),
      )[0];
      if (scoreSauspielHand(hand, top.calledSuit) >= 92) {
        return top;
      }
    }
  }

  return bestBid;
}

export function chooseBotKontra(view: PlayerView, difficulty: BotDifficulty): boolean {
  if (!view.canKontra || !view.contract) return false;
  const hand = view.myHand;
  const trumps = hand.filter((c) => isTrump(c, view.contract));
  const obers = hand.filter((c) => c.rank === 'ober').length;
  const aces = hand.filter((c) => c.rank === 'sau' && !isTrump(c, view.contract)).length;

  if (view.contract.type === 'sauspiel') {
    const threshold = difficulty === 'schwer' ? 5 : 4;
    return trumps.length >= threshold && obers >= 2 && aces >= 1;
  }
  // Against Solo/Wenz/Geier: need strong trump control
  return trumps.length >= 3 && (obers >= 2 || aces >= 2);
}

export function chooseBotRe(view: PlayerView, difficulty: BotDifficulty): boolean {
  if (!view.canRe || !view.contract) return false;
  const hand = view.myHand;
  if (view.contract.type === 'farbsolo') {
    return scoreFarbsoloHand(hand, view.contract.suit) >= (difficulty === 'schwer' ? 152 : 142);
  }
  if (view.contract.type === 'wenz') {
    return scoreWenzHand(hand) >= 118;
  }
  if (view.contract.type === 'geier') {
    return scoreGeierHand(hand) >= 116;
  }
  return scoreSauspielHand(hand, view.contract.type === 'sauspiel' ? view.contract.calledSuit : 'eichel') >= 116;
}

export function chooseBotCard(view: PlayerView, difficulty: BotDifficulty): Card {
  const legal = view.legalCards;
  if (legal.length === 1) return legal[0];
  if (!view.contract) return legal[0];

  const contract = view.contract;
  const trick = view.currentTrick;

  if (difficulty === 'leicht') {
    // Simple greedy/random-free deterministic baseline
    if (trick.plays.length === 0) {
      const aces = legal.filter((c) => c.rank === 'sau' && !isTrump(c, contract));
      if (aces.length > 0) return aces[0];
      return legal[legal.length - 1];
    }
    return pickLowestValueCard(legal, contract);
  }

  // Medium & Hard heuristic engine
  if (trick.plays.length === 0) {
    return chooseLeadCard(view, legal, contract, difficulty);
  }
  return chooseFollowCard(view, legal, contract, difficulty);
}

function pickLowestValueCard(cards: readonly Card[], contract: Contract): Card {
  return [...cards].sort((a, b) => {
    const ptsDiff = getCardPoints(a) - getCardPoints(b);
    if (ptsDiff !== 0) return ptsDiff;
    const trumpDiff = (isTrump(a, contract) ? 1 : 0) - (isTrump(b, contract) ? 1 : 0);
    if (trumpDiff !== 0) return trumpDiff;
    return getNonTrumpStrength(a) - getNonTrumpStrength(b);
  })[0];
}

function chooseLeadCard(
  view: PlayerView,
  legal: readonly Card[],
  contract: Contract,
  difficulty: BotDifficulty,
): Card {
  const mySeat = view.mySeat;
  const isDeclarer = mySeat === view.declarerSeat;

  // In Ramsch: try to dump low-risk non-trumps or low trumps, avoid winning high-point tricks
  if (contract.type === 'ramsch') {
    return [...legal].sort((a, b) => {
      const aStrength = isTrump(a, contract) ? getTrumpStrength(a, contract) : getNonTrumpStrength(a);
      const bStrength = isTrump(b, contract) ? getTrumpStrength(b, contract) : getNonTrumpStrength(b);
      return aStrength - bStrength;
    })[0];
  }

  // Sauspiel / Solo / Wenz / Geier
  // 1. If I hold a non-trump Ace (not the called Ace unless escaping/wanted), lead standing Ace early!
  const freeAces = legal.filter(
    (c) =>
      c.rank === 'sau' &&
      !isTrump(c, contract) &&
      !(contract.type === 'sauspiel' && c.suit === contract.calledSuit),
  );
  if (freeAces.length > 0 && view.completedTricks.length <= 3) {
    return freeAces[0];
  }

  // 2. If I am defender in Sauspiel and calledAce hasn't fallen yet -> search the Ruf-Sau!
  if (
    contract.type === 'sauspiel' &&
    !isDeclarer &&
    !view.calledAcePlayed &&
    view.mySeat !== view.publicPartnerSeat
  ) {
    const holdsCalledAce = view.myHand.some(
      (c) => c.suit === contract.calledSuit && c.rank === 'sau',
    );
    if (!holdsCalledAce) {
      const searchCards = legal.filter(
        (c) => c.suit === contract.calledSuit && !isTrump(c, contract),
      );
      if (searchCards.length > 0) {
        // Lead smallest non-trump card of the called suit to force the Sau out
        return [...searchCards].sort((a, b) => getNonTrumpStrength(a) - getNonTrumpStrength(b))[0];
      }
    }
  }

  // 3. If I am declarer, draw trumps with strongest trump (if boss or strong)
  const trumps = legal.filter((c) => isTrump(c, contract));
  if (isDeclarer && trumps.length > 0) {
    const sortedTrumps = [...trumps].sort(
      (a, b) => getTrumpStrength(b, contract) - getTrumpStrength(a, contract),
    );
    const highest = sortedTrumps[0];
    if (
      difficulty === 'schwer' &&
      getUnplayedHigherTrumpsCount(highest, contract, view) === 0
    ) {
      return highest;
    }
    if (trumps.length >= 2) {
      return sortedTrumps[0];
    }
  }

  // 4. If I am Sauspiel partner with calledAce, lead calledAce if early to clear
  if (contract.type === 'sauspiel' && !view.calledAcePlayed) {
    const calledAce = legal.find(
      (c) => c.suit === contract.calledSuit && c.rank === 'sau',
    );
    if (calledAce && view.completedTricks.length <= 2) {
      return calledAce;
    }
  }

  // 5. Otherwise lead a low non-trump card to avoid bleeding trumps or points
  const nonTrumps = legal.filter((c) => !isTrump(c, contract));
  if (nonTrumps.length > 0) {
    return pickLowestValueCard(nonTrumps, contract);
  }

  return pickLowestValueCard(legal, contract);
}

function chooseFollowCard(
  view: PlayerView,
  legal: readonly Card[],
  contract: Contract,
  difficulty: BotDifficulty,
): Card {
  const plays = view.currentTrick.plays;
  const currentWinnerSeat = determineTrickWinner(plays, contract);
  const currentTrickPoints = plays.reduce((acc, p) => acc + getCardPoints(p.card), 0);
  const isLastToPlay = plays.length === 3;

  // Ramsch: duck under current winner if possible; if forced to win, take with highest/cleanest
  if (contract.type === 'ramsch') {
    const nonWinning = legal.filter((c) => {
      const simulated: TrickPlay[] = [...plays, {seat: view.mySeat, card: c}];
      return determineTrickWinner(simulated, contract) !== view.mySeat;
    });
    if (nonWinning.length > 0) {
      // Throw highest-point card that still loses the trick!
      return [...nonWinning].sort((a, b) => getCardPoints(b) - getCardPoints(a))[0];
    }
    return pickLowestValueCard(legal, contract);
  }

  const partnerWinning = isPartnerKnown(view, currentWinnerSeat);
  const winningCards = legal.filter((c) => {
    const simulated: TrickPlay[] = [...plays, {seat: view.mySeat, card: c}];
    return determineTrickWinner(simulated, contract) === view.mySeat;
  });

  // Check if partner is winning and either I am last to play or partner played boss card
  const currentWinningCard = plays.find((p) => p.seat === currentWinnerSeat)!.card;
  const partnerLikelySafe =
    partnerWinning &&
    (isLastToPlay ||
      (difficulty === 'schwer' &&
        isTrump(currentWinningCard, contract) &&
        getUnplayedHigherTrumpsCount(currentWinningCard, contract, view) === 0));

  if (partnerLikelySafe) {
    // Schmieren! Throw highest value non-trump card (10 or Sau), or if none, non-vital high card
    const nonTrumpHigh = [...legal]
      .filter((c) => !isTrump(c, contract))
      .sort((a, b) => getCardPoints(b) - getCardPoints(a));
    if (nonTrumpHigh.length > 0 && getCardPoints(nonTrumpHigh[0]) >= 4) {
      return nonTrumpHigh[0];
    }
    // Or smear Herz 10/Sau if we have spare trumps and trick is safe
    const highestPoints = [...legal].sort((a, b) => getCardPoints(b) - getCardPoints(a));
    if (getCardPoints(highestPoints[0]) >= 10) {
      return highestPoints[0];
    }
    return pickLowestValueCard(legal, contract);
  }

  // Opponent is winning or partner might get overtrumped
  if (winningCards.length > 0) {
    const worthWinning =
      currentTrickPoints >= 10 ||
      isDefinitelyOpponent(view, currentWinnerSeat) ||
      isLastToPlay;

    if (worthWinning) {
      if (isLastToPlay) {
        // Win as cheaply as possible!
        return pickLowestWinningCard(winningCards, contract);
      }
      // Middle seat: win with boss card if trick is juicy (>= 11 points), else moderate winner
      if (currentTrickPoints >= 11 && difficulty === 'schwer') {
        const boss = winningCards.find(
          (c) => isTrump(c, contract) && getUnplayedHigherTrumpsCount(c, contract, view) === 0,
        );
        if (boss) return boss;
      }
      return pickLowestWinningCard(winningCards, contract);
    }
  }

  // Cannot win (or not worth winning): throw lowest-point card ("Spatzen" 7/8/9)
  return pickLowestValueCard(legal, contract);
}

function pickLowestWinningCard(cards: readonly Card[], contract: Contract): Card {
  return [...cards].sort((a, b) => {
    const aTrump = isTrump(a, contract);
    const bTrump = isTrump(b, contract);
    if (aTrump !== bTrump) return aTrump ? 1 : -1;
    if (aTrump && bTrump) {
      return getTrumpStrength(a, contract) - getTrumpStrength(b, contract);
    }
    return getNonTrumpStrength(a) - getNonTrumpStrength(b);
  })[0];
}

export function suggestHumanBid(view: PlayerView): BidOption {
  return chooseBotBid(view, 'schwer');
}

export function suggestHumanCard(view: PlayerView): Card {
  return chooseBotCard(view, 'schwer');
}

export function getNextBidSummary(bids: readonly (BidOption | null)[]): number {
  let highest = -1;
  for (const b of bids) {
    if (b) {
      const r = getBidClassRank(b);
      if (r > highest) highest = r;
    }
  }
  return highest;
}

export function getAllSuitOptions(): readonly Suit[] {
  return SUITS;
}

export function getRemainingSeatsCount(seat: SeatIndex, target: SeatIndex): number {
  let c = 0;
  let cur = seat;
  while (cur !== target && c < 4) {
    cur = nextSeat(cur);
    c++;
  }
  return c;
}

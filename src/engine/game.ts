import {
  createDeck,
  getTrickPoints,
  isCardEqual,
  isTrump,
  shuffleDeck,
  sortHand,
} from './deck.ts';
import {
  bidToContract,
  determineTrickWinner,
  getLegalBids,
  getLegalCards,
  nextSeat,
} from './rules.ts';
import {DEFAULT_TARIFF, calculateRoundResult} from './scoring.ts';
import {
  BidOption,
  Card,
  Contract,
  GameAction,
  GameState,
  LobbyRules,
  PlayerView,
  SeatIndex,
  TariffConfig,
} from './types.ts';

export const DEFAULT_RULES: LobbyRules = {
  ramsch: true,
  klopfen: true,
  kontraRe: true,
  tout: true,
  sie: true,
  geier: true,
};

export interface CreateRoundOptions {
  roundNumber?: number;
  dealer?: SeatIndex;
  rules?: LobbyRules;
  tariff?: TariffConfig;
  rng?: () => number;
  presetHands?: [Card[], Card[], Card[], Card[]];
}

export function createRoundState(options: CreateRoundOptions = {}): GameState {
  const roundNumber = options.roundNumber ?? 1;
  const dealer = options.dealer ?? 0;
  const rules = options.rules ? {...options.rules} : {...DEFAULT_RULES};
  const tariff = options.tariff ? {...options.tariff} : {...DEFAULT_TARIFF};

  let hands: [Card[], Card[], Card[], Card[]];
  if (options.presetHands) {
    hands = [
      [...options.presetHands[0]],
      [...options.presetHands[1]],
      [...options.presetHands[2]],
      [...options.presetHands[3]],
    ];
  } else {
    const shuffled = shuffleDeck(createDeck(), options.rng);
    hands = [
      shuffled.slice(0, 8),
      shuffled.slice(8, 16),
      shuffled.slice(16, 24),
      shuffled.slice(24, 32),
    ];
  }

  const initialHands: [Card[], Card[], Card[], Card[]] = [
    [...hands[0]],
    [...hands[1]],
    [...hands[2]],
    [...hands[3]],
  ];

  const vorhand = nextSeat(dealer);

  return {
    roundNumber,
    dealer,
    phase: rules.klopfen ? 'knocking' : 'bidding',
    rules,
    tariff,
    hands,
    initialHands,
    currentTurn: vorhand,
    knockDecisions: [null, null, null, null],
    bids: [null, null, null, null],
    passedBidding: [false, false, false, false],
    highestBid: null,
    highestBidder: null,
    kontraBy: null,
    reBy: null,
    kontraChecked: [false, false, false, false],
    reChecked: false,
    contract: null,
    declarerSeat: null,
    partnerSeat: null,
    calledAcePlayed: false,
    calledAceEscaped: false,
    currentTrick: {
      leader: vorhand,
      plays: [],
      winner: null,
      points: 0,
    },
    completedTricks: [],
    result: null,
  };
}

export function needsRedeal(state: GameState): boolean {
  return state.phase === 'finished' && state.result === null && state.contract === null;
}

function sameBid(a: BidOption, b: BidOption): boolean {
  if (a.type !== b.type) return false;
  if (a.type === 'pass' && b.type === 'pass') return true;
  if (a.type === 'sauspiel' && b.type === 'sauspiel') {
    return a.calledSuit === b.calledSuit;
  }
  if (a.type === 'wenz' && b.type === 'wenz') return a.tout === b.tout;
  if (a.type === 'geier' && b.type === 'geier') return a.tout === b.tout;
  if (a.type === 'farbsolo' && b.type === 'farbsolo') {
    return a.suit === b.suit && a.tout === b.tout;
  }
  if (a.type === 'sie' && b.type === 'sie') return true;
  return false;
}

function findPartnerSeat(
  hands: readonly [Card[], Card[], Card[], Card[]],
  contract: Contract,
): SeatIndex | null {
  if (contract.type !== 'sauspiel') return null;
  for (let s = 0; s < 4; s++) {
    if (hands[s].some((c) => c.suit === contract.calledSuit && c.rank === 'sau')) {
      return s as SeatIndex;
    }
  }
  return null;
}

function findNextUncheckedDefender(
  state: GameState,
  fromSeat: SeatIndex,
  checked: readonly [boolean, boolean, boolean, boolean],
): SeatIndex | null {
  let cursor = fromSeat;
  for (let i = 0; i < 4; i++) {
    if (
      cursor !== state.declarerSeat &&
      cursor !== state.partnerSeat &&
      !checked[cursor]
    ) {
      return cursor;
    }
    cursor = nextSeat(cursor);
  }
  return null;
}

function finalizeBidding(
  state: GameState,
  winningBid: Exclude<BidOption, {type: 'pass'}>,
  winner: SeatIndex,
): GameState {
  const contract = bidToContract(winningBid);
  const partnerSeat = findPartnerSeat(state.hands, contract);
  const knockCount = state.knockDecisions.filter((k) => k === true).length;

  if (contract.type === 'sie') {
    const result = calculateRoundResult({
      contract,
      declarerSeat: winner,
      partnerSeat: null,
      initialHands: state.initialHands,
      completedTricks: [],
      knockCount,
      kontraCalled: false,
      reCalled: false,
      tariff: state.tariff,
    });
    return {
      ...state,
      phase: 'finished',
      contract,
      declarerSeat: winner,
      partnerSeat: null,
      result,
    };
  }

  const vorhand = nextSeat(state.dealer);
  if (state.rules.kontraRe) {
    const checked: [boolean, boolean, boolean, boolean] = [false, false, false, false];
    const tempState: GameState = {
      ...state,
      contract,
      declarerSeat: winner,
      partnerSeat,
      kontraChecked: checked,
    };
    const firstDefender = findNextUncheckedDefender(tempState, vorhand, checked);
    if (firstDefender !== null) {
      return {
        ...tempState,
        phase: 'kontra',
        currentTurn: firstDefender,
      };
    }
  }

  return {
    ...state,
    phase: 'playing',
    contract,
    declarerSeat: winner,
    partnerSeat,
    currentTurn: vorhand,
    currentTrick: {
      leader: vorhand,
      plays: [],
      winner: null,
      points: 0,
    },
  };
}

export function applyAction(state: GameState, action: GameAction): GameState {
  if (state.phase === 'finished') {
    throw new Error('Runde ist bereits beendet');
  }

  if (action.seat !== state.currentTurn) {
    throw new Error(`Ungültiger Spieler am Zug: erwartet ${state.currentTurn}, erhalten ${action.seat}`);
  }

  if (action.type === 'KNOCK') {
    if (state.phase !== 'knocking') {
      throw new Error('Klopfen ist in dieser Phase nicht erlaubt');
    }
    const knockDecisions: [boolean | null, boolean | null, boolean | null, boolean | null] = [
      ...state.knockDecisions,
    ];
    knockDecisions[action.seat] = action.knock;

    const allDecided = knockDecisions.every((d) => d !== null);
    if (allDecided) {
      return {
        ...state,
        knockDecisions,
        phase: 'bidding',
        currentTurn: nextSeat(state.dealer),
      };
    }

    return {
      ...state,
      knockDecisions,
      currentTurn: nextSeat(action.seat),
    };
  }

  if (action.type === 'BID') {
    if (state.phase !== 'bidding') {
      throw new Error('Ansagen ist in dieser Phase nicht erlaubt');
    }
    const legalBids = getLegalBids(state, action.seat);
    if (!legalBids.some((b) => sameBid(b, action.bid))) {
      throw new Error('Ungültige Ansage für diese Hand oder Spielsituation');
    }

    const bids: [BidOption | null, BidOption | null, BidOption | null, BidOption | null] = [
      ...state.bids,
    ];
    const passedBidding: [boolean, boolean, boolean, boolean] = [...state.passedBidding];
    bids[action.seat] = action.bid;

    if (action.bid.type === 'pass') {
      passedBidding[action.seat] = true;
      const activeSeats = ([0, 1, 2, 3] as SeatIndex[]).filter((s) => !passedBidding[s]);

      if (activeSeats.length === 0) {
        if (state.rules.ramsch) {
          const vorhand = nextSeat(state.dealer);
          return {
            ...state,
            bids,
            passedBidding,
            phase: 'playing',
            contract: {type: 'ramsch'},
            declarerSeat: null,
            partnerSeat: null,
            currentTurn: vorhand,
            currentTrick: {
              leader: vorhand,
              plays: [],
              winner: null,
              points: 0,
            },
          };
        }
        return {
          ...state,
          bids,
          passedBidding,
          phase: 'finished',
          contract: null,
          declarerSeat: null,
          partnerSeat: null,
          result: null,
        };
      }

      if (activeSeats.length === 1 && state.highestBidder === activeSeats[0] && state.highestBid) {
        return finalizeBidding(
          {...state, bids, passedBidding},
          state.highestBid,
          state.highestBidder,
        );
      }

      let nextTurn = nextSeat(action.seat);
      while (passedBidding[nextTurn]) {
        nextTurn = nextSeat(nextTurn);
      }

      // If nextTurn is already the highestBidder and no one else is left (handled above), otherwise continue
      return {
        ...state,
        bids,
        passedBidding,
        currentTurn: nextTurn,
      };
    }

    // Concrete bid
    const highestBid = action.bid;
    const highestBidder = action.seat;

    if (highestBid.type === 'sie') {
      return finalizeBidding(
        {...state, bids, passedBidding, highestBid, highestBidder},
        highestBid,
        highestBidder,
      );
    }

    const activeOtherSeats = ([0, 1, 2, 3] as SeatIndex[]).filter(
      (s) => s !== highestBidder && !passedBidding[s],
    );

    if (activeOtherSeats.length === 0) {
      return finalizeBidding(
        {...state, bids, passedBidding, highestBid, highestBidder},
        highestBid,
        highestBidder,
      );
    }

    let nextTurn = nextSeat(action.seat);
    while (passedBidding[nextTurn]) {
      nextTurn = nextSeat(nextTurn);
    }

    return {
      ...state,
      bids,
      passedBidding,
      highestBid,
      highestBidder,
      currentTurn: nextTurn,
    };
  }

  if (action.type === 'KONTRA') {
    if (state.phase !== 'kontra' || state.kontraBy !== null) {
      throw new Error('Kontra ist in dieser Phase nicht erlaubt');
    }
    if (action.seat === state.declarerSeat || action.seat === state.partnerSeat) {
      throw new Error('Spielerpartei darf kein Kontra geben');
    }

    const kontraChecked: [boolean, boolean, boolean, boolean] = [...state.kontraChecked];
    kontraChecked[action.seat] = true;

    if (action.call) {
      return {
        ...state,
        kontraChecked,
        kontraBy: action.seat,
        currentTurn: state.declarerSeat!,
      };
    }

    const nextDef = findNextUncheckedDefender(
      state,
      nextSeat(action.seat),
      kontraChecked,
    );
    if (nextDef !== null) {
      return {
        ...state,
        kontraChecked,
        currentTurn: nextDef,
      };
    }

    const vorhand = nextSeat(state.dealer);
    return {
      ...state,
      kontraChecked,
      phase: 'playing',
      currentTurn: vorhand,
      currentTrick: {
        leader: vorhand,
        plays: [],
        winner: null,
        points: 0,
      },
    };
  }

  if (action.type === 'RE') {
    if (state.phase !== 'kontra' || state.kontraBy === null || state.reChecked) {
      throw new Error('Re ist in dieser Phase nicht erlaubt');
    }
    if (action.seat !== state.declarerSeat) {
      throw new Error('Nur der Alleinspieler entscheidet über Re');
    }

    const vorhand = nextSeat(state.dealer);
    return {
      ...state,
      reBy: action.call ? action.seat : null,
      reChecked: true,
      phase: 'playing',
      currentTurn: vorhand,
      currentTrick: {
        leader: vorhand,
        plays: [],
        winner: null,
        points: 0,
      },
    };
  }

  if (action.type === 'PLAY_CARD') {
    if (state.phase !== 'playing' || !state.contract) {
      throw new Error('Kartenlegen ist in dieser Phase nicht erlaubt');
    }

    const legalCards = getLegalCards(state, action.seat);
    const chosenCard = legalCards.find((c) => c.id === action.cardId);
    if (!chosenCard) {
      throw new Error(`Karte ${action.cardId} darf in dieser Situation nicht gespielt werden`);
    }

    const nextHands: [Card[], Card[], Card[], Card[]] = [
      [...state.hands[0]],
      [...state.hands[1]],
      [...state.hands[2]],
      [...state.hands[3]],
    ];
    nextHands[action.seat] = nextHands[action.seat].filter(
      (c) => !isCardEqual(c, chosenCard),
    );

    let calledAcePlayed = state.calledAcePlayed;
    let calledAceEscaped = state.calledAceEscaped;

    if (state.contract.type === 'sauspiel') {
      const calledSuit = state.contract.calledSuit;
      if (chosenCard.suit === calledSuit && chosenCard.rank === 'sau') {
        calledAcePlayed = true;
      } else if (
        action.seat === state.partnerSeat &&
        state.currentTrick.plays.length === 0 &&
        chosenCard.suit === calledSuit &&
        !isTrump(chosenCard, state.contract)
      ) {
        calledAceEscaped = true;
      }
    }

    const updatedPlays = [...state.currentTrick.plays, {seat: action.seat, card: chosenCard}];

    if (updatedPlays.length < 4) {
      return {
        ...state,
        hands: nextHands,
        calledAcePlayed,
        calledAceEscaped,
        currentTurn: nextSeat(action.seat),
        currentTrick: {
          ...state.currentTrick,
          plays: updatedPlays,
        },
      };
    }

    const winner = determineTrickWinner(updatedPlays, state.contract);
    const points = getTrickPoints(updatedPlays.map((p) => p.card));
    const finishedTrick = {
      leader: state.currentTrick.leader,
      plays: updatedPlays,
      winner,
      points,
    };
    const completedTricks = [...state.completedTricks, finishedTrick];

    if (completedTricks.length === 8) {
      const knockCount = state.knockDecisions.filter((k) => k === true).length;
      const result = calculateRoundResult({
        contract: state.contract,
        declarerSeat: state.declarerSeat,
        partnerSeat: state.partnerSeat,
        initialHands: state.initialHands,
        completedTricks,
        knockCount,
        kontraCalled: state.kontraBy !== null,
        reCalled: state.reBy !== null,
        tariff: state.tariff,
      });

      return {
        ...state,
        hands: nextHands,
        calledAcePlayed,
        calledAceEscaped,
        currentTrick: finishedTrick,
        completedTricks,
        phase: 'finished',
        result,
      };
    }

    return {
      ...state,
      hands: nextHands,
      calledAcePlayed,
      calledAceEscaped,
      completedTricks,
      currentTurn: winner,
      currentTrick: {
        leader: winner,
        plays: [],
        winner: null,
        points: 0,
      },
    };
  }

  throw new Error('Unbekannte Spielaktion');
}

export function toPlayerView(state: GameState, seat: SeatIndex): PlayerView {
  const visibleRawHand =
    state.phase === 'knocking' ? state.hands[seat].slice(0, 4) : state.hands[seat];
  const myHand = sortHand(visibleRawHand, state.contract);

  const otherHandCounts: [number, number, number, number] = [
    state.phase === 'knocking' ? 4 : state.hands[0].length,
    state.phase === 'knocking' ? 4 : state.hands[1].length,
    state.phase === 'knocking' ? 4 : state.hands[2].length,
    state.phase === 'knocking' ? 4 : state.hands[3].length,
  ];

  const publicPartnerSeat =
    state.phase === 'finished' || state.calledAcePlayed
      ? state.partnerSeat
      : null;

  const legalCards =
    state.phase === 'playing' && state.currentTurn === seat
      ? getLegalCards(state, seat)
      : [];

  const legalBids =
    state.phase === 'bidding' && state.currentTurn === seat
      ? getLegalBids(state, seat)
      : [];

  const canKontra =
    state.phase === 'kontra' &&
    state.kontraBy === null &&
    state.currentTurn === seat &&
    seat !== state.declarerSeat &&
    seat !== state.partnerSeat;

  const canRe =
    state.phase === 'kontra' &&
    state.kontraBy !== null &&
    !state.reChecked &&
    state.currentTurn === seat &&
    seat === state.declarerSeat;

  const lastTrick =
    state.completedTricks.length > 0
      ? state.completedTricks[state.completedTricks.length - 1]
      : null;

  return {
    roundNumber: state.roundNumber,
    dealer: state.dealer,
    phase: state.phase,
    rules: state.rules,
    tariff: state.tariff,
    mySeat: seat,
    myHand,
    otherHandCounts,
    currentTurn: state.currentTurn,
    knockDecisions: state.knockDecisions,
    bids: state.bids,
    passedBidding: state.passedBidding,
    highestBid: state.highestBid,
    highestBidder: state.highestBidder,
    kontraBy: state.kontraBy,
    reBy: state.reBy,
    contract: state.contract,
    declarerSeat: state.declarerSeat,
    publicPartnerSeat,
    calledAcePlayed: state.calledAcePlayed,
    calledAceEscaped: state.calledAceEscaped,
    currentTrick: state.currentTrick,
    completedTricks: state.completedTricks,
    lastTrick,
    legalCards,
    legalBids,
    canKontra,
    canRe,
    result: state.result,
    revealedHands: state.phase === 'finished' ? state.initialHands : null,
  };
}

import {describe, expect, it} from 'vitest';
import {
  DEFAULT_RULES,
  DEFAULT_TARIFF,
  applyAction,
  calculateLaufende,
  calculateRoundResult,
  canCallSuit,
  chooseBotBid,
  chooseBotCard,
  chooseBotKnock,
  chooseBotKontra,
  chooseBotRe,
  createCard,
  createDeck,
  createRoundState,
  determineTrickWinner,
  getCallableSuits,
  getLegalBids,
  getLegalCards,
  getOrderedTrumps,
  getTrickPoints,
  hasSieHand,
  isTrump,
  needsRedeal,
  toPlayerView,
} from '../index.ts';
import {BotDifficulty, Card, GameState, SeatIndex, Trick} from '../types.ts';

function c(suit: Card['suit'], rank: Card['rank']): Card {
  return createCard(suit, rank);
}

describe('Deck & Trumpf-Ordnung', () => {
  it('hat 32 eindeutige Karten mit insgesamt 120 Augen', () => {
    const deck = createDeck();
    expect(deck).toHaveLength(32);
    expect(new Set(deck.map((x) => x.id)).size).toBe(32);
    expect(getTrickPoints(deck)).toBe(120);
  });

  it('ordnett Trümpfe bei Sauspiel korrekt (Ober > Unter > Herz)', () => {
    const trumps = getOrderedTrumps({type: 'sauspiel', calledSuit: 'eichel'});
    expect(trumps).toHaveLength(14);
    expect(trumps[0].id).toBe('eichel-ober');
    expect(trumps[3].id).toBe('schellen-ober');
    expect(trumps[4].id).toBe('eichel-unter');
    expect(trumps[7].id).toBe('schellen-unter');
    expect(trumps[8].id).toBe('herz-sau');
    expect(trumps[13].id).toBe('herz-7');
  });

  it('kennt beim Wenz nur die 4 Unter als Trumpf', () => {
    const trumps = getOrderedTrumps({type: 'wenz', tout: false});
    expect(trumps.map((t) => t.id)).toEqual([
      'eichel-unter',
      'gras-unter',
      'herz-unter',
      'schellen-unter',
    ]);
    expect(isTrump(c('eichel', 'ober'), {type: 'wenz', tout: false})).toBe(false);
    expect(isTrump(c('herz', 'sau'), {type: 'wenz', tout: false})).toBe(false);
  });

  it('kennt beim Geier nur die 4 Ober als Trumpf', () => {
    const trumps = getOrderedTrumps({type: 'geier', tout: false});
    expect(trumps.map((t) => t.id)).toEqual([
      'eichel-ober',
      'gras-ober',
      'herz-ober',
      'schellen-ober',
    ]);
    expect(isTrump(c('eichel', 'unter'), {type: 'geier', tout: false})).toBe(false);
  });
});

describe('Rufen & Ansagerangfolge', () => {
  it('erlaubt Rufen nur mit mindestens einer Nicht-Trumpf-Karte der Ruffarbe ohne Sau', () => {
    const hand: Card[] = [
      c('eichel', 'ober'), // Trumpf, zählt NICHT als Eichel-Farbe!
      c('eichel', 'unter'), // Trumpf, zählt NICHT als Eichel-Farbe!
      c('gras', '10'), // Nicht-Trumpf Gras -> erlaubt Gras-Sau zu rufen
      c('schellen', 'sau'), // Hat Schellen-Sau selbst -> NICHT rufbar
      c('schellen', '7'),
      c('herz', 'sau'),
      c('herz', '10'),
      c('herz', '9'),
    ];
    expect(canCallSuit(hand, 'eichel')).toBe(false);
    expect(canCallSuit(hand, 'gras')).toBe(true);
    expect(canCallSuit(hand, 'schellen')).toBe(false);
    expect(getCallableSuits(hand)).toEqual(['gras']);
  });

  it('erzwingt Solo > Wenz > Geier > Sauspiel und Vorhand-Priorität', () => {
    const baseHands: [Card[], Card[], Card[], Card[]] = [
      // Seat 0 (Geber)
      [c('eichel', '7'), c('gras', '7'), c('schellen', '7'), c('herz', '7'), c('herz', '8'), c('herz', '9'), c('eichel', '8'), c('gras', '8')],
      // Seat 1 (Vorhand): kann Sauspiel & Wenz
      [c('eichel', 'unter'), c('gras', 'unter'), c('eichel', '9'), c('gras', '9'), c('schellen', '8'), c('schellen', '9'), c('herz', 'koenig'), c('herz', '10')],
      // Seat 2 (Mittelhand): hat alle 4 Ober + 4 Unter (Sie!)
      [c('eichel', 'ober'), c('gras', 'ober'), c('herz', 'ober'), c('schellen', 'ober'), c('herz', 'unter'), c('schellen', 'unter'), c('gras', 'sau'), c('eichel', 'sau')],
      // Seat 3 (Hinterhand): hat Schellen-Sau
      [c('schellen', 'sau'), c('schellen', '10'), c('schellen', 'koenig'), c('eichel', '10'), c('eichel', 'koenig'), c('gras', '10'), c('gras', 'koenig'), c('herz', 'sau')],
    ];

    let state = createRoundState({
      dealer: 0,
      rules: {...DEFAULT_RULES, klopfen: false},
      presetHands: baseHands,
    });

    expect(state.phase).toBe('bidding');
    expect(state.currentTurn).toBe(1); // Vorhand

    // Vorhand bids Sauspiel auf Schellen
    state = applyAction(state, {
      type: 'BID',
      seat: 1,
      bid: {type: 'sauspiel', calledSuit: 'schellen'},
    });
    expect(state.currentTurn).toBe(2);

    // Mittelhand cannot bid Sauspiel anymore (later seat, same class)
    const legalSeat2 = getLegalBids(state, 2);
    expect(legalSeat2.some((b) => b.type === 'sauspiel')).toBe(false);
    expect(legalSeat2.some((b) => b.type === 'wenz')).toBe(true);
    expect(legalSeat2.some((b) => b.type === 'farbsolo')).toBe(true);

    // Mittelhand bids Wenz
    state = applyAction(state, {type: 'BID', seat: 2, bid: {type: 'wenz', tout: false}});
    // Hinterhand passes, Geber passes
    state = applyAction(state, {type: 'BID', seat: 3, bid: {type: 'pass'}});
    state = applyAction(state, {type: 'BID', seat: 0, bid: {type: 'pass'}});

    // Now Vorhand (1) is asked again and CAN match Wenz because Vorhand is earlier than Mittelhand (2)!
    const legalSeat1Rebuttal = getLegalBids(state, 1);
    expect(legalSeat1Rebuttal.some((b) => b.type === 'wenz' && !b.tout)).toBe(true);

    state = applyAction(state, {type: 'BID', seat: 1, bid: {type: 'wenz', tout: false}});
    // Now Mittelhand (2) cannot match Wenz anymore, must bid higher or pass
    const legalSeat2Second = getLegalBids(state, 2);
    expect(legalSeat2Second.some((b) => b.type === 'wenz' && !b.tout)).toBe(false);
    expect(legalSeat2Second.some((b) => b.type === 'farbsolo' && !b.tout)).toBe(true);

    state = applyAction(state, {type: 'BID', seat: 2, bid: {type: 'pass'}});
    expect(state.declarerSeat).toBe(1);
    expect(state.contract).toEqual({type: 'wenz', tout: false});
  });

  it('erkennt Sie-Hand und beendet Runde sofort bei Sie-Ansage', () => {
    const sieHand: Card[] = [
      c('eichel', 'ober'),
      c('gras', 'ober'),
      c('herz', 'ober'),
      c('schellen', 'ober'),
      c('eichel', 'unter'),
      c('gras', 'unter'),
      c('herz', 'unter'),
      c('schellen', 'unter'),
    ];
    expect(hasSieHand(sieHand)).toBe(true);

    const state = createRoundState({
      dealer: 0,
      rules: {...DEFAULT_RULES, klopfen: false, sie: true},
      presetHands: [
        [c('eichel', '7'), c('eichel', '8'), c('eichel', '9'), c('eichel', '10'), c('eichel', 'koenig'), c('eichel', 'sau'), c('gras', '7'), c('gras', '8')],
        sieHand,
        [c('gras', '9'), c('gras', '10'), c('gras', 'koenig'), c('gras', 'sau'), c('herz', '7'), c('herz', '8'), c('herz', '9'), c('herz', '10')],
        [c('herz', 'koenig'), c('herz', 'sau'), c('schellen', '7'), c('schellen', '8'), c('schellen', '9'), c('schellen', '10'), c('schellen', 'koenig'), c('schellen', 'sau')],
      ],
    });

    const finished = applyAction(state, {type: 'BID', seat: 1, bid: {type: 'sie'}});
    expect(finished.phase).toBe('finished');
    expect(finished.result?.contract).toEqual({type: 'sie'});
    expect(finished.result?.pointDeltas).toEqual([-200, 600, -200, -200]);
  });

  it('startet Ramsch wenn alle passen (oder meldet Neugeben wenn Ramsch aus)', () => {
    let stateRamsch = createRoundState({
      rules: {...DEFAULT_RULES, klopfen: false, ramsch: true},
    });
    for (let i = 0; i < 4; i++) {
      stateRamsch = applyAction(stateRamsch, {
        type: 'BID',
        seat: stateRamsch.currentTurn,
        bid: {type: 'pass'},
      });
    }
    expect(stateRamsch.phase).toBe('playing');
    expect(stateRamsch.contract).toEqual({type: 'ramsch'});

    let stateNoRamsch = createRoundState({
      rules: {...DEFAULT_RULES, klopfen: false, ramsch: false},
    });
    for (let i = 0; i < 4; i++) {
      stateNoRamsch = applyAction(stateNoRamsch, {
        type: 'BID',
        seat: stateNoRamsch.currentTurn,
        bid: {type: 'pass'},
      });
    }
    expect(needsRedeal(stateNoRamsch)).toBe(true);
  });
});

describe('Ruf-Sau-Sonderfälle', () => {
  function setupSauspielPlaying(hands: [Card[], Card[], Card[], Card[]]): GameState {
    let state = createRoundState({
      dealer: 0,
      rules: {...DEFAULT_RULES, klopfen: false, kontraRe: false},
      presetHands: hands,
    });
    // Seat 1 calls Eichel-Sau, others pass
    state = applyAction(state, {
      type: 'BID',
      seat: 1,
      bid: {type: 'sauspiel', calledSuit: 'eichel'},
    });
    state = applyAction(state, {type: 'BID', seat: 2, bid: {type: 'pass'}});
    state = applyAction(state, {type: 'BID', seat: 3, bid: {type: 'pass'}});
    state = applyAction(state, {type: 'BID', seat: 0, bid: {type: 'pass'}});
    return state;
  }

  it('Zugabepflicht: Wird Ruffarbe angespielt, muss Ruf-Sau zugegeben werden', () => {
    const state = setupSauspielPlaying([
      [c('gras', '7'), c('gras', '8'), c('gras', '9'), c('gras', '10'), c('gras', 'koenig'), c('gras', 'sau'), c('herz', '7'), c('herz', '8')],
      // Seat 1 (Spieler) spielt Eichel 7 an
      [c('eichel', '7'), c('eichel', 'ober'), c('herz', 'sau'), c('herz', '10'), c('herz', 'koenig'), c('schellen', 'ober'), c('schellen', 'unter'), c('schellen', '7')],
      // Seat 2 (Partner) hat Eichel-Sau UND Eichel-10 UND Eichel-König (nur 3 Karten)
      [c('eichel', 'sau'), c('eichel', '10'), c('eichel', 'koenig'), c('schellen', '8'), c('schellen', '9'), c('schellen', '10'), c('herz', '9'), c('gras', 'ober')],
      [c('eichel', '8'), c('eichel', '9'), c('schellen', 'koenig'), c('schellen', 'sau'), c('eichel', 'unter'), c('gras', 'unter'), c('herz', 'unter'), c('gras', 'ober')],
    ]);

    const afterLead = applyAction(state, {
      type: 'PLAY_CARD',
      seat: 1,
      cardId: 'eichel-7',
    });
    const legal = getLegalCards(afterLead, 2);
    expect(legal.map((x) => x.id)).toEqual(['eichel-sau']);
  });

  it('Schmierverbot: Ruf-Sau darf nicht abgeworfen werden, wenn man frei ist', () => {
    const state = setupSauspielPlaying([
      [c('gras', '8'), c('gras', '9'), c('gras', '10'), c('gras', 'koenig'), c('gras', 'sau'), c('herz', '7'), c('herz', '8'), c('herz', '9')],
      // Seat 1 (Spieler) spielt Gras 7 an
      [c('gras', '7'), c('eichel', '7'), c('eichel', 'ober'), c('herz', 'sau'), c('herz', '10'), c('schellen', 'ober'), c('schellen', 'unter'), c('schellen', '7')],
      // Seat 2 (Partner) hat KEIN Gras, aber Eichel-Sau und Schellen-8
      [c('eichel', 'sau'), c('schellen', '8'), c('schellen', '9'), c('schellen', '10'), c('schellen', 'koenig'), c('eichel', '10'), c('eichel', 'koenig'), c('herz', 'koenig')],
      [c('eichel', '8'), c('eichel', '9'), c('schellen', 'sau'), c('eichel', 'unter'), c('gras', 'unter'), c('herz', 'unter'), c('gras', 'ober'), c('herz', 'ober')],
    ]);

    const afterLead = applyAction(state, {
      type: 'PLAY_CARD',
      seat: 1,
      cardId: 'gras-7',
    });
    const legal = getLegalCards(afterLead, 2);
    expect(legal.some((x) => x.id === 'eichel-sau')).toBe(false);
    expect(legal).toHaveLength(7);
  });

  it('Letzte-Karte-Ausnahme: Als letzte Handkarte darf die Ruf-Sau gespielt werden', () => {
    const state = setupSauspielPlaying([
      [c('gras', '8'), c('gras', '9'), c('gras', '10'), c('gras', 'koenig'), c('gras', 'sau'), c('herz', '7'), c('herz', '8'), c('herz', '9')],
      [c('eichel', '7'), c('eichel', 'ober'), c('herz', 'sau'), c('herz', '10'), c('schellen', 'ober'), c('schellen', 'unter'), c('schellen', '7'), c('gras', '7')],
      [c('eichel', 'sau'), c('schellen', '8'), c('schellen', '9'), c('schellen', '10'), c('schellen', 'koenig'), c('eichel', '10'), c('eichel', 'koenig'), c('herz', 'koenig')],
      [c('eichel', '8'), c('eichel', '9'), c('schellen', 'sau'), c('eichel', 'unter'), c('gras', 'unter'), c('herz', 'unter'), c('gras', 'ober'), c('herz', 'ober')],
    ]);

    // Simulate state with only 1 card left in seat 2's hand (eichel-sau) and lead is gras-7
    const penultimateState: GameState = {
      ...state,
      hands: [
        [c('gras', '8')],
        [c('gras', '7')],
        [c('eichel', 'sau')],
        [c('gras', '9')],
      ],
      currentTurn: 1,
      currentTrick: {leader: 1, plays: [], winner: null, points: 0},
      completedTricks: state.completedTricks,
    };
    const afterLead = applyAction(penultimateState, {
      type: 'PLAY_CARD',
      seat: 1,
      cardId: 'gras-7',
    });
    const legal = getLegalCards(afterLead, 2);
    expect(legal.map((x) => x.id)).toEqual(['eichel-sau']);
  });

  it('Davonlaufen verboten bei < 4 Nicht-Trumpf-Karten der Ruffarbe', () => {
    const state = setupSauspielPlaying([
      [c('gras', '8'), c('gras', '9'), c('gras', '10'), c('gras', 'koenig'), c('gras', 'sau'), c('herz', '7'), c('herz', '8'), c('herz', '9')],
      [c('eichel', '7'), c('eichel', 'ober'), c('herz', 'sau'), c('herz', '10'), c('schellen', 'ober'), c('schellen', 'unter'), c('schellen', '7'), c('gras', '7')],
      // Seat 2 hat 3 Nicht-Trumpf-Eichel (Sau, 10, König) + Eichel-Ober (Trumpf!) -> darf NICHT davonlaufen!
      [c('eichel', 'sau'), c('eichel', '10'), c('eichel', 'koenig'), c('eichel', 'ober'), c('schellen', '8'), c('schellen', '9'), c('schellen', '10'), c('herz', 'koenig')],
      [c('eichel', '8'), c('eichel', '9'), c('schellen', 'sau'), c('eichel', 'unter'), c('gras', 'unter'), c('herz', 'unter'), c('gras', 'ober'), c('herz', 'ober')],
    ]);

    // Give lead to seat 2
    const seat2Leads: GameState = {
      ...state,
      currentTurn: 2,
      currentTrick: {leader: 2, plays: [], winner: null, points: 0},
    };
    const legal = getLegalCards(seat2Leads, 2);
    expect(legal.some((x) => x.id === 'eichel-sau')).toBe(true);
    expect(legal.some((x) => x.id === 'eichel-10')).toBe(false);
    expect(legal.some((x) => x.id === 'eichel-koenig')).toBe(false);
  });

  it('Davonlaufen erlaubt ab 4 Nicht-Trumpf-Karten und macht Sau danach frei', () => {
    const state = setupSauspielPlaying([
      [c('gras', '8'), c('gras', '9'), c('gras', '10'), c('gras', 'koenig'), c('gras', 'sau'), c('herz', '7'), c('herz', '8'), c('herz', '9')],
      [c('eichel', '7'), c('eichel', 'ober'), c('herz', 'sau'), c('herz', '10'), c('schellen', 'ober'), c('schellen', 'unter'), c('schellen', '7'), c('gras', '7')],
      // Seat 2 hat 4 Nicht-Trumpf-Eichel: Sau, 10, König, 9 -> Davonlaufen erlaubt!
      [c('eichel', 'sau'), c('eichel', '10'), c('eichel', 'koenig'), c('eichel', '9'), c('schellen', '8'), c('schellen', '9'), c('schellen', '10'), c('herz', 'koenig')],
      [c('eichel', '8'), c('schellen', 'koenig'), c('schellen', 'sau'), c('eichel', 'unter'), c('gras', 'unter'), c('herz', 'unter'), c('gras', 'ober'), c('herz', 'ober')],
    ]);

    const seat2Leads: GameState = {
      ...state,
      currentTurn: 2,
      currentTrick: {leader: 2, plays: [], winner: null, points: 0},
    };

    const legalLead = getLegalCards(seat2Leads, 2);
    expect(legalLead.some((x) => x.id === 'eichel-9')).toBe(true);
    expect(legalLead.some((x) => x.id === 'eichel-10')).toBe(true);

    // Partner läuft mit Eichel-9 davon!
    const afterEscape = applyAction(seat2Leads, {
      type: 'PLAY_CARD',
      seat: 2,
      cardId: 'eichel-9',
    });
    expect(afterEscape.calledAceEscaped).toBe(true);

    // Prüfe im nächsten Stich: Wird Eichel angespielt, darf Partner nun auch Eichel-10 statt Sau zugeben
    const nextTrickLeadEichel: GameState = {
      ...afterEscape,
      currentTurn: 2,
      currentTrick: {
        leader: 1,
        plays: [{seat: 1, card: c('eichel', '7')}],
        winner: null,
        points: 0,
      },
    };
    const legalAfterEscape = getLegalCards(nextTrickLeadEichel, 2);
    expect(legalAfterEscape.some((x) => x.id === 'eichel-10')).toBe(true);
    expect(legalAfterEscape.some((x) => x.id === 'eichel-sau')).toBe(true);
  });
});

describe('Abrechnung (Schneider, Schwarz, Laufende, Tarife)', () => {
  const dummyHands: [Card[], Card[], Card[], Card[]] = [
    [c('eichel', 'ober'), c('gras', 'ober'), c('herz', 'ober'), c('schellen', '7'), c('schellen', '8'), c('schellen', '9'), c('schellen', '10'), c('schellen', 'koenig')],
    [c('schellen', 'ober'), c('eichel', 'unter'), c('gras', 'unter'), c('herz', '7'), c('herz', '8'), c('herz', '9'), c('herz', '10'), c('herz', 'koenig')],
    [c('schellen', 'unter'), c('herz', 'sau'), c('eichel', 'sau'), c('eichel', '10'), c('eichel', 'koenig'), c('eichel', '9'), c('eichel', '8'), c('eichel', '7')],
    [c('herz', 'unter'), c('gras', 'sau'), c('gras', '10'), c('gras', 'koenig'), c('gras', '9'), c('gras', '8'), c('gras', '7'), c('schellen', 'sau')],
  ];

  function makeTricks(pointsByWinner: Array<{winner: SeatIndex; points: number}>): Trick[] {
    return pointsByWinner.map((t) => ({
      leader: 0,
      plays: [],
      winner: t.winner,
      points: t.points,
    }));
  }

  it('wertet 61 Augen als Sieg und 60:60 als Niederlage für Spielerpartei', () => {
    const win61 = calculateRoundResult({
      contract: {type: 'sauspiel', calledSuit: 'eichel'},
      declarerSeat: 0,
      partnerSeat: 2,
      initialHands: dummyHands,
      completedTricks: makeTricks([
        {winner: 0, points: 31},
        {winner: 2, points: 30},
        {winner: 1, points: 20},
        {winner: 1, points: 10},
        {winner: 3, points: 15},
        {winner: 3, points: 14},
        {winner: 1, points: 0},
        {winner: 3, points: 0},
      ]),
      knockCount: 0,
      kontraCalled: false,
      reCalled: false,
      tariff: DEFAULT_TARIFF,
    });
    expect(win61.declarerWon).toBe(true);
    expect(win61.declarerPoints).toBe(61);
    expect(win61.schneider).toBe(false);
    expect(win61.laufende).toBe(3); // Seat 0 has top 3 Obers!
    // Sauspiel 10 + 3 Laufende (30) = 40 per player
    expect(win61.pointDeltas).toEqual([40, -40, 40, -40]);

    const lose60 = calculateRoundResult({
      contract: {type: 'sauspiel', calledSuit: 'eichel'},
      declarerSeat: 0,
      partnerSeat: 2,
      initialHands: dummyHands,
      completedTricks: makeTricks([
        {winner: 0, points: 30},
        {winner: 2, points: 30},
        {winner: 1, points: 30},
        {winner: 3, points: 30},
        {winner: 0, points: 0},
        {winner: 1, points: 0},
        {winner: 2, points: 0},
        {winner: 3, points: 0},
      ]),
      knockCount: 0,
      kontraCalled: false,
      reCalled: false,
      tariff: DEFAULT_TARIFF,
    });
    expect(lose60.declarerWon).toBe(false);
    expect(lose60.pointDeltas).toEqual([-40, 40, -40, 40]);
  });

  it('unterscheidet sauber zwischen Schneider (<= 30 Augen) und Schwarz (0 Stiche)', () => {
    // 120 Augen, aber Verlierer hat 1 Stich mit 0 Augen (7/8/9)! -> Schneider JA, Schwarz NEIN
    const schneiderOnly = calculateRoundResult({
      contract: {type: 'sauspiel', calledSuit: 'eichel'},
      declarerSeat: 0,
      partnerSeat: 2,
      initialHands: dummyHands,
      completedTricks: makeTricks([
        {winner: 0, points: 30},
        {winner: 0, points: 30},
        {winner: 0, points: 30},
        {winner: 2, points: 30},
        {winner: 0, points: 0},
        {winner: 0, points: 0},
        {winner: 2, points: 0},
        {winner: 1, points: 0}, // 1 Stich mit 0 Augen für Gegner
      ]),
      knockCount: 0,
      kontraCalled: false,
      reCalled: false,
      tariff: DEFAULT_TARIFF,
    });
    expect(schneiderOnly.schneider).toBe(true);
    expect(schneiderOnly.schwarz).toBe(false);
    // 10 + 10 (Schneider) + 30 (Laufende) = 50
    expect(schneiderOnly.perOpponentValue).toBe(50);

    // 0 Stiche für Verlierer -> Schwarz JA
    const schwarz = calculateRoundResult({
      contract: {type: 'sauspiel', calledSuit: 'eichel'},
      declarerSeat: 0,
      partnerSeat: 2,
      initialHands: dummyHands,
      completedTricks: makeTricks([
        {winner: 0, points: 30},
        {winner: 0, points: 30},
        {winner: 0, points: 30},
        {winner: 2, points: 30},
        {winner: 0, points: 0},
        {winner: 0, points: 0},
        {winner: 2, points: 0},
        {winner: 2, points: 0},
      ]),
      knockCount: 0,
      kontraCalled: false,
      reCalled: false,
      tariff: DEFAULT_TARIFF,
    });
    expect(schwarz.schneider).toBe(true);
    expect(schwarz.schwarz).toBe(true);
    // 10 + 10 + 10 + 30 = 60
    expect(schwarz.perOpponentValue).toBe(60);
  });

  it('berechnet Laufende beim Wenz schon ab 2 Unter', () => {
    const wenzHands: [Card[], Card[], Card[], Card[]] = [
      [c('eichel', 'unter'), c('gras', 'unter'), c('eichel', 'sau'), c('gras', 'sau'), c('schellen', 'sau'), c('herz', 'sau'), c('eichel', '10'), c('gras', '10')],
      [c('herz', 'unter'), c('schellen', 'unter'), c('eichel', 'koenig'), c('gras', 'koenig'), c('herz', 'koenig'), c('schellen', 'koenig'), c('schellen', '10'), c('herz', '10')],
      [c('eichel', 'ober'), c('gras', 'ober'), c('herz', 'ober'), c('schellen', 'ober'), c('eichel', '9'), c('gras', '9'), c('herz', '9'), c('schellen', '9')],
      [c('eichel', '8'), c('gras', '8'), c('herz', '8'), c('schellen', '8'), c('eichel', '7'), c('gras', '7'), c('herz', '7'), c('schellen', '7')],
    ];

    const lauf = calculateLaufende({type: 'wenz', tout: false}, wenzHands, [0]);
    expect(lauf).toEqual({count: 2, party: 'declarer'});

    const res = calculateRoundResult({
      contract: {type: 'wenz', tout: false},
      declarerSeat: 0,
      partnerSeat: null,
      initialHands: wenzHands,
      completedTricks: makeTricks([
        {winner: 0, points: 40},
        {winner: 0, points: 30},
        {winner: 1, points: 20},
        {winner: 1, points: 30},
        {winner: 0, points: 0},
        {winner: 0, points: 0},
        {winner: 2, points: 0},
        {winner: 3, points: 0},
      ]),
      knockCount: 1,
      kontraCalled: true,
      reCalled: false,
      tariff: DEFAULT_TARIFF,
    });
    // Wenz (50) + 2 Laufende (20) = 70; Klopfen (x2) + Kontra (x2) = x4 -> 280 je Gegner
    expect(res.perOpponentValue).toBe(280);
    expect(res.pointDeltas).toEqual([840, -280, -280, -280]);
  });

  it('rechnet Tout und Ramsch (inkl. Jungfrau und Durchmarsch) korrekt ab', () => {
    const toutWin = calculateRoundResult({
      contract: {type: 'farbsolo', suit: 'eichel', tout: true},
      declarerSeat: 0,
      partnerSeat: null,
      initialHands: dummyHands,
      completedTricks: makeTricks(Array.from({length: 8}, () => ({winner: 0 as SeatIndex, points: 15}))),
      knockCount: 0,
      kontraCalled: false,
      reCalled: false,
      tariff: DEFAULT_TARIFF,
    });
    expect(toutWin.declarerWon).toBe(true);
    // Solo Tout: 50*2 + 3 Laufende (30) = 130 je Gegner
    expect(toutWin.pointDeltas).toEqual([390, -130, -130, -130]);

    const ramschJungfrau = calculateRoundResult({
      contract: {type: 'ramsch'},
      declarerSeat: null,
      partnerSeat: null,
      initialHands: dummyHands,
      completedTricks: makeTricks([
        {winner: 1, points: 50},
        {winner: 1, points: 25},
        {winner: 2, points: 25},
        {winner: 3, points: 20},
        {winner: 1, points: 0},
        {winner: 2, points: 0},
        {winner: 3, points: 0},
        {winner: 3, points: 0},
      ]),
      knockCount: 0,
      kontraCalled: false,
      reCalled: false,
      tariff: DEFAULT_TARIFF,
    });
    // Seat 0 has 0 tricks (Jungfrau -> x2), Seat 1 loses with 75 pts -> pays 20 to each of 3 others
    expect(ramschJungfrau.jungfrauCount).toBe(1);
    expect(ramschJungfrau.pointDeltas).toEqual([20, -60, 20, 20]);
  });
});

describe('Datenschutz (PlayerView) & Bot-Simulation', () => {
  it('versteckt gegnerische Karten, zweiten Halbsatz beim Klopfen und geheimen Partner', () => {
    const state = createRoundState({
      dealer: 0,
      rules: {...DEFAULT_RULES, klopfen: true},
    });
    const viewDuringKnock = toPlayerView(state, 1);
    expect(viewDuringKnock.myHand).toHaveLength(4);
    expect(viewDuringKnock.revealedHands).toBeNull();
    expect(viewDuringKnock.publicPartnerSeat).toBeNull();
  });

  it('spielt 30 komplette Runden mit Bots aller Schwierigkeitsstufen fehlerfrei und nullsummenkonform', () => {
    const difficulties: BotDifficulty[] = ['leicht', 'mittel', 'schwer'];
    for (let r = 0; r < 30; r++) {
      let seed = (r + 1) * 7919;
      const rng = () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
      };

      let state = createRoundState({
        roundNumber: r + 1,
        dealer: (r % 4) as SeatIndex,
        rules: {...DEFAULT_RULES, geier: true, sie: true, tout: true, ramsch: true},
        rng,
      });

      let guard = 0;
      while (state.phase !== 'finished' && guard < 100) {
        guard++;
        const seat = state.currentTurn;
        const diff = difficulties[(seat + r) % 3];
        const view = toPlayerView(state, seat);

        if (state.phase === 'knocking') {
          state = applyAction(state, {
            type: 'KNOCK',
            seat,
            knock: chooseBotKnock(view, diff),
          });
        } else if (state.phase === 'bidding') {
          state = applyAction(state, {
            type: 'BID',
            seat,
            bid: chooseBotBid(view, diff),
          });
        } else if (state.phase === 'kontra') {
          if (view.canKontra) {
            state = applyAction(state, {
              type: 'KONTRA',
              seat,
              call: chooseBotKontra(view, diff),
            });
          } else {
            state = applyAction(state, {
              type: 'RE',
              seat,
              call: chooseBotRe(view, diff),
            });
          }
        } else if (state.phase === 'playing') {
          const card = chooseBotCard(view, diff);
          state = applyAction(state, {
            type: 'PLAY_CARD',
            seat,
            cardId: card.id,
          });
        }
      }

      expect(state.phase).toBe('finished');
      expect(state.result).not.toBeNull();
      const deltas = state.result!.pointDeltas;
      expect(deltas[0] + deltas[1] + deltas[2] + deltas[3]).toBe(0);
    }
  });

  it('wertet Stichgewinner bei Trumpf vs Farbe korrekt aus', () => {
    const winner = determineTrickWinner(
      [
        {seat: 0, card: c('eichel', 'sau')},
        {seat: 1, card: c('eichel', '10')},
        {seat: 2, card: c('herz', '7')},
        {seat: 3, card: c('schellen', 'sau')},
      ],
      {type: 'sauspiel', calledSuit: 'eichel'},
    );
    expect(winner).toBe(2);
  });

  it('erzwingt Trumpfzwang und Farbzwang exakt in Sauspiel, Wenz, Geier und Farbsolo', () => {
    const baseState = createRoundState({
      dealer: 0,
      rules: {...DEFAULT_RULES, klopfen: false, kontraRe: false},
    });

    // 1. Sauspiel: Wird Eichel-Ober angespielt, zählt das als Trumpf -> Herz-7 muss bedient werden, Eichel-Sau darf NICHT!
    const sauspielState: GameState = {
      ...baseState,
      phase: 'playing',
      contract: {type: 'sauspiel', calledSuit: 'gras'},
      declarerSeat: 1,
      partnerSeat: 3,
      hands: [
        [c('herz', '7'), c('eichel', 'sau')],
        [c('eichel', 'ober'), c('gras', '7')],
        [c('schellen', '7'), c('gras', '8')],
        [c('gras', 'sau'), c('gras', '9')],
      ],
      currentTurn: 0,
      currentTrick: {
        leader: 1,
        plays: [{seat: 1, card: c('eichel', 'ober')}],
        winner: null,
        points: 0,
      },
    };
    expect(getLegalCards(sauspielState, 0).map((x) => x.id)).toEqual(['herz-7']);

    // 2. Wenz: Ober sind KEIN Trumpf! Wird Eichel-Sau angespielt, muss Eichel-Ober bedienen; Gras-Unter darf NICHT gespielt werden.
    const wenzState: GameState = {
      ...baseState,
      phase: 'playing',
      contract: {type: 'wenz', tout: false},
      declarerSeat: 1,
      partnerSeat: null,
      hands: [
        [c('eichel', 'ober'), c('gras', 'unter'), c('herz', '7')],
        [c('eichel', 'sau'), c('gras', '7')],
        [c('schellen', '7'), c('gras', '8')],
        [c('gras', 'sau'), c('gras', '9')],
      ],
      currentTurn: 0,
      currentTrick: {
        leader: 1,
        plays: [{seat: 1, card: c('eichel', 'sau')}],
        winner: null,
        points: 0,
      },
    };
    expect(getLegalCards(wenzState, 0).map((x) => x.id)).toEqual(['eichel-ober']);

    // 3. Geier: Unter sind KEIN Trumpf! Wird Eichel-10 angespielt, muss Eichel-Unter bedienen.
    const geierState: GameState = {
      ...baseState,
      phase: 'playing',
      contract: {type: 'geier', tout: false},
      declarerSeat: 1,
      partnerSeat: null,
      hands: [
        [c('eichel', 'unter'), c('herz', 'ober'), c('schellen', '7')],
        [c('eichel', '10'), c('gras', '7')],
        [c('schellen', '7'), c('gras', '8')],
        [c('gras', 'sau'), c('gras', '9')],
      ],
      currentTurn: 0,
      currentTrick: {
        leader: 1,
        plays: [{seat: 1, card: c('eichel', '10')}],
        winner: null,
        points: 0,
      },
    };
    expect(getLegalCards(geierState, 0).map((x) => x.id)).toEqual(['eichel-unter']);

    // 4. Farbsolo (Eichel-Solo): Herz-Sau ist KEIN Trumpf -> auf Herz-7 muss Herz-Sau bedienen, Eichel-9 darf nicht.
    const soloState: GameState = {
      ...baseState,
      phase: 'playing',
      contract: {type: 'farbsolo', suit: 'eichel', tout: false},
      declarerSeat: 1,
      partnerSeat: null,
      hands: [
        [c('herz', 'sau'), c('eichel', '9')],
        [c('herz', '7'), c('eichel', '8')],
        [c('schellen', '7'), c('gras', '8')],
        [c('gras', 'sau'), c('gras', '9')],
      ],
      currentTurn: 0,
      currentTrick: {
        leader: 1,
        plays: [{seat: 1, card: c('herz', '7')}],
        winner: null,
        points: 0,
      },
    };
    expect(getLegalCards(soloState, 0).map((x) => x.id)).toEqual(['herz-sau']);
  });
});

describe('Bot-Ansagebalance & Ramsch-Abrechnung (Regression)', () => {
  function bidViewForHand(hand: Card[]) {
    const base = createRoundState({
      dealer: 0,
      rules: {...DEFAULT_RULES, klopfen: false, kontraRe: false},
    });
    const rest = createDeck().filter((card) => !hand.some((h) => h.id === card.id));
    const state: GameState = {
      ...base,
      phase: 'bidding',
      currentTurn: 1,
      hands: [rest.slice(0, 8), hand, rest.slice(8, 16), rest.slice(16, 24)],
      bids: [null, null, null, null],
      passedBidding: [false, false, false, false],
      highestBid: null,
      highestBidder: null,
    };
    return toPlayerView(state, 1);
  }

  it('meldet kein Farbsolo mit nur mittlerem Blatt (Score ~134 < Schwelle)', () => {
    const medium: Card[] = [
      c('eichel', 'sau'),
      c('eichel', '10'),
      c('eichel', 'koenig'),
      c('eichel', 'ober'),
      c('gras', 'unter'),
      c('schellen', 'sau'),
      c('gras', 'sau'),
      c('herz', '9'),
    ];
    const bid = chooseBotBid(bidViewForHand(medium), 'schwer');
    expect(bid.type).not.toBe('farbsolo');
  });

  it('meldet Farbsolo mit sehr starkem Blatt (7 Trümpfe)', () => {
    const strong: Card[] = [
      c('eichel', 'sau'),
      c('eichel', '10'),
      c('eichel', 'koenig'),
      c('eichel', '9'),
      c('eichel', 'ober'),
      c('gras', 'ober'),
      c('schellen', 'unter'),
      c('gras', 'sau'),
    ];
    const bid = chooseBotBid(bidViewForHand(strong), 'schwer');
    expect(bid.type).toBe('farbsolo');
    if (bid.type === 'farbsolo') expect(bid.suit).toBe('eichel');
  });

  it('spricht in simulierten Runden nicht fast immer Farbsolo an', () => {
    const counts: Record<string, number> = {};
    let finished = 0;
    for (let r = 0; r < 120; r++) {
      let seed = (r + 1) * 7919;
      const rng = () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
      };
      let state = createRoundState({
        roundNumber: r + 1,
        dealer: (r % 4) as SeatIndex,
        rules: {...DEFAULT_RULES},
        rng,
      });
      let guard = 0;
      while (state.phase !== 'finished' && guard++ < 100) {
        const seat = state.currentTurn;
        const view = toPlayerView(state, seat);
        if (state.phase === 'knocking') {
          state = applyAction(state, {type: 'KNOCK', seat, knock: chooseBotKnock(view, 'schwer')});
        } else if (state.phase === 'bidding') {
          state = applyAction(state, {type: 'BID', seat, bid: chooseBotBid(view, 'schwer')});
        } else if (state.phase === 'kontra') {
          state = view.canKontra
            ? applyAction(state, {type: 'KONTRA', seat, call: chooseBotKontra(view, 'schwer')})
            : applyAction(state, {type: 'RE', seat, call: chooseBotRe(view, 'schwer')});
        } else {
          const card = chooseBotCard(view, 'schwer');
          state = applyAction(state, {type: 'PLAY_CARD', seat, cardId: card.id});
        }
      }
      if (state.result) {
        finished++;
        const key = state.result.contract.type;
        counts[key] = (counts[key] ?? 0) + 1;
      }
    }
    expect(finished).toBeGreaterThan(100);
    const soloShare = (((counts['farbsolo'] ?? 0) + (counts['wenz'] ?? 0) + (counts['geier'] ?? 0))) / finished;
    expect(soloShare).toBeLessThan(0.6);
    expect(counts['sauspiel'] ?? 0).toBeGreaterThan(finished * 0.3);
  });

  it('weist Ramsch-Durchmarsch mit Klopfen korrekt in der Aufschlüsselung aus', () => {
    const res = calculateRoundResult({
      contract: {type: 'ramsch'},
      declarerSeat: null,
      partnerSeat: null,
      initialHands: [
        [c('eichel', '7')],
        [c('eichel', '8')],
        [c('eichel', '9')],
        [c('eichel', '10')],
      ],
      completedTricks: Array.from({length: 8}, () => ({
        leader: 1 as SeatIndex,
        plays: [],
        winner: 1 as SeatIndex,
        points: 15,
      })),
      knockCount: 1,
      kontraCalled: false,
      reCalled: false,
      tariff: DEFAULT_TARIFF,
    });
    expect(res.durchmarschSeat).toBe(1);
    expect(res.perOpponentValue).toBe(100);
    expect(res.pointDeltas).toEqual([-100, 300, -100, -100]);
    expect(res.breakdown.reduce((sum, item) => sum + item.amount, 0)).toBe(res.perOpponentValue);
  });
});

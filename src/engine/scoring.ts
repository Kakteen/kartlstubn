import {getOrderedTrumps, isCardEqual} from './deck.ts';
import {
  Card,
  Contract,
  RoundResult,
  ScoreBreakdownItem,
  SeatIndex,
  TariffConfig,
  Trick,
} from './types.ts';

export const DEFAULT_TARIFF: TariffConfig = {
  sauspielBase: 10,
  soloBase: 50,
  ramschBase: 10,
  zuschlag: 10,
};

export function getMinimumLaufende(contract: Contract): number {
  if (contract.type === 'wenz' || contract.type === 'geier') return 2;
  return 3;
}

/**
 * Calculates Laufende from initial hands before any cards were played.
 */
export function calculateLaufende(
  contract: Contract,
  initialHands: readonly [Card[], Card[], Card[], Card[]],
  declarerSeats: readonly SeatIndex[],
): {count: number; party: 'declarer' | 'defender' | 'none'} {
  if (contract.type === 'ramsch' || contract.type === 'sie') {
    return {count: 0, party: 'none'};
  }

  const orderedTrumps = getOrderedTrumps(contract);
  if (orderedTrumps.length === 0) return {count: 0, party: 'none'};

  const isDeclarerCard = (card: Card): boolean => {
    for (const seat of declarerSeats) {
      if (initialHands[seat].some((c) => isCardEqual(c, card))) {
        return true;
      }
    }
    return false;
  };

  const firstOwnerIsDeclarer = isDeclarerCard(orderedTrumps[0]);
  let count = 1;
  for (let i = 1; i < orderedTrumps.length; i++) {
    if (isDeclarerCard(orderedTrumps[i]) === firstOwnerIsDeclarer) {
      count++;
    } else {
      break;
    }
  }

  const minLaufende = getMinimumLaufende(contract);
  if (count < minLaufende) {
    return {count: 0, party: 'none'};
  }

  return {
    count,
    party: firstOwnerIsDeclarer ? 'declarer' : 'defender',
  };
}

export function calculateRoundResult(params: {
  contract: Contract;
  declarerSeat: SeatIndex | null;
  partnerSeat: SeatIndex | null;
  initialHands: readonly [Card[], Card[], Card[], Card[]];
  completedTricks: readonly Trick[];
  knockCount: number;
  kontraCalled: boolean;
  reCalled: boolean;
  tariff: TariffConfig;
}): RoundResult {
  const {
    contract,
    declarerSeat,
    partnerSeat,
    initialHands,
    completedTricks,
    knockCount,
    kontraCalled,
    reCalled,
    tariff,
  } = params;

  const seatPoints: [number, number, number, number] = [0, 0, 0, 0];
  const seatTricks: [number, number, number, number] = [0, 0, 0, 0];

  for (const trick of completedTricks) {
    if (trick.winner !== null) {
      seatPoints[trick.winner] += trick.points;
      seatTricks[trick.winner] += 1;
    }
  }

  const multiplier =
    Math.pow(2, knockCount) * (kontraCalled ? 2 : 1) * (reCalled ? 2 : 1);

  if (contract.type === 'ramsch') {
    return scoreRamsch({
      seatPoints,
      seatTricks,
      knockCount,
      tariff,
    });
  }

  if (contract.type === 'sie' && declarerSeat !== null) {
    const baseValue = tariff.soloBase * 4;
    const perOpponentValue = baseValue * multiplier;
    const deltas: [number, number, number, number] = [0, 0, 0, 0];
    for (let s = 0; s < 4; s++) {
      if (s === declarerSeat) {
        deltas[s] = perOpponentValue * 3;
      } else {
        deltas[s] = -perOpponentValue;
      }
    }
    const breakdown: ScoreBreakdownItem[] = [{label: 'Sie (4× Solo)', amount: baseValue}];
    if (knockCount > 0) {
      breakdown.push({
        label: `Klopfen (×${Math.pow(2, knockCount)})`,
        amount: baseValue * (Math.pow(2, knockCount) - 1),
      });
    }
    return {
      contract,
      declarerSeat,
      partnerSeat: null,
      declarerPoints: 120,
      defenderPoints: 0,
      declarerTricks: 8,
      defenderTricks: 0,
      declarerWon: true,
      schneider: true,
      schwarz: true,
      laufende: 0,
      laufendeParty: 'none',
      knockCount,
      kontraCalled: false,
      reCalled: false,
      jungfrauCount: 0,
      durchmarschSeat: null,
      perOpponentValue,
      breakdown,
      pointDeltas: deltas,
      summaryText: 'Sie! Sofortiger Gewinn mit allen acht Obern und Untern.',
    };
  }

  if (declarerSeat === null) {
    throw new Error('declarerSeat darf bei diesem Vertrag nicht null sein');
  }

  const declarerSeats: SeatIndex[] =
    contract.type === 'sauspiel' && partnerSeat !== null
      ? [declarerSeat, partnerSeat]
      : [declarerSeat];

  let declarerPoints = 0;
  let declarerTricks = 0;
  for (const s of declarerSeats) {
    declarerPoints += seatPoints[s];
    declarerTricks += seatTricks[s];
  }
  const defenderPoints = 120 - declarerPoints;
  const defenderTricks = 8 - declarerTricks;

  const isTout =
    (contract.type === 'wenz' ||
      contract.type === 'geier' ||
      contract.type === 'farbsolo') &&
    contract.tout;

  const declarerWon = isTout ? declarerTricks === 8 : declarerPoints >= 61;

  const loserPoints = declarerWon ? defenderPoints : declarerPoints;
  const loserTricks = declarerWon ? defenderTricks : declarerTricks;

  const schwarz = !isTout && loserTricks === 0;
  const schneider = !isTout && loserPoints <= 30;

  const {count: laufende, party: laufendeParty} = calculateLaufende(
    contract,
    initialHands,
    declarerSeats,
  );

  const isSauspiel = contract.type === 'sauspiel';
  const baseTariff = isSauspiel ? tariff.sauspielBase : tariff.soloBase;

  const breakdown: ScoreBreakdownItem[] = [
    {label: isSauspiel ? 'Sauspiel-Tarif' : 'Solo-Tarif', amount: baseTariff},
  ];

  let subtotal = baseTariff;

  if (isTout) {
    // Tout doubles the base Solo tariff, plus Laufende
    subtotal = baseTariff * 2;
    breakdown.push({label: 'Tout (×2)', amount: baseTariff});
  } else {
    if (schneider) {
      subtotal += tariff.zuschlag;
      breakdown.push({label: 'Schneider', amount: tariff.zuschlag});
    }
    if (schwarz) {
      subtotal += tariff.zuschlag;
      breakdown.push({label: 'Schwarz', amount: tariff.zuschlag});
    }
  }

  if (laufende > 0) {
    const laufAmount = laufende * tariff.zuschlag;
    subtotal += laufAmount;
    breakdown.push({label: `${laufende} Laufende`, amount: laufAmount});
  }

  const perOpponentValue = subtotal * multiplier;

  if (knockCount > 0) {
    breakdown.push({
      label: `Klopfen (×${Math.pow(2, knockCount)})`,
      amount: subtotal * (Math.pow(2, knockCount) - 1),
    });
  }
  if (kontraCalled) {
    breakdown.push({
      label: 'Kontra (×2)',
      amount: subtotal * Math.pow(2, knockCount),
    });
  }
  if (reCalled) {
    breakdown.push({
      label: 'Re (×2)',
      amount: subtotal * Math.pow(2, knockCount) * 2,
    });
  }

  const deltas: [number, number, number, number] = [0, 0, 0, 0];
  const sign = declarerWon ? 1 : -1;

  if (isSauspiel && partnerSeat !== null) {
    for (let s = 0; s < 4; s++) {
      if (s === declarerSeat || s === partnerSeat) {
        deltas[s] = sign * perOpponentValue;
      } else {
        deltas[s] = -sign * perOpponentValue;
      }
    }
  } else {
    for (let s = 0; s < 4; s++) {
      if (s === declarerSeat) {
        deltas[s] = sign * perOpponentValue * 3;
      } else {
        deltas[s] = -sign * perOpponentValue;
      }
    }
  }

  const summaryParts: string[] = [];
  if (isTout) {
    summaryParts.push(
      declarerWon
        ? 'Tout geschafft! Alle 8 Stiche geholt.'
        : `Tout verloren (${declarerTricks} von 8 Stichen).`,
    );
  } else {
    summaryParts.push(
      declarerWon
        ? `Spielerpartei gewinnt mit ${declarerPoints} Augen.`
        : `Nichtspieler gewinnen mit ${defenderPoints} Augen.`,
    );
    if (schwarz) summaryParts.push('Schwarz!');
    else if (schneider) summaryParts.push('Schneider!');
  }
  if (laufende > 0) {
    summaryParts.push(`${laufende} Laufende.`);
  }

  return {
    contract,
    declarerSeat,
    partnerSeat,
    declarerPoints,
    defenderPoints,
    declarerTricks,
    defenderTricks,
    declarerWon,
    schneider,
    schwarz,
    laufende,
    laufendeParty,
    knockCount,
    kontraCalled,
    reCalled,
    jungfrauCount: 0,
    durchmarschSeat: null,
    perOpponentValue,
    breakdown,
    pointDeltas: deltas,
    summaryText: summaryParts.join(' '),
  };
}

function scoreRamsch(params: {
  seatPoints: [number, number, number, number];
  seatTricks: [number, number, number, number];
  knockCount: number;
  tariff: TariffConfig;
}): RoundResult {
  const {seatPoints, seatTricks, knockCount, tariff} = params;
  const knockMult = Math.pow(2, knockCount);

  // Check Durchmarsch (1 player took all 8 tricks)
  let durchmarschSeat: SeatIndex | null = null;
  for (let s = 0; s < 4; s++) {
    if (seatTricks[s] === 8) {
      durchmarschSeat = s as SeatIndex;
      break;
    }
  }

  if (durchmarschSeat !== null) {
    const base = tariff.soloBase;
    const perOpponentValue = base * knockMult;
    const deltas: [number, number, number, number] = [0, 0, 0, 0];
    for (let s = 0; s < 4; s++) {
      deltas[s] = s === durchmarschSeat ? perOpponentValue * 3 : -perOpponentValue;
    }
    return {
      contract: {type: 'ramsch'},
      declarerSeat: durchmarschSeat,
      partnerSeat: null,
      declarerPoints: 120,
      defenderPoints: 0,
      declarerTricks: 8,
      defenderTricks: 0,
      declarerWon: true,
      schneider: false,
      schwarz: false,
      laufende: 0,
      laufendeParty: 'none',
      knockCount,
      kontraCalled: false,
      reCalled: false,
      jungfrauCount: 0,
      durchmarschSeat,
      perOpponentValue,
      breakdown:
        knockMult > 1
          ? [
              {label: 'Durchmarsch (Solo-Tarif)', amount: base},
              {label: `Klopfen (×${knockMult})`, amount: base * (knockMult - 1)},
            ]
          : [{label: 'Durchmarsch (Solo-Tarif)', amount: base}],
      pointDeltas: deltas,
      summaryText: 'Durchmarsch im Ramsch! Alle 8 Stiche geholt.',
    };
  }

  // Jungfrau: each player with 0 tricks doubles the Ramsch
  const jungfrauCount = seatTricks.filter((t) => t === 0).length;
  const jungfrauMult = Math.pow(2, jungfrauCount);

  // Loser is highest eye count (tie-breaker: most tricks; if still tied, split evenly)
  const maxPoints = Math.max(...seatPoints);
  const maxPointSeats = ([0, 1, 2, 3] as SeatIndex[]).filter(
    (s) => seatPoints[s] === maxPoints,
  );

  let losers: SeatIndex[] = maxPointSeats;
  if (maxPointSeats.length > 1) {
    const maxTricksAmongTied = Math.max(...maxPointSeats.map((s) => seatTricks[s]));
    const trickTie = maxPointSeats.filter((s) => seatTricks[s] === maxTricksAmongTied);
    losers = trickTie;
  }

  const perOpponentValue = tariff.ramschBase * knockMult * jungfrauMult;
  const deltas: [number, number, number, number] = [0, 0, 0, 0];

  if (losers.length === 1) {
    const loser = losers[0];
    for (let s = 0; s < 4; s++) {
      deltas[s] = s === loser ? -perOpponentValue * 3 : perOpponentValue;
    }
  } else {
    // Rare exact tie on points and tricks: each tied loser pays the winners proportionally, zero-sum
    const totalPot = perOpponentValue * 3;
    const perLoser = Math.round(totalPot / losers.length);
    const winners = ([0, 1, 2, 3] as SeatIndex[]).filter((s) => !losers.includes(s));
    if (winners.length === 0) {
      // All 4 tied exactly (impossible since sum=120 and 8 tricks, 30pts & 2 tricks each would be 4-way tie!)
      // Zero deltas if 4-way tie
    } else {
      const totalPaid = perLoser * losers.length;
      const perWinner = Math.floor(totalPaid / winners.length);
      let remainder = totalPaid - perWinner * winners.length;
      for (const l of losers) deltas[l] = -perLoser;
      for (const w of winners) {
        deltas[w] = perWinner + (remainder > 0 ? 1 : 0);
        if (remainder > 0) remainder--;
      }
    }
  }

  const breakdown: ScoreBreakdownItem[] = [
    {label: 'Ramsch-Grundtarif', amount: tariff.ramschBase},
  ];
  if (jungfrauCount > 0) {
    breakdown.push({
      label: `${jungfrauCount}× Jungfrau (×${jungfrauMult})`,
      amount: tariff.ramschBase * (jungfrauMult - 1),
    });
  }
  if (knockCount > 0) {
    breakdown.push({
      label: `Klopfen (×${knockMult})`,
      amount: tariff.ramschBase * jungfrauMult * (knockMult - 1),
    });
  }

  return {
    contract: {type: 'ramsch'},
    declarerSeat: losers[0],
    partnerSeat: null,
    declarerPoints: maxPoints,
    defenderPoints: 120 - maxPoints,
    declarerTricks: seatTricks[losers[0]],
    defenderTricks: 8 - seatTricks[losers[0]],
    declarerWon: false,
    schneider: false,
    schwarz: false,
    laufende: 0,
    laufendeParty: 'none',
    knockCount,
    kontraCalled: false,
    reCalled: false,
    jungfrauCount,
    durchmarschSeat: null,
    perOpponentValue,
    breakdown,
    pointDeltas: deltas,
    summaryText:
      losers.length === 1
        ? `Ramsch beendet: Verlierer hat ${maxPoints} Augen.${jungfrauCount > 0 ? ` ${jungfrauCount}× Jungfrau!` : ''}`
        : `Ramsch geteilt (${maxPoints} Augen Gleichstand).`,
  };
}

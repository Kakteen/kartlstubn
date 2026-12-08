export type Suit = 'eichel' | 'gras' | 'herz' | 'schellen';

export type NonHerzSuit = 'eichel' | 'gras' | 'schellen';

export type Rank = 'sau' | '10' | 'koenig' | 'ober' | 'unter' | '9' | '8' | '7';

export interface Card {
  readonly id: string;
  readonly suit: Suit;
  readonly rank: Rank;
}

export type SeatIndex = 0 | 1 | 2 | 3;

export type GameType = 'sauspiel' | 'wenz' | 'geier' | 'farbsolo' | 'ramsch' | 'sie';

export type BotDifficulty = 'leicht' | 'mittel' | 'schwer';

export interface LobbyRules {
  ramsch: boolean;
  klopfen: boolean;
  kontraRe: boolean;
  tout: boolean;
  sie: boolean;
  geier: boolean;
}

export interface TariffConfig {
  sauspielBase: number;
  soloBase: number;
  ramschBase: number;
  zuschlag: number;
}

export type Contract =
  | { type: 'sauspiel'; calledSuit: NonHerzSuit }
  | { type: 'wenz'; tout: boolean }
  | { type: 'geier'; tout: boolean }
  | { type: 'farbsolo'; suit: Suit; tout: boolean }
  | { type: 'sie' }
  | { type: 'ramsch' };

export type BidOption =
  | { type: 'pass' }
  | { type: 'sauspiel'; calledSuit: NonHerzSuit }
  | { type: 'wenz'; tout: boolean }
  | { type: 'geier'; tout: boolean }
  | { type: 'farbsolo'; suit: Suit; tout: boolean }
  | { type: 'sie' };

export type GamePhase =
  | 'knocking'
  | 'bidding'
  | 'kontra'
  | 'playing'
  | 'finished';

export interface TrickPlay {
  seat: SeatIndex;
  card: Card;
}

export interface Trick {
  leader: SeatIndex;
  plays: TrickPlay[];
  winner: SeatIndex | null;
  points: number;
}

export interface ScoreBreakdownItem {
  label: string;
  amount: number;
}

export interface RoundResult {
  contract: Contract;
  declarerSeat: SeatIndex | null;
  partnerSeat: SeatIndex | null;
  declarerPoints: number;
  defenderPoints: number;
  declarerTricks: number;
  defenderTricks: number;
  declarerWon: boolean;
  schneider: boolean;
  schwarz: boolean;
  laufende: number;
  laufendeParty: 'declarer' | 'defender' | 'none';
  knockCount: number;
  kontraCalled: boolean;
  reCalled: boolean;
  jungfrauCount: number;
  durchmarschSeat: SeatIndex | null;
  perOpponentValue: number;
  breakdown: ScoreBreakdownItem[];
  pointDeltas: [number, number, number, number];
  summaryText: string;
}

export interface PlayerSeatMeta {
  seat: SeatIndex;
  name: string;
  isBot: boolean;
  difficulty: BotDifficulty;
  playerId: string;
  connected: boolean;
}

export interface GameState {
  roundNumber: number;
  dealer: SeatIndex;
  phase: GamePhase;
  rules: LobbyRules;
  tariff: TariffConfig;
  hands: [Card[], Card[], Card[], Card[]];
  initialHands: [Card[], Card[], Card[], Card[]];
  currentTurn: SeatIndex;

  // Klopfen
  knockDecisions: [boolean | null, boolean | null, boolean | null, boolean | null];

  // Bidding
  bids: [BidOption | null, BidOption | null, BidOption | null, BidOption | null];
  passedBidding: [boolean, boolean, boolean, boolean];
  highestBid: Exclude<BidOption, { type: 'pass' }> | null;
  highestBidder: SeatIndex | null;

  // Kontra / Re
  kontraBy: SeatIndex | null;
  reBy: SeatIndex | null;
  kontraChecked: [boolean, boolean, boolean, boolean];
  reChecked: boolean;

  // Active Contract
  contract: Contract | null;
  declarerSeat: SeatIndex | null;
  partnerSeat: SeatIndex | null;

  // Ruf-Sau State
  calledAcePlayed: boolean;
  calledAceEscaped: boolean;

  // Trick Play
  currentTrick: Trick;
  completedTricks: Trick[];

  // Finished
  result: RoundResult | null;
}

/**
 * Projection sent to a single player/client (or bot):
 * never exposes opponents' hidden cards or unrevealed second half of hands during knocking.
 */
export interface PlayerView {
  roundNumber: number;
  dealer: SeatIndex;
  phase: GamePhase;
  rules: LobbyRules;
  tariff: TariffConfig;
  mySeat: SeatIndex;
  myHand: Card[];
  otherHandCounts: [number, number, number, number];
  currentTurn: SeatIndex;
  knockDecisions: [boolean | null, boolean | null, boolean | null, boolean | null];
  bids: [BidOption | null, BidOption | null, BidOption | null, BidOption | null];
  passedBidding: [boolean, boolean, boolean, boolean];
  highestBid: Exclude<BidOption, { type: 'pass' }> | null;
  highestBidder: SeatIndex | null;
  kontraBy: SeatIndex | null;
  reBy: SeatIndex | null;
  contract: Contract | null;
  declarerSeat: SeatIndex | null;
  publicPartnerSeat: SeatIndex | null;
  calledAcePlayed: boolean;
  calledAceEscaped: boolean;
  currentTrick: Trick;
  completedTricks: Trick[];
  lastTrick: Trick | null;
  legalCards: Card[];
  legalBids: BidOption[];
  canKontra: boolean;
  canRe: boolean;
  result: RoundResult | null;
  revealedHands: [Card[], Card[], Card[], Card[]] | null;
}

export type GameAction =
  | { type: 'KNOCK'; seat: SeatIndex; knock: boolean }
  | { type: 'BID'; seat: SeatIndex; bid: BidOption }
  | { type: 'KONTRA'; seat: SeatIndex; call: boolean }
  | { type: 'RE'; seat: SeatIndex; call: boolean }
  | { type: 'PLAY_CARD'; seat: SeatIndex; cardId: string };

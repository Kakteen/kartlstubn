import {create} from 'zustand';
import {soundFx} from '../audio/soundFx.ts';
import {
  BotDifficulty,
  BidOption,
  DEFAULT_RULES,
  DEFAULT_TARIFF,
  GameAction,
  GameState,
  LobbyRules,
  PlayerSeatMeta,
  PlayerView,
  RoundResult,
  SeatIndex,
  TariffConfig,
  Trick,
  applyAction,
  chooseBotBid,
  chooseBotCard,
  chooseBotKnock,
  chooseBotKontra,
  chooseBotRe,
  createRoundState,
  formatBidShort,
  formatCardName,
  formatContractName,
  getLegalCards,
  needsRedeal,
  nextSeat,
  suggestHumanBid,
  suggestHumanCard,
  toPlayerView,
} from '../engine/index.ts';

export interface TurnServerEntry {
  urls: string;
  username?: string;
  credential?: string;
}

export interface RoundHistoryItem {
  roundNumber: number;
  contractLabel: string;
  winnerLabel: string;
  declarerPoints: number;
  pointDeltas: [number, number, number, number];
  summaryText: string;
}

export interface QuickBubble {
  text: string;
  timestamp: number;
}

const STORAGE_KEYS = {
  PLAYER_ID: 'schafkopf_player_id',
  PLAYER_NAME: 'schafkopf_player_name',
  SETTINGS: 'schafkopf_settings_v1',
  TURN: 'schafkopf_turn_v1',
};

function getOrCreatePlayerId(): string {
  if (typeof window === 'undefined') return 'local-player';
  try {
    // Persistent across tabs/sessions (localStorage) so P2P reconnect keeps
    // the same seat. Migrate an id left in sessionStorage by older builds.
    const existing = window.localStorage.getItem(STORAGE_KEYS.PLAYER_ID);
    if (existing) return existing;
    const legacy = window.sessionStorage.getItem(STORAGE_KEYS.PLAYER_ID);
    if (legacy) {
      window.localStorage.setItem(STORAGE_KEYS.PLAYER_ID, legacy);
      return legacy;
    }
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `sk-${Math.random().toString(36).slice(2, 10)}-${Date.now().toString(36)}`;
    window.localStorage.setItem(STORAGE_KEYS.PLAYER_ID, generated);
    return generated;
  } catch {
    return `sk-${Math.random().toString(36).slice(2, 10)}`;
  }
}

function loadSavedName(): string {
  if (typeof window === 'undefined') return 'Spieler';
  try {
    return window.localStorage.getItem(STORAGE_KEYS.PLAYER_NAME) || 'Spieler';
  } catch {
    return 'Spieler';
  }
}

interface PersistedSettings {
  difficulty: BotDifficulty;
  rules: LobbyRules;
  tariff: TariffConfig;
  soundEnabled: boolean;
  showEyesInSolo: boolean;
}

function loadSavedSettings(): PersistedSettings {
  const fallback: PersistedSettings = {
    difficulty: 'mittel',
    rules: {...DEFAULT_RULES},
    tariff: {...DEFAULT_TARIFF},
    soundEnabled: true,
    showEyesInSolo: true,
  };
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.SETTINGS);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PersistedSettings>;
    return {
      difficulty: parsed.difficulty ?? fallback.difficulty,
      rules: {...fallback.rules, ...(parsed.rules ?? {})},
      tariff: {...fallback.tariff, ...(parsed.tariff ?? {})},
      soundEnabled: parsed.soundEnabled ?? fallback.soundEnabled,
      showEyesInSolo: parsed.showEyesInSolo ?? fallback.showEyesInSolo,
    };
  } catch {
    return fallback;
  }
}

function saveSettings(settings: PersistedSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
  } catch {
    // ignore storage quota errors
  }
}

function loadTurnServers(): TurnServerEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.TURN);
    if (!raw) return [];
    return JSON.parse(raw) as TurnServerEntry[];
  } catch {
    return [];
  }
}

function createSoloSeats(playerName: string, playerId: string, difficulty: BotDifficulty): PlayerSeatMeta[] {
  return [
    {seat: 0, name: playerName.trim() || 'Du', isBot: false, difficulty, playerId, connected: true},
    {seat: 1, name: 'Sepp', isBot: true, difficulty, playerId: 'bot-1', connected: true},
    {seat: 2, name: 'Vroni', isBot: true, difficulty, playerId: 'bot-2', connected: true},
    {seat: 3, name: 'Xaver', isBot: true, difficulty, playerId: 'bot-3', connected: true},
  ];
}

export interface GameStoreState {
  screen: 'home' | 'lobby' | 'table';
  mode: 'solo' | 'multiplayer';
  playerId: string;
  playerName: string;
  difficulty: BotDifficulty;
  rules: LobbyRules;
  tariff: TariffConfig;
  soundEnabled: boolean;
  showEyesInSolo: boolean;
  turnServers: TurnServerEntry[];

  // Active Game
  seats: PlayerSeatMeta[];
  mySeat: SeatIndex;
  scores: [number, number, number, number];
  roundHistory: RoundHistoryItem[];
  gameState: GameState | null;
  remoteView: PlayerView | null;
  soloSnapshots: GameState[];
  displayedTrick: Trick | null;
  dealBanner: string | null;
  redealBanner: string | null;
  hintCardId: string | null;
  hintBid: BidOption | null;
  hintReason: string | null;
  quickBubbles: Partial<Record<SeatIndex, QuickBubble>>;

  // Multiplayer metadata (used in Phase 4)
  roomCode: string | null;
  isHost: boolean;
  connectionStatus: 'idle' | 'connecting' | 'connected' | 'error';
  connectionTransport: 'p2p' | 'relay' | null;
  connectionError: string | null;
  peerCount: number;
  mpActionHandler: ((action: GameAction) => void) | null;
  mpNextRoundHandler: (() => void) | null;
  mpQuickMessageHandler: ((text: string) => void) | null;
  mpLeaveHandler: (() => void) | null;

  // Actions
  setPlayerName: (name: string) => void;
  setDifficulty: (diff: BotDifficulty) => void;
  updateRules: (partial: Partial<LobbyRules>) => void;
  updateTariff: (partial: Partial<TariffConfig>) => void;
  toggleSound: () => void;
  toggleShowEyes: () => void;
  setTurnServers: (servers: TurnServerEntry[]) => void;
  setScreen: (screen: 'home' | 'lobby' | 'table') => void;

  // Solo flow
  startSoloGame: () => void;
  startNextSoloRound: () => void;
  leaveTable: () => void;
  dispatchHumanAction: (action: GameAction) => void;
  undoLastHumanMove: () => void;
  requestHint: () => void;
  clearHint: () => void;
  sendQuickMessage: (text: string) => void;
  showQuickBubble: (seat: SeatIndex, text: string) => void;

  // Multiplayer bindings (Phase 4)
  setMultiplayerHandlers: (handlers: {
    onAction?: (action: GameAction) => void;
    onNextRound?: () => void;
    onQuickMessage?: (text: string) => void;
    onLeave?: () => void;
  }) => void;
  applyMultiplayerView: (payload: {
    view: PlayerView;
    seats: PlayerSeatMeta[];
    scores: [number, number, number, number];
    roundHistory: RoundHistoryItem[];
    isHost: boolean;
    roomCode: string;
    displayedTrick?: Trick | null;
    redealBanner?: string | null;
  }) => void;
  setMultiplayerStatus: (status: {
    connectionStatus?: 'idle' | 'connecting' | 'connected' | 'error';
    connectionTransport?: 'p2p' | 'relay' | null;
    connectionError?: string | null;
    peerCount?: number;
    roomCode?: string | null;
    isHost?: boolean;
    seats?: PlayerSeatMeta[];
  }) => void;
}

let botTimer: ReturnType<typeof setTimeout> | null = null;
let trickPauseTimer: ReturnType<typeof setTimeout> | null = null;
let redealTimer: ReturnType<typeof setTimeout> | null = null;
let dealBannerTimer: ReturnType<typeof setTimeout> | null = null;

function clearAllTimers() {
  if (botTimer) {
    clearTimeout(botTimer);
    botTimer = null;
  }
  if (trickPauseTimer) {
    clearTimeout(trickPauseTimer);
    trickPauseTimer = null;
  }
  if (redealTimer) {
    clearTimeout(redealTimer);
    redealTimer = null;
  }
  if (dealBannerTimer) {
    clearTimeout(dealBannerTimer);
    dealBannerTimer = null;
  }
}

const initialSettings = loadSavedSettings();
const initialPlayerId = getOrCreatePlayerId();
soundFx.setEnabled(initialSettings.soundEnabled);

export const useGameStore = create<GameStoreState>((set, get) => {
  function recordFinishedRound(
    prev: GameStoreState,
    result: RoundResult,
    roundNumber: number,
  ): {scores: [number, number, number, number]; roundHistory: RoundHistoryItem[]} {
    // Guard against double-recording (e.g. undo-after-finish followed by a
    // replay to the same finish, or a host snapshot resumed mid-finish).
    if (prev.roundHistory.some((h) => h.roundNumber === roundNumber)) {
      return {scores: prev.scores, roundHistory: prev.roundHistory};
    }
    const scores: [number, number, number, number] = [
      prev.scores[0] + result.pointDeltas[0],
      prev.scores[1] + result.pointDeltas[1],
      prev.scores[2] + result.pointDeltas[2],
      prev.scores[3] + result.pointDeltas[3],
    ];
    const contractLabel = formatContractName(result.contract);
    let winnerLabel = '';
    if (result.contract.type === 'ramsch') {
      if (result.durchmarschSeat !== null) {
        winnerLabel = `${prev.seats[result.durchmarschSeat]?.name ?? 'Spieler'} (Durchmarsch)`;
      } else {
        winnerLabel = `Verlierer: ${prev.seats[result.declarerSeat ?? 0]?.name ?? ''}`;
      }
    } else if (result.declarerWon) {
      const dName = prev.seats[result.declarerSeat ?? 0]?.name ?? '';
      const pName =
        result.partnerSeat !== null ? ` & ${prev.seats[result.partnerSeat]?.name ?? ''}` : '';
      winnerLabel = `${dName}${pName}`;
    } else {
      winnerLabel = 'Nichtspieler';
    }

    const entry: RoundHistoryItem = {
      roundNumber,
      contractLabel,
      winnerLabel,
      declarerPoints: result.declarerPoints,
      pointDeltas: result.pointDeltas,
      summaryText: result.summaryText,
    };
    return {
      scores,
      roundHistory: [entry, ...prev.roundHistory],
    };
  }

  function applySoloTransition(nextState: GameState, action: GameAction, prevState: GameState) {
    // Sound feedback
    if (action.type === 'KNOCK' && action.knock) {
      soundFx.playKnock();
    } else if (action.type === 'BID' && action.bid.type !== 'pass') {
      soundFx.playBid();
    } else if (action.type === 'PLAY_CARD') {
      soundFx.playCard();
    }

    const trickJustCompleted =
      nextState.completedTricks.length > prevState.completedTricks.length;

    if (trickJustCompleted) {
      const completedTrick =
        nextState.completedTricks[nextState.completedTricks.length - 1];
      set({
        gameState: nextState,
        displayedTrick: completedTrick,
        hintCardId: null,
        hintBid: null,
        hintReason: null,
      });

      if (trickPauseTimer) clearTimeout(trickPauseTimer);
      trickPauseTimer = setTimeout(() => {
        trickPauseTimer = null;
        soundFx.playTrickWin();
        const latest = get();
        if (latest.mode !== 'solo' || !latest.gameState) return;

        if (latest.gameState.phase === 'finished' && latest.gameState.result) {
          const updated = recordFinishedRound(
            latest,
            latest.gameState.result,
            latest.gameState.roundNumber,
          );
          const humanWon = latest.gameState.result.pointDeltas[0] > 0;
          soundFx.playRoundEnd(humanWon);
          set({
            displayedTrick: null,
            scores: updated.scores,
            roundHistory: updated.roundHistory,
            soloSnapshots: [],
          });
        } else {
          set({displayedTrick: null});
          scheduleBotStep();
        }
      }, 1000);
      return;
    }

    // Immediate finish (Sie or Redeal)
    if (nextState.phase === 'finished') {
      if (needsRedeal(nextState)) {
        set({
          gameState: nextState,
          redealBanner: 'Alle haben gepasst – Karten werden neu gemischt…',
        });
        redealTimer = setTimeout(() => {
          redealTimer = null;
          const curr = get();
          if (curr.mode !== 'solo' || !curr.gameState) return;
          const fresh = createRoundState({
            roundNumber: curr.gameState.roundNumber,
            dealer: nextSeat(curr.gameState.dealer),
            rules: curr.rules,
            tariff: curr.tariff,
          });
          set({
            gameState: fresh,
            soloSnapshots: [],
            redealBanner: null,
            displayedTrick: null,
            dealBanner: `Runde ${fresh.roundNumber} · Neu gegeben`,
          });
          dealBannerTimer = setTimeout(() => set({dealBanner: null}), 1400);
          scheduleBotStep();
        }, 1250);
        return;
      }

      if (nextState.result) {
        const updated = recordFinishedRound(
          get(),
          nextState.result,
          nextState.roundNumber,
        );
        soundFx.playRoundEnd(nextState.result.pointDeltas[0] > 0);
        set({
          gameState: nextState,
          scores: updated.scores,
          roundHistory: updated.roundHistory,
          soloSnapshots: [],
          hintCardId: null,
          hintBid: null,
          hintReason: null,
        });
        return;
      }
    }

    set({
      gameState: nextState,
      hintCardId: null,
      hintBid: null,
      hintReason: null,
    });
    scheduleBotStep();
  }

  function scheduleBotStep() {
    if (botTimer) {
      clearTimeout(botTimer);
      botTimer = null;
    }
    const curr = get();
    if (curr.mode !== 'solo' || !curr.gameState || curr.displayedTrick) return;
    const state = curr.gameState;
    if (state.phase === 'finished') return;

    const seatMeta = curr.seats[state.currentTurn];
    if (!seatMeta || !seatMeta.isBot) return;

    const delay = state.phase === 'playing' ? 540 : 420;
    botTimer = setTimeout(() => {
      botTimer = null;
      const latest = get();
      if (latest.mode !== 'solo' || !latest.gameState || latest.displayedTrick) return;
      const gs = latest.gameState;
      if (gs.phase === 'finished') return;

      const activeSeat = gs.currentTurn;
      const activeMeta = latest.seats[activeSeat];
      if (!activeMeta?.isBot) return;

      const view = toPlayerView(gs, activeSeat);
      let action: GameAction;
      if (gs.phase === 'knocking') {
        action = {
          type: 'KNOCK',
          seat: activeSeat,
          knock: chooseBotKnock(view, activeMeta.difficulty),
        };
      } else if (gs.phase === 'bidding') {
        action = {
          type: 'BID',
          seat: activeSeat,
          bid: chooseBotBid(view, activeMeta.difficulty),
        };
      } else if (gs.phase === 'kontra') {
        if (view.canKontra) {
          action = {
            type: 'KONTRA',
            seat: activeSeat,
            call: chooseBotKontra(view, activeMeta.difficulty),
          };
        } else {
          action = {
            type: 'RE',
            seat: activeSeat,
            call: chooseBotRe(view, activeMeta.difficulty),
          };
        }
      } else {
        const card = chooseBotCard(view, activeMeta.difficulty);
        action = {
          type: 'PLAY_CARD',
          seat: activeSeat,
          cardId: card.id,
        };
      }

      const nextState = applyAction(gs, action);
      applySoloTransition(nextState, action, gs);
    }, delay);
  }

  return {
    screen: 'home',
    mode: 'solo',
    playerId: initialPlayerId,
    playerName: loadSavedName(),
    difficulty: initialSettings.difficulty,
    rules: initialSettings.rules,
    tariff: initialSettings.tariff,
    soundEnabled: initialSettings.soundEnabled,
    showEyesInSolo: initialSettings.showEyesInSolo,
    turnServers: loadTurnServers(),

    seats: createSoloSeats(loadSavedName(), initialPlayerId, initialSettings.difficulty),
    mySeat: 0,
    scores: [0, 0, 0, 0],
    roundHistory: [],
    gameState: null,
    remoteView: null,
    soloSnapshots: [],
    displayedTrick: null,
    dealBanner: null,
    redealBanner: null,
    hintCardId: null,
    hintBid: null,
    hintReason: null,
    quickBubbles: {},

    roomCode: null,
    isHost: false,
    connectionStatus: 'idle',
    connectionTransport: null,
    connectionError: null,
    peerCount: 0,
    mpActionHandler: null,
    mpNextRoundHandler: null,
    mpQuickMessageHandler: null,
    mpLeaveHandler: null,

    setPlayerName: (name) => {
      try {
        window.localStorage.setItem(STORAGE_KEYS.PLAYER_NAME, name);
      } catch {
        // ignore
      }
      set({playerName: name});
    },

    setDifficulty: (difficulty) => {
      set((s) => {
        const next: PersistedSettings = {
          difficulty,
          rules: s.rules,
          tariff: s.tariff,
          soundEnabled: s.soundEnabled,
          showEyesInSolo: s.showEyesInSolo,
        };
        saveSettings(next);
        return {difficulty};
      });
    },

    updateRules: (partial) => {
      set((s) => {
        const rules = {...s.rules, ...partial};
        saveSettings({
          difficulty: s.difficulty,
          rules,
          tariff: s.tariff,
          soundEnabled: s.soundEnabled,
          showEyesInSolo: s.showEyesInSolo,
        });
        return {rules};
      });
    },

    updateTariff: (partial) => {
      set((s) => {
        const tariff = {...s.tariff, ...partial};
        saveSettings({
          difficulty: s.difficulty,
          rules: s.rules,
          tariff,
          soundEnabled: s.soundEnabled,
          showEyesInSolo: s.showEyesInSolo,
        });
        return {tariff};
      });
    },

    toggleSound: () => {
      set((s) => {
        const soundEnabled = !s.soundEnabled;
        soundFx.setEnabled(soundEnabled);
        saveSettings({
          difficulty: s.difficulty,
          rules: s.rules,
          tariff: s.tariff,
          soundEnabled,
          showEyesInSolo: s.showEyesInSolo,
        });
        return {soundEnabled};
      });
    },

    toggleShowEyes: () => {
      set((s) => {
        const showEyesInSolo = !s.showEyesInSolo;
        saveSettings({
          difficulty: s.difficulty,
          rules: s.rules,
          tariff: s.tariff,
          soundEnabled: s.soundEnabled,
          showEyesInSolo,
        });
        return {showEyesInSolo};
      });
    },

    setTurnServers: (turnServers) => {
      try {
        window.localStorage.setItem(STORAGE_KEYS.TURN, JSON.stringify(turnServers));
      } catch {
        // ignore
      }
      set({turnServers});
    },

    setScreen: (screen) => set({screen}),

    startSoloGame: () => {
      clearAllTimers();
      const s = get();
      const seats = createSoloSeats(s.playerName, s.playerId, s.difficulty);
      const firstRound = createRoundState({
        roundNumber: 1,
        dealer: 0,
        rules: s.rules,
        tariff: s.tariff,
      });
      set({
        screen: 'table',
        mode: 'solo',
        seats,
        mySeat: 0,
        scores: [0, 0, 0, 0],
        roundHistory: [],
        gameState: firstRound,
        remoteView: null,
        soloSnapshots: [],
        displayedTrick: null,
        redealBanner: null,
        quickBubbles: {},
        dealBanner: 'Runde 1 · Karten ausgeteilt',
        hintCardId: null,
        hintBid: null,
        hintReason: null,
      });
      dealBannerTimer = setTimeout(() => set({dealBanner: null}), 1400);
      scheduleBotStep();
    },

    startNextSoloRound: () => {
      clearAllTimers();
      const s = get();
      if (!s.gameState) return;
      const nextNum = s.gameState.roundNumber + 1;
      const nextDealer = nextSeat(s.gameState.dealer);
      const nextRound = createRoundState({
        roundNumber: nextNum,
        dealer: nextDealer,
        rules: s.rules,
        tariff: s.tariff,
      });
      set({
        gameState: nextRound,
        soloSnapshots: [],
        displayedTrick: null,
        redealBanner: null,
        dealBanner: `Runde ${nextNum} · Geber: ${s.seats[nextDealer]?.name ?? ''}`,
        hintCardId: null,
        hintBid: null,
        hintReason: null,
      });
      dealBannerTimer = setTimeout(() => set({dealBanner: null}), 1400);
      scheduleBotStep();
    },

    leaveTable: () => {
      clearAllTimers();
      const s = get();
      if (s.mode === 'multiplayer' && s.mpLeaveHandler) {
        s.mpLeaveHandler();
      }
      set({
        screen: 'home',
        gameState: null,
        remoteView: null,
        soloSnapshots: [],
        displayedTrick: null,
        redealBanner: null,
        dealBanner: null,
        hintCardId: null,
        hintBid: null,
        hintReason: null,
        roomCode: null,
        connectionStatus: 'idle',
        connectionTransport: null,
        connectionError: null,
      });
    },

    dispatchHumanAction: (action) => {
      const s = get();
      if (s.mode === 'multiplayer') {
        if (s.mpActionHandler) {
          s.mpActionHandler(action);
        }
        return;
      }
      if (!s.gameState || s.displayedTrick) return;
      if (s.gameState.currentTurn !== s.mySeat) return;

      if (action.type === 'PLAY_CARD') {
        const legal = getLegalCards(s.gameState, s.mySeat);
        if (!legal.some((c) => c.id === action.cardId)) return;
      }

      try {
        const nextState = applyAction(s.gameState, action);
        // Save snapshot right before human action for Solo Undo
        const snapshot = structuredClone(s.gameState);
        set({soloSnapshots: [...s.soloSnapshots, snapshot]});
        applySoloTransition(nextState, action, s.gameState);
      } catch (err) {
        console.warn('Ungültige Aktion abgewiesen:', err);
      }
    },

    undoLastHumanMove: () => {
      const s = get();
      if (s.mode !== 'solo' || s.soloSnapshots.length === 0) return;
      // Never undo across a recorded finish (scores/history already applied).
      if (s.gameState?.phase === 'finished') return;
      clearAllTimers();
      const snapshots = [...s.soloSnapshots];
      const restored = snapshots.pop()!;
      set({
        gameState: restored,
        soloSnapshots: snapshots,
        displayedTrick: null,
        redealBanner: null,
        hintCardId: null,
        hintBid: null,
        hintReason: null,
      });
    },

    requestHint: () => {
      const s = get();
      const view =
        s.mode === 'solo' && s.gameState
          ? toPlayerView(s.gameState, s.mySeat)
          : s.remoteView;
      if (!view || view.currentTurn !== view.mySeat) return;

      if (view.phase === 'bidding') {
        const bid = suggestHumanBid(view);
        const reason =
          bid.type === 'pass'
            ? 'Vorschlag: Weiter — Blatt ist zu schwach für ein sicheres Spiel.'
            : `Vorschlag: ${formatBidShort(bid)} — gute Trumpf- und Augenstärke.`;
        set({hintBid: bid, hintCardId: null, hintReason: reason});
      } else if (view.phase === 'playing') {
        const card = suggestHumanCard(view);
        const reason =
          view.currentTrick.plays.length === 0
            ? `Vorschlag: ${formatCardName(card)} ausspielen.`
            : `Vorschlag: ${formatCardName(card)} zugeben.`;
        set({hintCardId: card.id, hintBid: null, hintReason: reason});
      } else if (view.phase === 'knocking') {
        const shouldKnock = chooseBotKnock(view, 'schwer');
        set({
          hintCardId: null,
          hintBid: null,
          hintReason: shouldKnock
            ? 'Vorschlag: Klopfen — starke erste vier Karten!'
            : 'Vorschlag: Weiter — erst die nächsten vier Karten abwarten.',
        });
      } else if (view.phase === 'kontra') {
        if (view.canKontra) {
          const shouldKontra = chooseBotKontra(view, 'schwer');
          set({
            hintCardId: null,
            hintBid: null,
            hintReason: shouldKontra
              ? 'Vorschlag: Kontra! — starkes Gegenblatt gegen die Ansage.'
              : 'Vorschlag: Weiter — Risiko für Kontra zu hoch.',
          });
        } else if (view.canRe) {
          const shouldRe = chooseBotRe(view, 'schwer');
          set({
            hintCardId: null,
            hintBid: null,
            hintReason: shouldRe
              ? 'Vorschlag: Re! — sehr sicheres Blatt trotz Kontra.'
              : 'Vorschlag: Weiter — Kontra ruhig annehmen ohne Re.',
          });
        }
      }
    },

    clearHint: () => set({hintCardId: null, hintBid: null, hintReason: null}),

    sendQuickMessage: (text) => {
      const s = get();
      if (s.mode === 'multiplayer' && s.mpQuickMessageHandler) {
        s.mpQuickMessageHandler(text);
      } else {
        s.showQuickBubble(s.mySeat, text);
      }
    },

    showQuickBubble: (seat, text) => {
      const timestamp = Date.now();
      set((s) => ({
        quickBubbles: {
          ...s.quickBubbles,
          [seat]: {text, timestamp},
        },
      }));
      setTimeout(() => {
        set((s) => {
          const current = s.quickBubbles[seat];
          if (!current || current.timestamp !== timestamp) return s;
          const copy = {...s.quickBubbles};
          delete copy[seat];
          return {quickBubbles: copy};
        });
      }, 2800);
    },

    setMultiplayerHandlers: (handlers) =>
      set({
        mpActionHandler: handlers.onAction ?? null,
        mpNextRoundHandler: handlers.onNextRound ?? null,
        mpQuickMessageHandler: handlers.onQuickMessage ?? null,
        mpLeaveHandler: handlers.onLeave ?? null,
      }),

    applyMultiplayerView: ({
      view,
      seats,
      scores,
      roundHistory,
      isHost,
      roomCode,
      displayedTrick,
      redealBanner,
    }) => {
      const prev = get();
      if (
        prev.remoteView &&
        view.completedTricks.length > prev.remoteView.completedTricks.length &&
        !displayedTrick
      ) {
        soundFx.playTrickWin();
      }
      if (
        prev.remoteView &&
        prev.remoteView.phase !== 'finished' &&
        view.phase === 'finished' &&
        view.result &&
        !displayedTrick
      ) {
        soundFx.playRoundEnd(view.result.pointDeltas[view.mySeat] > 0);
      }

      set({
        screen: 'table',
        mode: 'multiplayer',
        remoteView: view,
        mySeat: view.mySeat,
        seats,
        scores,
        roundHistory,
        isHost,
        roomCode,
        displayedTrick: displayedTrick ?? null,
        redealBanner: redealBanner ?? null,
        connectionStatus: 'connected',
        connectionError: null,
        hintCardId: null,
        hintBid: null,
        hintReason: null,
      });
    },

    setMultiplayerStatus: (status) =>
      set((s) => ({
        connectionStatus: status.connectionStatus ?? s.connectionStatus,
        connectionTransport:
          status.connectionTransport !== undefined
            ? status.connectionTransport
            : s.connectionTransport,
        connectionError:
          status.connectionError !== undefined ? status.connectionError : s.connectionError,
        peerCount: status.peerCount !== undefined ? status.peerCount : s.peerCount,
        roomCode: status.roomCode !== undefined ? status.roomCode : s.roomCode,
        isHost: status.isHost !== undefined ? status.isHost : s.isHost,
        seats: status.seats ?? s.seats,
      })),
  };
});

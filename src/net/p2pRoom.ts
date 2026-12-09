import {joinRoom} from 'trystero';
import {
  BotDifficulty,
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
  formatContractName,
  needsRedeal,
  nextSeat,
  toPlayerView,
} from '../engine/index.ts';
import {RoundHistoryItem, TurnServerEntry, useGameStore} from '../store/useGameStore.ts';
import {
  RelayEnvelope,
  RelayFallbackChannel,
  createRelayFallbackChannel,
} from './relayFallback.ts';

const APP_ID = 'stammtisch-schafkopf-p2p-v1';
const HOST_STORAGE_PREFIX = 'schafkopf_host_room_';
const DEFAULT_STUN_SERVERS = [
  'stun:stun.l.google.com:19302',
  'stun:stun1.l.google.com:19302',
  'stun:stun.cloudflare.com:3478',
];

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function createMsgId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

export function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < 5; i++) {
    code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  }
  return code;
}

export function normalizeRoomCode(input: string): string {
  const hashMatch = input.match(/room=([A-Za-z0-9]{5})/i);
  if (hashMatch) {
    return hashMatch[1].toUpperCase();
  }
  return input
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 5);
}

export function buildInviteUrl(roomCode: string): string {
  if (typeof window === 'undefined') return `#room=${roomCode}`;
  const base = `${window.location.origin}${window.location.pathname}${window.location.search}`;
  return `${base}#room=${roomCode}`;
}

export function parseRoomCodeFromHash(): string | null {
  if (typeof window === 'undefined') return null;
  const hash = window.location.hash;
  const match = hash.match(/room=([A-Za-z0-9]{5})/i);
  return match ? match[1].toUpperCase() : null;
}

function getConfiguredStunUrls(): string[] | undefined {
  if (typeof window === 'undefined') return undefined;
  try {
    const params = new URLSearchParams(window.location.search);
    const paramStun = params.get('stun');
    if (paramStun) {
      return paramStun
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    }
  } catch {
    // ignore
  }
  return undefined;
}

function getConfiguredRelayUrls(): string[] | undefined {
  if (typeof window === 'undefined') return undefined;
  try {
    const params = new URLSearchParams(window.location.search);
    const paramRelay = params.get('relay');
    if (paramRelay) {
      return paramRelay
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    }
    const stored = window.localStorage.getItem('schafkopf_relay_urls');
    if (stored) {
      const parsed = JSON.parse(stored) as string[];
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore
  }
  return undefined;
}

interface HelloPayload {
  msgId?: string;
  playerId: string;
  name: string;
  role: 'host' | 'client';
}

interface LobbySyncPayload {
  msgId?: string;
  roomCode: string;
  hostPlayerId: string;
  phase: 'waiting' | 'playing';
  seats: PlayerSeatMeta[];
  rules: LobbyRules;
  tariff: TariffConfig;
  scores: [number, number, number, number];
  roundHistory: RoundHistoryItem[];
}

interface PrivateStatePayload {
  msgId?: string;
  roomCode: string;
  view: PlayerView;
  seats: PlayerSeatMeta[];
  scores: [number, number, number, number];
  roundHistory: RoundHistoryItem[];
  displayedTrick?: Trick | null;
  redealBanner?: string | null;
}

interface ActionPayload {
  msgId?: string;
  playerId: string;
  action: GameAction;
}

interface QuickMessagePayload {
  msgId?: string;
  seat: SeatIndex;
  text: string;
}

interface ErrorPayload {
  msgId?: string;
  message: string;
}

interface HostSavedSnapshot {
  roomCode: string;
  hostPlayerId: string;
  phase: 'waiting' | 'playing';
  seats: PlayerSeatMeta[];
  rules: LobbyRules;
  tariff: TariffConfig;
  scores: [number, number, number, number];
  roundHistory: RoundHistoryItem[];
  gameState: GameState | null;
  updatedAt: number;
}

export function hasSavedHostSession(roomCode: string, playerId: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const raw = window.localStorage.getItem(`${HOST_STORAGE_PREFIX}${roomCode}`);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as HostSavedSnapshot;
    return parsed.hostPlayerId === playerId && parsed.phase === 'playing' && !!parsed.gameState;
  } catch {
    return false;
  }
}

export function getSavedHostRoomCode(playerId: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (key && key.startsWith(HOST_STORAGE_PREFIX)) {
        const raw = window.localStorage.getItem(key);
        if (!raw) continue;
        const parsed = JSON.parse(raw) as HostSavedSnapshot;
        if (
          parsed.hostPlayerId === playerId &&
          parsed.phase === 'playing' &&
          parsed.gameState
        ) {
          return parsed.roomCode;
        }
      }
    }
  } catch {
    // ignore
  }
  return null;
}

function mapRoomError(code: string, turnConfigured: boolean): string {
  switch (code) {
    case 'relay-failed':
      return 'Verbindung zum Signal-Relay fehlgeschlagen. Prüfe deine Internetverbindung oder versuche es erneut.';
    case 'peer-connect-failed':
      return turnConfigured
        ? 'Direkte WebRTC-Verbindung fehlgeschlagen. Nutze das verschlüsselte Relay oder prüfe die TURN-Daten.'
        : 'Direkte WebRTC-Verbindung blockiert — wechsle auf verschlüsseltes Relay.';
    case 'room-full':
      return 'Dieser Tisch ist bereits mit 4 Spielern voll besetzt.';
    case 'handshake-failed':
      return 'Direkter WebRTC-Aufbau unterbrochen — verschlüsseltes Relay übernimmt.';
    default:
      return 'Verbindungsproblem aufgetreten. Bitte erneut versuchen.';
  }
}

class P2PRoomController {
  private room: ReturnType<typeof joinRoom> | null = null;
  private relayFallback: RelayFallbackChannel | null = null;
  private isHost = false;
  private roomCode = '';
  private hostPlayerId = '';
  private myPlayerId = '';
  private clientName = 'Gast';
  private lobbyPhase: 'waiting' | 'playing' = 'waiting';
  private seats: PlayerSeatMeta[] = [];
  private rules: LobbyRules | null = null;
  private tariff: TariffConfig | null = null;
  private scores: [number, number, number, number] = [0, 0, 0, 0];
  private roundHistory: RoundHistoryItem[] = [];
  private gameState: GameState | null = null;
  private displayedTrick: Trick | null = null;
  private redealBanner: string | null = null;

  private peerIdBySeat: Partial<Record<SeatIndex, string>> = {};
  private relayFallbackSeats = new Set<SeatIndex>();
  private useRelayFallback = false;
  private receivedLobbyOrState = false;
  private seenMsgIds = new Set<string>();

  private botTimer: ReturnType<typeof setTimeout> | null = null;
  private redealTimer: ReturnType<typeof setTimeout> | null = null;
  private trickPauseTimer: ReturnType<typeof setTimeout> | null = null;
  private fallbackHelloTimer: ReturnType<typeof setTimeout> | null = null;
  private fallbackRetryTimer: ReturnType<typeof setTimeout> | null = null;
  private relayErrorGraceTimer: ReturnType<typeof setTimeout> | null = null;

  private sendHello: ((data: HelloPayload, opts?: {target?: string}) => Promise<void>) | null =
    null;
  private sendLobby: ((data: LobbySyncPayload, opts?: {target?: string}) => Promise<void>) | null =
    null;
  private sendState:
    | ((data: PrivateStatePayload, opts?: {target?: string}) => Promise<void>)
    | null = null;
  private sendAction: ((data: ActionPayload, opts?: {target?: string}) => Promise<void>) | null =
    null;
  private sendError: ((data: ErrorPayload, opts?: {target?: string}) => Promise<void>) | null =
    null;
  private sendQuickMsg:
    | ((data: QuickMessagePayload, opts?: {target?: string}) => Promise<void>)
    | null = null;

  public getLobbyInfo(): {
    roomCode: string;
    isHost: boolean;
    phase: 'waiting' | 'playing';
    seats: PlayerSeatMeta[];
  } {
    return {
      roomCode: this.roomCode,
      isHost: this.isHost,
      phase: this.lobbyPhase,
      seats: this.seats,
    };
  }

  private markMsgSeen(msgId?: string): boolean {
    if (!msgId) return true;
    if (this.seenMsgIds.has(msgId)) return false;
    this.seenMsgIds.add(msgId);
    if (this.seenMsgIds.size > 500) {
      const oldest = this.seenMsgIds.values().next().value;
      if (oldest) this.seenMsgIds.delete(oldest);
    }
    return true;
  }

  public createHostRoom(params: {
    roomCode?: string;
    playerId: string;
    playerName: string;
    difficulty: BotDifficulty;
    rules: LobbyRules;
    tariff: TariffConfig;
    turnServers: TurnServerEntry[];
    resumeIfSaved?: boolean;
  }): string {
    this.leave();

    const code = normalizeRoomCode(params.roomCode || generateRoomCode());
    this.isHost = true;
    this.roomCode = code;
    this.hostPlayerId = params.playerId;
    this.myPlayerId = params.playerId;
    this.displayedTrick = null;
    this.redealBanner = null;

    const saved = params.resumeIfSaved ? this.loadHostSnapshot(code, params.playerId) : null;
    if (saved) {
      this.lobbyPhase = saved.phase;
      this.seats = saved.seats.map((s) => ({
        ...s,
        connected: s.seat === 0 ? true : s.isBot,
      }));
      this.rules = saved.rules;
      this.tariff = saved.tariff;
      this.scores = saved.scores;
      this.roundHistory = saved.roundHistory;
      this.gameState = saved.gameState;
    } else {
      this.lobbyPhase = 'waiting';
      this.rules = {...params.rules};
      this.tariff = {...params.tariff};
      this.scores = [0, 0, 0, 0];
      this.roundHistory = [];
      this.gameState = null;
      this.seats = [
        {
          seat: 0,
          name: params.playerName.trim() || 'Gastgeber',
          isBot: false,
          difficulty: params.difficulty,
          playerId: params.playerId,
          connected: true,
        },
        {
          seat: 1,
          name: 'Sepp (Bot)',
          isBot: true,
          difficulty: params.difficulty,
          playerId: 'bot-1',
          connected: true,
        },
        {
          seat: 2,
          name: 'Vroni (Bot)',
          isBot: true,
          difficulty: params.difficulty,
          playerId: 'bot-2',
          connected: true,
        },
        {
          seat: 3,
          name: 'Xaver (Bot)',
          isBot: true,
          difficulty: params.difficulty,
          playerId: 'bot-3',
          connected: true,
        },
      ];
    }

    this.connectRoom(code, params.turnServers);

    useGameStore.getState().setMultiplayerHandlers({
      onAction: (action) => this.handleHostLocalAction(action),
      onNextRound: () => this.startNextRound(),
      onQuickMessage: (text) => this.broadcastQuickMessage(0, text),
      onLeave: () => this.leave(),
    });

    useGameStore.getState().setMultiplayerStatus({
      connectionStatus: 'connected',
      connectionTransport: 'p2p',
      connectionError: null,
      roomCode: code,
      isHost: true,
      seats: [...this.seats],
      peerCount: 0,
    });

    if (this.lobbyPhase === 'playing' && this.gameState) {
      this.syncAllStates();
      this.scheduleHostBotIfNeeded();
    }

    return code;
  }

  public joinClientRoom(params: {
    roomCode: string;
    playerId: string;
    playerName: string;
    turnServers: TurnServerEntry[];
  }): void {
    this.leave();

    const code = normalizeRoomCode(params.roomCode);
    this.isHost = false;
    this.roomCode = code;
    this.myPlayerId = params.playerId;
    this.clientName = params.playerName.trim() || 'Gast';
    this.receivedLobbyOrState = false;
    this.displayedTrick = null;
    this.redealBanner = null;

    useGameStore.getState().setMultiplayerHandlers({
      onAction: (action) => {
        this.sendClientAction(action);
      },
      onQuickMessage: (text) => {
        const seat = useGameStore.getState().mySeat;
        this.broadcastQuickMessage(seat, text);
      },
      onLeave: () => this.leave(),
    });

    useGameStore.getState().setMultiplayerStatus({
      connectionStatus: 'connecting',
      connectionTransport: null,
      connectionError: null,
      roomCode: code,
      isHost: false,
      peerCount: 0,
    });

    this.connectRoom(code, params.turnServers);
  }

  private sendClientAction(action: GameAction): void {
    const payload: ActionPayload = {
      msgId: createMsgId(),
      playerId: this.myPlayerId,
      action,
    };
    const hasWebRtcPeer =
      !this.useRelayFallback && Object.keys(this.room?.getPeers() ?? {}).length > 0;
    if (hasWebRtcPeer && this.sendAction) {
      void this.sendAction(payload);
    } else {
      void this.relayFallback?.send({
        id: payload.msgId!,
        from: this.myPlayerId,
        to: this.hostPlayerId || undefined,
        kind: 'action',
        data: payload,
      });
    }
  }

  private sendClientHelloViaRelay(): void {
    if (this.isHost || !this.relayFallback) return;
    const msgId = createMsgId();
    const hello: HelloPayload = {
      msgId,
      playerId: this.myPlayerId,
      name: this.clientName,
      role: 'client',
    };
    void this.relayFallback.send({
      id: msgId,
      from: this.myPlayerId,
      kind: 'hello',
      data: hello,
    });
  }

  private connectRoom(code: string, turnServers: TurnServerEntry[]): void {
    const relayUrls = getConfiguredRelayUrls();
    const stunUrls = getConfiguredStunUrls();
    const validTurns = turnServers
      .filter((t) => t.urls.trim().length > 0)
      .map((t) => ({
        urls: t.urls.trim(),
        ...(t.username ? {username: t.username} : {}),
        ...(t.credential ? {credential: t.credential} : {}),
      }));

    const isLocalRelay =
      relayUrls?.some((u) => u.includes('127.0.0.1') || u.includes('localhost')) ?? false;

    const rtcIceServers = stunUrls
      ? stunUrls.map((urls) => ({urls}))
      : isLocalRelay && validTurns.length === 0
        ? []
        : DEFAULT_STUN_SERVERS.map((urls) => ({urls}));

    // Start encrypted Nostr relay fallback channel in parallel
    this.relayFallback = createRelayFallbackChannel({
      appId: APP_ID,
      roomCode: code,
      playerId: this.myPlayerId,
      relayUrls,
      onOpen: () => {
        if (this.relayErrorGraceTimer) {
          clearTimeout(this.relayErrorGraceTimer);
          this.relayErrorGraceTimer = null;
        }
        if (this.useRelayFallback && !this.isHost && !this.receivedLobbyOrState) {
          this.sendClientHelloViaRelay();
        }
      },
      onEnvelope: (env) => this.handleRelayEnvelope(env),
      onAllFailed: () => {
        if (!this.receivedLobbyOrState && Object.keys(this.room?.getPeers() ?? {}).length === 0) {
          useGameStore.getState().setMultiplayerStatus({
            connectionStatus: 'error',
            connectionError: mapRoomError('relay-failed', validTurns.length > 0),
          });
        }
      },
    });

    const room = joinRoom(
      {
        appId: APP_ID,
        identity: 'none',
        maxUsers: 4,
        ...(validTurns.length > 0 ? {turnConfig: validTurns} : {}),
        ...(rtcIceServers !== undefined ? {rtcConfig: {iceServers: rtcIceServers}} : {}),
        ...(relayUrls ? {relayConfig: {urls: relayUrls, warnOnRelayFailure: false}} : {}),
      },
      `schafkopf-${code}`,
    );
    this.room = room;

    const helloAction = room.makeAction<string>('sk-hello');
    const lobbyAction = room.makeAction<string>('sk-lobby');
    const stateAction = room.makeAction<string>('sk-state');
    const moveAction = room.makeAction<string>('sk-action');
    const errorAction = room.makeAction<string>('sk-error');
    const quickAction = room.makeAction<string>('sk-quick');

    this.sendHello = (data, opts) =>
      helloAction.send(JSON.stringify(data), opts);
    this.sendLobby = (data, opts) =>
      lobbyAction.send(JSON.stringify(data), opts);
    this.sendState = (data, opts) =>
      stateAction.send(JSON.stringify(data), opts);
    this.sendAction = (data, opts) =>
      moveAction.send(JSON.stringify(data), opts);
    this.sendError = (data, opts) =>
      errorAction.send(JSON.stringify(data), opts);
    this.sendQuickMsg = (data, opts) =>
      quickAction.send(JSON.stringify(data), opts);

    room.onError((err) => {
      if (err.code === 'peer-connect-failed' || err.code === 'handshake-failed') {
        this.activateRelayFallback();
        return;
      }
      if (err.code === 'relay-failed') {
        if (this.relayFallback?.hasOpenRelay()) return;
        if (this.relayErrorGraceTimer) clearTimeout(this.relayErrorGraceTimer);
        this.relayErrorGraceTimer = setTimeout(() => {
          this.relayErrorGraceTimer = null;
          if (!this.relayFallback?.hasOpenRelay() && !this.receivedLobbyOrState && !this.isHost) {
            useGameStore.getState().setMultiplayerStatus({
              connectionStatus: 'error',
              connectionError: mapRoomError('relay-failed', validTurns.length > 0),
            });
          }
        }, 1600);
        return;
      }
      useGameStore.getState().setMultiplayerStatus({
        connectionStatus: 'error',
        connectionError: mapRoomError(err.code, validTurns.length > 0),
      });
    });

    room.onPeerJoin(({peerId}) => {
      const count = Object.keys(room.getPeers()).length;
      useGameStore.getState().setMultiplayerStatus({
        peerCount: count,
        ...(this.useRelayFallback ? {} : {connectionTransport: 'p2p'}),
      });

      if (!this.isHost) {
        void this.sendHello?.(
          {
            msgId: createMsgId(),
            playerId: this.myPlayerId,
            name: this.clientName,
            role: 'client',
          },
          {target: peerId},
        );
      } else {
        void this.sendHello?.(
          {
            msgId: createMsgId(),
            playerId: this.myPlayerId,
            name: this.seats[0]?.name || 'Gastgeber',
            role: 'host',
          },
          {target: peerId},
        );
      }
    });

    room.onPeerLeave(({peerId}) => {
      const count = Object.keys(room.getPeers()).length;
      useGameStore.getState().setMultiplayerStatus({peerCount: count});

      if (this.isHost) {
        const seatEntry = Object.entries(this.peerIdBySeat).find(
          ([, pId]) => pId === peerId,
        );
        if (seatEntry) {
          const seatIdx = Number(seatEntry[0]) as SeatIndex;
          delete this.peerIdBySeat[seatIdx];
          if (
            this.seats[seatIdx] &&
            !this.seats[seatIdx].isBot &&
            !this.relayFallbackSeats.has(seatIdx)
          ) {
            this.seats[seatIdx] = {
              ...this.seats[seatIdx],
              connected: false,
            };
            this.broadcastLobby();
            this.syncAllStates();
            this.saveHostSnapshot();
            this.scheduleHostBotIfNeeded();
          }
        }
      }
    });

    helloAction.onMessage((raw, {peerId}) => {
      const payload = JSON.parse(raw) as HelloPayload;
      this.handleHelloMessage(payload, peerId);
    });

    lobbyAction.onMessage((raw) => {
      const payload = JSON.parse(raw) as LobbySyncPayload;
      this.handleLobbyMessage(payload, 'p2p');
    });

    stateAction.onMessage((raw) => {
      const payload = JSON.parse(raw) as PrivateStatePayload;
      this.handleStateMessage(payload, 'p2p');
    });

    moveAction.onMessage((raw, {peerId}) => {
      if (!this.isHost) return;
      const payload = JSON.parse(raw) as ActionPayload;
      if (!this.markMsgSeen(payload.msgId)) return;
      this.handleHostReceivedAction(payload, peerId);
    });

    errorAction.onMessage((raw) => {
      const payload = JSON.parse(raw) as ErrorPayload;
      this.handleErrorMessage(payload);
    });

    quickAction.onMessage((raw) => {
      const payload = JSON.parse(raw) as QuickMessagePayload;
      this.handleQuickMessage(payload);
    });

    // If client hasn't received LobbySync via WebRTC within 2.2s, proactively try encrypted relay
    if (!this.isHost) {
      this.fallbackHelloTimer = setTimeout(() => {
        this.fallbackHelloTimer = null;
        if (!this.receivedLobbyOrState && !this.isHost) {
          this.activateRelayFallback();
        }
      }, 2200);
      this.fallbackRetryTimer = setTimeout(() => {
        this.fallbackRetryTimer = null;
        if (!this.receivedLobbyOrState && !this.isHost) {
          this.sendClientHelloViaRelay();
        }
      }, 5000);
    }
  }

  private activateRelayFallback(): void {
    this.useRelayFallback = true;
    if (!this.isHost) {
      this.sendClientHelloViaRelay();
      if (this.receivedLobbyOrState) {
        useGameStore.getState().setMultiplayerStatus({
          connectionStatus: 'connected',
          connectionTransport: 'relay',
          connectionError: null,
        });
      }
    } else {
      useGameStore.getState().setMultiplayerStatus({
        connectionTransport: 'relay',
        connectionError: null,
      });
    }
  }

  private handleRelayEnvelope(env: RelayEnvelope): void {
    switch (env.kind) {
      case 'hello':
        this.handleHelloMessage(env.data as HelloPayload, null);
        break;
      case 'lobby':
        this.handleLobbyMessage(env.data as LobbySyncPayload, 'relay');
        break;
      case 'state':
        this.handleStateMessage(env.data as PrivateStatePayload, 'relay');
        break;
      case 'action':
        if (this.isHost) {
          const payload = env.data as ActionPayload;
          if (!this.markMsgSeen(payload.msgId)) return;
          this.handleHostReceivedAction(payload, null);
        }
        break;
      case 'error':
        this.handleErrorMessage(env.data as ErrorPayload);
        break;
      case 'quick':
        this.handleQuickMessage(env.data as QuickMessagePayload);
        break;
    }
  }

  private handleHelloMessage(payload: HelloPayload, peerId: string | null): void {
    if (!this.markMsgSeen(payload.msgId)) return;
    if (this.isHost) {
      this.handleHostReceivedHello(payload, peerId);
    } else if (payload.role === 'host') {
      this.hostPlayerId = payload.playerId;
    }
  }

  private handleLobbyMessage(payload: LobbySyncPayload, transport: 'p2p' | 'relay'): void {
    if (this.isHost) return;
    if (!this.markMsgSeen(payload.msgId)) return;

    this.receivedLobbyOrState = true;
    this.hostPlayerId = payload.hostPlayerId;
    this.lobbyPhase = payload.phase;
    this.seats = payload.seats;
    this.rules = payload.rules;
    this.tariff = payload.tariff;
    this.scores = payload.scores;
    this.roundHistory = payload.roundHistory;

    const mySeatMeta = payload.seats.find((s) => s.playerId === this.myPlayerId);
    useGameStore.getState().setMultiplayerStatus({
      connectionStatus: 'connected',
      connectionTransport: this.useRelayFallback ? 'relay' : transport,
      connectionError: null,
      seats: payload.seats,
      roomCode: payload.roomCode,
      isHost: false,
    });
    if (mySeatMeta && payload.phase === 'waiting') {
      useGameStore.setState({
        mySeat: mySeatMeta.seat,
        rules: payload.rules,
        tariff: payload.tariff,
        scores: payload.scores,
        roundHistory: payload.roundHistory,
      });
    }
  }

  private handleStateMessage(payload: PrivateStatePayload, transport: 'p2p' | 'relay'): void {
    if (this.isHost) return;
    if (!this.markMsgSeen(payload.msgId)) return;

    this.receivedLobbyOrState = true;
    this.lobbyPhase = 'playing';
    useGameStore.getState().setMultiplayerStatus({
      connectionStatus: 'connected',
      connectionTransport: this.useRelayFallback ? 'relay' : transport,
      connectionError: null,
    });
    useGameStore.getState().applyMultiplayerView({
      view: payload.view,
      seats: payload.seats,
      scores: payload.scores,
      roundHistory: payload.roundHistory,
      isHost: false,
      roomCode: payload.roomCode,
      displayedTrick: payload.displayedTrick ?? null,
      redealBanner: payload.redealBanner ?? null,
    });
  }

  private handleErrorMessage(payload: ErrorPayload): void {
    if (!this.markMsgSeen(payload.msgId)) return;
    useGameStore.getState().setMultiplayerStatus({
      connectionStatus: 'error',
      connectionError: payload.message,
    });
  }

  private handleQuickMessage(payload: QuickMessagePayload): void {
    if (!this.markMsgSeen(payload.msgId)) return;
    useGameStore.getState().showQuickBubble(payload.seat, payload.text);
  }

  private sendErrorToClient(
    message: string,
    peerId: string | null,
    targetPlayerId?: string,
  ): void {
    const payload: ErrorPayload = {msgId: createMsgId(), message};
    if (peerId && this.sendError) {
      void this.sendError(payload, {target: peerId});
    } else if (targetPlayerId && this.relayFallback) {
      void this.relayFallback.send({
        id: payload.msgId!,
        from: this.myPlayerId,
        to: targetPlayerId,
        kind: 'error',
        data: payload,
      });
    }
  }

  private handleHostReceivedHello(payload: HelloPayload, peerId: string | null): void {
    if (payload.role === 'host') return;

    // Never allow a client hello to overwrite Seat 0 (the Host)
    if (payload.playerId === this.hostPlayerId) {
      this.sendErrorToClient(
        'Doppelte Spieler-ID erkannt. Bitte öffne den Tisch in einem eigenen Tab oder Browserfenster.',
        peerId,
        payload.playerId,
      );
      return;
    }

    // 1. Check if playerId already owns a non-host seat (reconnect!)
    const existing = this.seats.find(
      (s) => s.seat > 0 && s.playerId === payload.playerId,
    );
    if (existing) {
      this.seats[existing.seat] = {
        ...existing,
        name: payload.name.trim() || existing.name,
        connected: true,
        isBot: false,
      };
      if (peerId) {
        this.peerIdBySeat[existing.seat] = peerId;
        this.relayFallbackSeats.delete(existing.seat);
      } else {
        this.relayFallbackSeats.add(existing.seat);
        this.useRelayFallback = true;
      }
      this.broadcastLobby(peerId ? undefined : payload.playerId);
      if (this.lobbyPhase === 'playing' && this.gameState) {
        this.syncAllStates();
      }
      this.saveHostSnapshot();
      return;
    }

    // 2. Assign first open bot slot if still waiting in lobby
    if (this.lobbyPhase === 'waiting') {
      const openBot = this.seats.find((s) => s.seat > 0 && s.isBot);
      if (openBot) {
        this.seats[openBot.seat] = {
          seat: openBot.seat,
          name: payload.name.trim() || `Spieler ${openBot.seat + 1}`,
          isBot: false,
          difficulty: openBot.difficulty,
          playerId: payload.playerId,
          connected: true,
        };
        if (peerId) {
          this.peerIdBySeat[openBot.seat] = peerId;
          this.relayFallbackSeats.delete(openBot.seat);
        } else {
          this.relayFallbackSeats.add(openBot.seat);
          this.useRelayFallback = true;
        }
        this.broadcastLobby(peerId ? undefined : payload.playerId);
        this.saveHostSnapshot();
        return;
      }
    }

    // 3. Room full
    this.sendErrorToClient(
      'Dieser Spieltisch ist bereits voll besetzt.',
      peerId,
      payload.playerId,
    );
  }

  public startGame(): void {
    if (!this.isHost || !this.rules || !this.tariff) return;
    this.lobbyPhase = 'playing';
    this.scores = [0, 0, 0, 0];
    this.roundHistory = [];
    this.displayedTrick = null;
    this.redealBanner = null;
    this.gameState = createRoundState({
      roundNumber: 1,
      dealer: 0,
      rules: this.rules,
      tariff: this.tariff,
    });
    this.broadcastLobby();
    this.syncAllStates();
    this.saveHostSnapshot();
    this.scheduleHostBotIfNeeded();
  }

  public startNextRound(): void {
    if (!this.isHost || !this.gameState || !this.rules || !this.tariff) return;
    this.clearTimers();
    this.displayedTrick = null;
    this.redealBanner = null;
    const nextRoundNum = this.gameState.roundNumber + 1;
    const nextDealer = nextSeat(this.gameState.dealer);
    this.gameState = createRoundState({
      roundNumber: nextRoundNum,
      dealer: nextDealer,
      rules: this.rules,
      tariff: this.tariff,
    });
    this.syncAllStates();
    this.saveHostSnapshot();
    this.scheduleHostBotIfNeeded();
  }

  private handleHostLocalAction(action: GameAction): void {
    if (!this.isHost || !this.gameState) return;
    if (action.seat !== 0) return;
    this.processAuthoritativeAction(action);
  }

  private handleHostReceivedAction(payload: ActionPayload, peerId: string | null): void {
    if (!this.isHost || !this.gameState) return;
    const seatMeta = this.seats.find((s) => s.playerId === payload.playerId);
    if (!seatMeta || seatMeta.seat !== payload.action.seat) {
      this.sendErrorToClient(
        'Ungültige Spielerzuordnung für diesen Zug.',
        peerId,
        payload.playerId,
      );
      return;
    }
    this.processAuthoritativeAction(payload.action);
  }

  private processAuthoritativeAction(action: GameAction): void {
    if (!this.gameState || this.trickPauseTimer) return;
    try {
      const prev = this.gameState;
      const next = applyAction(prev, action);
      this.gameState = next;

      const trickJustCompleted =
        next.completedTricks.length > prev.completedTricks.length;

      if (trickJustCompleted) {
        const lastTrick = next.completedTricks[next.completedTricks.length - 1];
        // Show completed 4-card trick pause on Host & all Clients in sync
        this.displayedTrick = lastTrick;
        this.syncAllStates();
        this.saveHostSnapshot();

        this.trickPauseTimer = setTimeout(() => {
          this.trickPauseTimer = null;
          this.displayedTrick = null;
          if (!this.gameState) return;
          if (this.gameState.phase === 'finished' && this.gameState.result) {
            this.recordRoundResult(this.gameState.result, this.gameState.roundNumber);
          }
          this.syncAllStates();
          this.saveHostSnapshot();
          this.scheduleHostBotIfNeeded();
        }, 950);
        return;
      }

      if (next.phase === 'finished') {
        if (needsRedeal(next)) {
          this.redealBanner = 'Alle weiter – Karten werden neu gegeben…';
          this.syncAllStates();
          this.redealTimer = setTimeout(() => {
            this.redealTimer = null;
            this.redealBanner = null;
            if (!this.gameState || !this.rules || !this.tariff) return;
            this.gameState = createRoundState({
              roundNumber: this.gameState.roundNumber,
              dealer: nextSeat(this.gameState.dealer),
              rules: this.rules,
              tariff: this.tariff,
            });
            this.syncAllStates();
            this.saveHostSnapshot();
            this.scheduleHostBotIfNeeded();
          }, 1200);
          return;
        }

        if (next.result) {
          this.recordRoundResult(next.result, next.roundNumber);
        }
      }

      this.syncAllStates();
      this.saveHostSnapshot();
      this.scheduleHostBotIfNeeded();
    } catch (err) {
      console.warn('Ungültiger Zug abgewiesen:', err);
    }
  }

  private recordRoundResult(result: RoundResult, roundNumber: number): void {
    this.scores = [
      this.scores[0] + result.pointDeltas[0],
      this.scores[1] + result.pointDeltas[1],
      this.scores[2] + result.pointDeltas[2],
      this.scores[3] + result.pointDeltas[3],
    ];
    let winnerLabel = '';
    if (result.contract.type === 'ramsch') {
      winnerLabel =
        result.durchmarschSeat !== null
          ? `${this.seats[result.durchmarschSeat]?.name ?? ''} (Durchmarsch)`
          : `Verlierer: ${this.seats[result.declarerSeat ?? 0]?.name ?? ''}`;
    } else if (result.declarerWon) {
      const d = this.seats[result.declarerSeat ?? 0]?.name ?? '';
      const p =
        result.partnerSeat !== null
          ? ` & ${this.seats[result.partnerSeat]?.name ?? ''}`
          : '';
      winnerLabel = `${d}${p}`;
    } else {
      winnerLabel = 'Nichtspieler';
    }
    const item: RoundHistoryItem = {
      roundNumber,
      contractLabel: formatContractName(result.contract),
      winnerLabel,
      declarerPoints: result.declarerPoints,
      pointDeltas: result.pointDeltas,
      summaryText: result.summaryText,
    };
    this.roundHistory = [item, ...this.roundHistory];
  }

  private scheduleHostBotIfNeeded(): void {
    if (this.botTimer) {
      clearTimeout(this.botTimer);
      this.botTimer = null;
    }
    if (!this.isHost || !this.gameState || this.trickPauseTimer) return;
    if (this.gameState.phase === 'finished') return;

    const turnSeat = this.gameState.currentTurn;
    const seatMeta = this.seats[turnSeat];
    if (!seatMeta) return;

    const isBotControlled = seatMeta.isBot || !seatMeta.connected;
    if (!isBotControlled) return;

    const delay = seatMeta.isBot ? 520 : 1600;
    this.botTimer = setTimeout(() => {
      this.botTimer = null;
      if (!this.isHost || !this.gameState || this.trickPauseTimer) return;
      const gs = this.gameState;
      if (gs.phase === 'finished' || gs.currentTurn !== turnSeat) return;

      const currentMeta = this.seats[turnSeat];
      if (!currentMeta || (!currentMeta.isBot && currentMeta.connected)) return;

      const view = toPlayerView(gs, turnSeat);
      const diff = currentMeta.difficulty;
      let action: GameAction;

      if (gs.phase === 'knocking') {
        action = {type: 'KNOCK', seat: turnSeat, knock: chooseBotKnock(view, diff)};
      } else if (gs.phase === 'bidding') {
        action = {type: 'BID', seat: turnSeat, bid: chooseBotBid(view, diff)};
      } else if (gs.phase === 'kontra') {
        if (view.canKontra) {
          action = {type: 'KONTRA', seat: turnSeat, call: chooseBotKontra(view, diff)};
        } else {
          action = {type: 'RE', seat: turnSeat, call: chooseBotRe(view, diff)};
        }
      } else {
        const card = chooseBotCard(view, diff);
        action = {type: 'PLAY_CARD', seat: turnSeat, cardId: card.id};
      }

      this.processAuthoritativeAction(action);
    }, delay);
  }

  private broadcastLobby(targetRelayPlayerId?: string): void {
    if (!this.isHost || !this.rules || !this.tariff) return;
    const msgId = createMsgId();
    const payload: LobbySyncPayload = {
      msgId,
      roomCode: this.roomCode,
      hostPlayerId: this.hostPlayerId,
      phase: this.lobbyPhase,
      seats: this.seats,
      rules: this.rules,
      tariff: this.tariff,
      scores: this.scores,
      roundHistory: this.roundHistory,
    };
    useGameStore.getState().setMultiplayerStatus({
      seats: [...this.seats],
      ...(this.relayFallbackSeats.size > 0 ? {connectionTransport: 'relay'} : {}),
    });

    if (this.room && Object.keys(this.room.getPeers()).length > 0) {
      void this.sendLobby?.(payload);
    }

    if (targetRelayPlayerId || this.relayFallbackSeats.size > 0) {
      void this.relayFallback?.send({
        id: msgId,
        from: this.myPlayerId,
        to: targetRelayPlayerId ?? '*',
        kind: 'lobby',
        data: payload,
      });
    }
  }

  private sendStateToSeat(seat: SeatIndex): void {
    if (!this.isHost || !this.gameState) return;
    const view = toPlayerView(this.gameState, seat);

    if (seat === 0) {
      useGameStore.getState().applyMultiplayerView({
        view,
        seats: [...this.seats],
        scores: this.scores,
        roundHistory: this.roundHistory,
        isHost: true,
        roomCode: this.roomCode,
        displayedTrick: this.displayedTrick,
        redealBanner: this.redealBanner,
      });
      return;
    }

    const seatMeta = this.seats[seat];
    if (!seatMeta || seatMeta.isBot || !seatMeta.connected) return;

    const msgId = createMsgId();
    const payload: PrivateStatePayload = {
      msgId,
      roomCode: this.roomCode,
      view,
      seats: this.seats,
      scores: this.scores,
      roundHistory: this.roundHistory,
      displayedTrick: this.displayedTrick,
      redealBanner: this.redealBanner,
    };

    const peerId = this.peerIdBySeat[seat];
    const peerOpen = Boolean(peerId && this.room?.getPeers()[peerId]);

    if (peerOpen && peerId && !this.relayFallbackSeats.has(seat)) {
      void this.sendState?.(payload, {target: peerId});
    } else {
      void this.relayFallback?.send({
        id: msgId,
        from: this.myPlayerId,
        to: seatMeta.playerId,
        kind: 'state',
        data: payload,
      });
    }
  }

  private syncAllStates(): void {
    for (const s of [0, 1, 2, 3] as SeatIndex[]) {
      this.sendStateToSeat(s);
    }
  }

  public broadcastQuickMessage(seat: SeatIndex, text: string): void {
    const msgId = createMsgId();
    const payload: QuickMessagePayload = {msgId, seat, text};
    useGameStore.getState().showQuickBubble(seat, text);

    if (this.room && Object.keys(this.room.getPeers()).length > 0) {
      void this.sendQuickMsg?.(payload);
    }
    if (this.useRelayFallback || this.relayFallbackSeats.size > 0) {
      void this.relayFallback?.send({
        id: msgId,
        from: this.myPlayerId,
        to: '*',
        kind: 'quick',
        data: payload,
      });
    }
  }

  private saveHostSnapshot(): void {
    if (!this.isHost || !this.rules || !this.tariff || typeof window === 'undefined') return;
    try {
      const snapshot: HostSavedSnapshot = {
        roomCode: this.roomCode,
        hostPlayerId: this.hostPlayerId,
        phase: this.lobbyPhase,
        seats: this.seats,
        rules: this.rules,
        tariff: this.tariff,
        scores: this.scores,
        roundHistory: this.roundHistory,
        gameState: this.gameState,
        updatedAt: Date.now(),
      };
      window.localStorage.setItem(
        `${HOST_STORAGE_PREFIX}${this.roomCode}`,
        JSON.stringify(snapshot),
      );
    } catch {
      // ignore storage errors
    }
  }

  private loadHostSnapshot(roomCode: string, playerId: string): HostSavedSnapshot | null {
    if (typeof window === 'undefined') return null;
    try {
      const raw = window.localStorage.getItem(`${HOST_STORAGE_PREFIX}${roomCode}`);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as HostSavedSnapshot;
      if (parsed.hostPlayerId !== playerId) return null;
      return parsed;
    } catch {
      return null;
    }
  }

  private clearTimers(): void {
    if (this.botTimer) {
      clearTimeout(this.botTimer);
      this.botTimer = null;
    }
    if (this.redealTimer) {
      clearTimeout(this.redealTimer);
      this.redealTimer = null;
    }
    if (this.trickPauseTimer) {
      clearTimeout(this.trickPauseTimer);
      this.trickPauseTimer = null;
    }
    if (this.fallbackHelloTimer) {
      clearTimeout(this.fallbackHelloTimer);
      this.fallbackHelloTimer = null;
    }
    if (this.fallbackRetryTimer) {
      clearTimeout(this.fallbackRetryTimer);
      this.fallbackRetryTimer = null;
    }
    if (this.relayErrorGraceTimer) {
      clearTimeout(this.relayErrorGraceTimer);
      this.relayErrorGraceTimer = null;
    }
  }

  public leave(): void {
    this.clearTimers();
    if (this.room) {
      void this.room.leave();
      this.room = null;
    }
    if (this.relayFallback) {
      this.relayFallback.close();
      this.relayFallback = null;
    }
    this.peerIdBySeat = {};
    this.relayFallbackSeats.clear();
    this.useRelayFallback = false;
    this.receivedLobbyOrState = false;
    this.seenMsgIds.clear();
    this.displayedTrick = null;
    this.redealBanner = null;
    this.sendHello = null;
    this.sendLobby = null;
    this.sendState = null;
    this.sendAction = null;
    this.sendError = null;
    this.sendQuickMsg = null;
  }
}

export const p2pRoom = new P2PRoomController();

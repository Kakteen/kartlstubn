import React, {useEffect, useState} from 'react';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Copy,
  Play,
  QrCode,
  RefreshCw,
  Server,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  buildInviteUrl,
  getSavedHostRoomCode,
  normalizeRoomCode,
  p2pRoom,
} from '../../net/p2pRoom.ts';
import {TurnServerEntry, useGameStore} from '../../store/useGameStore.ts';

interface MultiplayerLobbyProps {
  initialRoomCode?: string | null;
  onBack: () => void;
}

export const MultiplayerLobby: React.FC<MultiplayerLobbyProps> = ({
  initialRoomCode,
  onBack,
}) => {
  const {
    playerId,
    playerName,
    difficulty,
    rules,
    tariff,
    turnServers,
    seats,
    roomCode,
    isHost,
    connectionStatus,
    connectionTransport,
    connectionError,
    peerCount,
    setPlayerName,
    setTurnServers,
  } = useGameStore();

  const [joinInput, setJoinInput] = useState(
    initialRoomCode ? normalizeRoomCode(initialRoomCode) : '',
  );
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [showTurnConfig, setShowTurnConfig] = useState(false);
  const [turnUrlInput, setTurnUrlInput] = useState(turnServers[0]?.urls ?? '');
  const [turnUserInput, setTurnUserInput] = useState(turnServers[0]?.username ?? '');
  const [turnPassInput, setTurnPassInput] = useState(turnServers[0]?.credential ?? '');

  const savedHostCode = getSavedHostRoomCode(playerId);

  // Sync QR code when in an active room
  useEffect(() => {
    if (!roomCode) {
      setQrDataUrl(null);
      return;
    }
    const url = buildInviteUrl(roomCode);
    void QRCode.toDataURL(url, {
      width: 180,
      margin: 1,
      color: {dark: '#0f172a', light: '#fcf9f2'},
    })
      .then((dataUrl) => setQrDataUrl(dataUrl))
      .catch(() => setQrDataUrl(null));
  }, [roomCode]);

  // If opened directly via #room=CODE and not yet in a room, prefill joinInput
  useEffect(() => {
    if (initialRoomCode) {
      setJoinInput(normalizeRoomCode(initialRoomCode));
    }
  }, [initialRoomCode]);

  const handleCreateRoom = (resumeCode?: string) => {
    const code = p2pRoom.createHostRoom({
      roomCode: resumeCode,
      playerId,
      playerName,
      difficulty,
      rules,
      tariff,
      turnServers,
      resumeIfSaved: Boolean(resumeCode),
    });
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', `#room=${code}`);
    }
  };

  const handleJoinRoom = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = normalizeRoomCode(joinInput);
    if (cleaned.length !== 5) return;
    p2pRoom.joinClientRoom({
      roomCode: cleaned,
      playerId,
      playerName,
      turnServers,
    });
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', `#room=${cleaned}`);
    }
  };

  const handleCopyLink = async () => {
    if (!roomCode) return;
    const url = buildInviteUrl(roomCode);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleSaveTurn = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = turnUrlInput.trim();
    if (!trimmed) {
      setTurnServers([]);
    } else {
      const entry: TurnServerEntry = {
        urls: trimmed,
        ...(turnUserInput.trim() ? {username: turnUserInput.trim()} : {}),
        ...(turnPassInput.trim() ? {credential: turnPassInput.trim()} : {}),
      };
      setTurnServers([entry]);
    }
    setShowTurnConfig(false);
  };

  const handleLeaveLobby = () => {
    p2pRoom.leave();
    useGameStore.getState().setMultiplayerStatus({
      connectionStatus: 'idle',
      connectionTransport: null,
      connectionError: null,
      roomCode: null,
      isHost: false,
      peerCount: 0,
    });
    if (typeof window !== 'undefined' && window.location.hash.includes('room=')) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    onBack();
  };

  return (
    <div className="min-h-dvh wirtshaus-felt flex flex-col text-stone-100">
      <header className="pt-safe px-4 sm:px-8 h-16 flex items-center justify-between gap-4 border-b border-white/10 bg-black/25 backdrop-blur-md">
        <button
          type="button"
          onClick={handleLeaveLobby}
          className="flex items-center gap-2 min-h-[44px] px-3 rounded-xl text-sm font-medium text-stone-200 hover:bg-white/10 transition-colors whitespace-nowrap"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Zurück</span>
        </button>

        <span className="font-display text-lg font-bold text-amber-200 whitespace-nowrap">
          Mehrspieler-Stube
        </span>

        <button
          type="button"
          onClick={() => setShowTurnConfig((v) => !v)}
          className="flex items-center gap-1.5 min-h-[44px] px-3 rounded-xl text-xs font-medium text-stone-300 hover:bg-white/10 whitespace-nowrap"
        >
          <Server className="w-4 h-4" />
          <span className="hidden sm:inline">TURN-Server</span>
        </button>
      </header>

      <main className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-8 py-6 sm:py-10 space-y-6">
        {connectionError && (
          <div
            role="alert"
            className="p-4 rounded-xl bg-rose-950/80 border border-rose-400/40 flex items-start gap-3 text-sm text-rose-100"
          >
            <AlertTriangle className="w-5 h-5 text-rose-300 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-semibold">Verbindungsproblem</p>
              <p className="text-xs text-rose-200">{connectionError}</p>
            </div>
          </div>
        )}

        {/* TURN Configuration Drawer */}
        {showTurnConfig && (
          <form
            onSubmit={handleSaveTurn}
            className="oak-panel rounded-2xl p-5 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-white">
                TURN-Server konfigurieren (optional für strenge Firewalls)
              </h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="space-y-1">
                <span className="text-xs text-stone-300">TURN-URL</span>
                <input
                  type="text"
                  value={turnUrlInput}
                  onChange={(e) => setTurnUrlInput(e.target.value)}
                  placeholder="turn:relay.example.com:3478"
                  className="w-full min-h-[42px] px-3 rounded-xl bg-black/35 border border-white/15 text-sm text-white"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs text-stone-300">Benutzername</span>
                <input
                  type="text"
                  value={turnUserInput}
                  onChange={(e) => setTurnUserInput(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-black/35 border border-white/15 text-sm text-white"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs text-stone-300">Passwort / Credential</span>
                <input
                  type="password"
                  value={turnPassInput}
                  onChange={(e) => setTurnPassInput(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-black/35 border border-white/15 text-sm text-white"
                />
              </label>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowTurnConfig(false)}
                className="px-4 py-2 min-h-[40px] rounded-xl bg-white/10 text-xs font-medium text-stone-200"
              >
                Abbrechen
              </button>
              <button
                type="submit"
                className="px-4 py-2 min-h-[40px] rounded-xl bg-amber-600 text-xs font-semibold text-white"
              >
                Speichern
              </button>
            </div>
          </form>
        )}

        {!roomCode ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Create Lobby */}
            <section className="oak-panel rounded-2xl p-6 space-y-5 shadow-xl">
              <div className="space-y-1">
                <h1 className="font-display text-xl font-bold text-white">
                  Neuen Tisch eröffnen
                </h1>
                <p className="text-xs sm:text-sm text-stone-300">
                  Du bist Spielleiter (Host), teilst den 5-stelligen Code und freie Plätze übernehmen Bots.
                </p>
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-stone-300">Dein Name</span>
                <input
                  type="text"
                  maxLength={18}
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-black/35 border border-white/15 text-sm text-white"
                />
              </label>

              <button
                type="button"
                onClick={() => handleCreateRoom()}
                className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-amber-600 hover:bg-amber-500 text-sm font-semibold text-white flex items-center justify-center gap-2 shadow-lg transition-colors"
              >
                <Users className="w-4 h-4" />
                <span>Tisch erstellen</span>
              </button>

              {savedHostCode && (
                <button
                  type="button"
                  onClick={() => handleCreateRoom(savedHostCode)}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-emerald-800/70 hover:bg-emerald-700 border border-emerald-400/25 text-xs font-semibold text-emerald-100 flex items-center justify-center gap-2"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>Laufende Runde fortsetzen ({savedHostCode})</span>
                </button>
              )}
            </section>

            {/* Join Lobby */}
            <form
              onSubmit={handleJoinRoom}
              className="oak-panel rounded-2xl p-6 space-y-5 shadow-xl"
            >
              <div className="space-y-1">
                <h2 className="font-display text-xl font-bold text-white">
                  Tisch beitreten
                </h2>
                <p className="text-xs sm:text-sm text-stone-300">
                  Gib den 5-stelligen Raumcode ein oder öffne den Einladungslink.
                </p>
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-stone-300">Dein Name</span>
                <input
                  type="text"
                  maxLength={18}
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-black/35 border border-white/15 text-sm text-white"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-stone-300">5-stelliger Raumcode oder Einladungslink</span>
                <input
                  type="text"
                  value={joinInput}
                  onChange={(e) => setJoinInput(normalizeRoomCode(e.target.value))}
                  placeholder="z. B. K7M4P"
                  className="w-full min-h-[48px] px-3.5 rounded-xl bg-black/35 border border-white/15 text-lg font-mono-num tracking-[0.25em] uppercase text-center text-amber-200 placeholder:text-stone-500 placeholder:tracking-normal"
                />
              </label>

              <button
                type="submit"
                disabled={joinInput.length !== 5}
                className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-emerald-700 hover:bg-emerald-600 disabled:opacity-45 text-sm font-semibold text-white flex items-center justify-center gap-2 transition-colors"
              >
                <UserPlus className="w-4 h-4" />
                <span>Raum beitreten</span>
              </button>
            </form>
          </div>
        ) : (
          /* Active Room Waiting Lobby */
          <div className="oak-panel rounded-2xl p-5 sm:p-7 space-y-6 shadow-2xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-5">
              <div className="space-y-1">
                <div className="text-xs text-stone-400">
                  {isHost
                    ? `Du leitest diesen Tisch · ${peerCount} Direkt-P2P${connectionTransport === 'relay' ? ' · Relay aktiv' : ''}`
                    : connectionStatus === 'connecting'
                      ? `Verbinde mit Spieltisch ${roomCode}…`
                      : connectionStatus === 'error'
                        ? 'Verbindung unterbrochen'
                        : `Verbunden mit Spieltisch · ${connectionTransport === 'relay' ? 'Verschlüsseltes Relay' : 'Direkt P2P'}`}
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono-num text-3xl font-bold tracking-[0.2em] text-amber-300">
                    {roomCode}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopyLink()}
                    className="min-h-[40px] px-3 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white flex items-center gap-1.5 whitespace-nowrap"
                  >
                    {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                    <span>{copied ? 'Link kopiert' : 'Einladungslink'}</span>
                  </button>
                </div>
              </div>

              {qrDataUrl && (
                <div className="flex items-center gap-3 bg-[#FCF9F2] p-2 rounded-xl self-start sm:self-auto">
                  <img
                    src={qrDataUrl}
                    alt={`QR-Code für Raum ${roomCode}`}
                    className="w-20 h-20 rounded"
                  />
                  <div className="pr-2 text-stone-800 text-xs max-w-[110px]">
                    <QrCode className="w-4 h-4 mb-1 text-amber-700" />
                    Mit Handy scannen zum Mitspielen
                  </div>
                </div>
              )}
            </div>

            {/* 4 Seats (shown only once Host or LobbySync confirmed real table state) */}
            {isHost || connectionStatus === 'connected' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {seats.map((seat) => (
                  <div
                    key={seat.seat}
                    className="flex items-center justify-between px-4 py-3 rounded-xl bg-black/30 border border-white/10"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white truncate">
                        Platz {seat.seat + 1}: {seat.name}
                      </div>
                      <div className="text-xs text-stone-400">
                        {seat.isBot
                          ? 'Bot-Platzhalter'
                          : seat.connected
                            ? seat.seat === 0
                              ? 'Gastgeber · Bereit'
                              : 'Mensch · Verbunden'
                            : 'Verbindung unterbrochen'}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="px-4 py-5 rounded-xl bg-black/30 border border-white/10 text-sm text-stone-200">
                {connectionStatus === 'error'
                  ? 'Raum konnte nicht geladen werden. Bitte prüfe den Raumcode oder tritt erneut bei.'
                  : `Suche Gastgeber für Raum ${roomCode}…`}
              </div>
            )}

            {/* Start / Waiting Footer */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
              {connectionStatus === 'error' ? (
                <button
                  type="button"
                  onClick={handleLeaveLobby}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-sm font-semibold text-white"
                >
                  Zurück zur Raumauswahl
                </button>
              ) : connectionStatus === 'connecting' ? (
                <p className="text-sm text-amber-200">
                  Verbindung wird aufgebaut (bei Firewall-Blockade automatischer Wechsel auf verschlüsseltes Relay)…
                </p>
              ) : isHost ? (
                <>
                  <p className="text-xs text-stone-300">
                    Freie Plätze werden beim Start automatisch von Bots besetzt.
                  </p>
                  <button
                    type="button"
                    onClick={() => p2pRoom.startGame()}
                    className="w-full sm:w-auto min-h-[48px] px-6 py-3 rounded-xl bg-amber-600 hover:bg-amber-500 text-sm font-semibold text-white flex items-center justify-center gap-2 shadow-lg whitespace-nowrap"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>Spiel jetzt starten</span>
                  </button>
                </>
              ) : (
                <p className="text-sm text-stone-200">
                  Warte darauf, dass der Gastgeber die erste Runde startet…
                </p>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

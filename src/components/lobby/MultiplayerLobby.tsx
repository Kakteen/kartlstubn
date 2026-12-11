import React, {useEffect, useState} from 'react';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  ArrowLeft,
  Bot,
  Check,
  Copy,
  Loader2,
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

const SEAT_AVATAR_CLASSES = [
  'bg-brass-600/25 text-brass-200 border-brass-400/40',
  'bg-emerald-500/20 text-emerald-200 border-emerald-400/30',
  'bg-sky-500/20 text-sky-200 border-sky-400/30',
  'bg-rose-500/20 text-rose-200 border-rose-400/30',
];

export const MultiplayerLobby: React.FC<MultiplayerLobbyProps> = ({initialRoomCode, onBack}) => {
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

  const [joinInput, setJoinInput] = useState(initialRoomCode ? normalizeRoomCode(initialRoomCode) : '');
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [showTurnConfig, setShowTurnConfig] = useState(false);
  const [turnUrlInput, setTurnUrlInput] = useState(turnServers[0]?.urls ?? '');
  const [turnUserInput, setTurnUserInput] = useState(turnServers[0]?.username ?? '');
  const [turnPassInput, setTurnPassInput] = useState(turnServers[0]?.credential ?? '');

  const savedHostCode = getSavedHostRoomCode(playerId);
  const turnConfigured = turnServers.some((t) => t.urls.trim().length > 0);

  useEffect(() => {
    if (!roomCode) {
      setQrDataUrl(null);
      return;
    }
    const url = buildInviteUrl(roomCode);
    let cancelled = false;
    void QRCode.toDataURL(url, {
      width: 180,
      margin: 1,
      color: {dark: '#0f172a', light: '#fcf9f2'},
    })
      .then((dataUrl) => {
        if (!cancelled) setQrDataUrl(dataUrl);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [roomCode]);

  useEffect(() => {
    if (initialRoomCode) setJoinInput(normalizeRoomCode(initialRoomCode));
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
    if (typeof window !== 'undefined') window.history.replaceState(null, '', `#room=${code}`);
  };

  const handleJoinRoom = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = normalizeRoomCode(joinInput);
    if (cleaned.length !== 5) return;
    p2pRoom.joinClientRoom({roomCode: cleaned, playerId, playerName, turnServers});
    if (typeof window !== 'undefined') window.history.replaceState(null, '', `#room=${cleaned}`);
  };

  const handleCopyLink = async () => {
    if (!roomCode) return;
    const url = buildInviteUrl(roomCode);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
      return;
    } catch {
      // Fallback for browsers without async clipboard permission.
    }
    try {
      const ta = document.createElement('textarea');
      ta.value = url;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      if (ok) {
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      }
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

  const statusLabel = connectionError
    ? 'Verbindung gestört'
    : connectionStatus === 'connecting'
      ? 'Verbinde…'
      : connectionTransport === 'relay'
        ? 'Verschlüsseltes Relay'
        : isHost
          ? `${peerCount} Direkt-P2P`
          : 'Direkt P2P';

  return (
    <div className="min-h-dvh wirtshaus-felt flex flex-col text-stone-100">
      <header className="pt-safe px-3 sm:px-6 min-h-14 py-2 flex items-center justify-between gap-2 sm:gap-4 border-b border-white/10 bg-black/30 backdrop-blur-md">
        <button
          type="button"
          onClick={handleLeaveLobby}
          aria-label="Zurück"
          className="icon-btn !px-2.5 text-sm font-medium whitespace-nowrap"
        >
          <ArrowLeft className="w-4 h-4 sm:mr-1.5" />
          <span className="hidden sm:inline" aria-hidden="true">Zurück</span>
        </button>

        <span className="font-display text-base sm:text-lg font-bold text-brass-200 whitespace-nowrap truncate">
          Mehrspieler-Stube
        </span>

        <button
          type="button"
          onClick={() => setShowTurnConfig((v) => !v)}
          aria-expanded={showTurnConfig}
          className={`icon-btn !px-2.5 text-xs font-medium whitespace-nowrap ${turnConfigured ? '!text-brass-300' : ''}`}
        >
          <Server className="w-4 h-4 sm:mr-1.5" />
          <span className="hidden sm:inline">TURN-Server</span>
          {turnConfigured && <span className="ml-1.5 w-1.5 h-1.5 rounded-full bg-brass-400" aria-label="konfiguriert" />}
        </button>
      </header>

      <main className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-8 py-6 sm:py-10 space-y-6 pb-safe">
        {connectionError && (
          <div
            role="alert"
            className="p-4 rounded-2xl bg-rose-950/80 border border-rose-400/40 flex items-start gap-3 text-sm text-rose-100"
          >
            <AlertTriangle className="w-5 h-5 text-rose-300 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-semibold">Verbindungsproblem</p>
              <p className="text-xs text-rose-200">{connectionError}</p>
            </div>
          </div>
        )}

        {showTurnConfig && (
          <form onSubmit={handleSaveTurn} className="oak-panel rounded-3xl p-5 space-y-4">
            <h2 className="font-display text-base font-bold text-white">
              TURN-Server konfigurieren (optional für strenge Firewalls)
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="space-y-1">
                <span className="text-xs text-stone-300">TURN-URL</span>
                <input
                  type="text"
                  value={turnUrlInput}
                  onChange={(e) => setTurnUrlInput(e.target.value)}
                  placeholder="turn:relay.example.com:3478"
                  className="field-input"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs text-stone-300">Benutzername</span>
                <input
                  type="text"
                  value={turnUserInput}
                  onChange={(e) => setTurnUserInput(e.target.value)}
                  className="field-input"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs text-stone-300">Passwort / Credential</span>
                <input
                  type="password"
                  value={turnPassInput}
                  onChange={(e) => setTurnPassInput(e.target.value)}
                  className="field-input"
                />
              </label>
            </div>
            <p className="text-[11px] text-stone-400">
              Leer lassen für die eingebauten STUN-Server. Der TURN-Server wird lokal in diesem Browser
              gespeichert und nur für die WebRTC-Verbindung genutzt.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowTurnConfig(false)}
                className="btn-ghost !min-h-[40px] text-xs"
              >
                Abbrechen
              </button>
              <button type="submit" className="btn-primary !min-h-[40px] text-xs">
                Speichern
              </button>
            </div>
          </form>
        )}

        {!roomCode ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
            <section className="oak-panel rounded-3xl p-6 space-y-5">
              <div className="space-y-1.5">
                <span className="chip !text-brass-200 !border-brass-400/30">Gastgeber</span>
                <h1 className="font-display text-xl font-bold text-white">Neuen Tisch eröffnen</h1>
                <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
                  Du bist Spielleiter (Host), teilst den 5-stelligen Code und freie Plätze übernehmen
                  Bots. Regeln &amp; Tarif kommen aus deinen Tisch-Einstellungen auf der Startseite.
                </p>
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-stone-300">Dein Name</span>
                <input
                  type="text"
                  maxLength={18}
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  className="field-input"
                />
              </label>

              <button type="button" onClick={() => handleCreateRoom()} className="btn-primary w-full !min-h-[52px]">
                <Users className="w-4 h-4 shrink-0" />
                <span>Tisch erstellen</span>
              </button>

              {savedHostCode && (
                <button
                  type="button"
                  onClick={() => handleCreateRoom(savedHostCode)}
                  className="btn-emerald w-full !min-h-[44px] text-xs"
                >
                  <RefreshCw className="w-4 h-4 shrink-0" />
                  <span>Laufende Runde fortsetzen ({savedHostCode})</span>
                </button>
              )}
            </section>

            <form onSubmit={handleJoinRoom} className="oak-panel rounded-3xl p-6 space-y-5">
              <div className="space-y-1.5">
                <span className="chip !text-emerald-200 !border-emerald-400/30">Gast</span>
                <h2 className="font-display text-xl font-bold text-white">Tisch beitreten</h2>
                <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
                  Gib den 5-stelligen Raumcode ein oder öffne den Einladungslink. Auch ein kompletter
                  Link mit &quot;#room=CODE&quot; wird erkannt.
                </p>
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-stone-300">Dein Name</span>
                <input
                  type="text"
                  maxLength={18}
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  className="field-input"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-stone-300">
                  5-stelliger Raumcode oder Einladungslink
                </span>
                <input
                  type="text"
                  value={joinInput}
                  onChange={(e) => setJoinInput(normalizeRoomCode(e.target.value))}
                  placeholder="z. B. K7M4P"
                  autoCapitalize="characters"
                  autoCorrect="off"
                  spellCheck={false}
                  className="field-input !min-h-[52px] !text-lg font-mono-num tracking-[0.25em] uppercase text-center !text-brass-200 placeholder:text-stone-500 placeholder:tracking-normal"
                />
                <span className="block text-[11px] text-stone-500 font-mono-num">
                  {joinInput.length}/5 Zeichen
                </span>
              </label>

              <button
                type="submit"
                disabled={joinInput.length !== 5}
                className="btn-emerald w-full !min-h-[52px]"
              >
                <UserPlus className="w-4 h-4 shrink-0" />
                <span>Raum beitreten</span>
              </button>
            </form>
          </div>
        ) : (
          <div className="oak-panel rounded-3xl p-5 sm:p-7 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-white/10 pb-5">
              <div className="space-y-2.5 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="chip !text-brass-200 !border-brass-400/30">
                    <span className={`w-1.5 h-1.5 rounded-full ${connectionStatus === 'error' ? 'bg-rose-400' : connectionStatus === 'connecting' ? 'bg-brass-400 animate-pulse' : 'bg-emerald-400'}`} />
                    {statusLabel}
                  </span>
                  <span className="text-xs text-stone-400">
                    {isHost ? 'Du leitest diesen Tisch' : 'Verbunden mit dem Gastgeber'}
                  </span>
                </div>
                <div className="flex items-center gap-3 flex-wrap">
                  <span className="font-mono-num text-4xl font-bold tracking-[0.2em] text-brass-300">
                    {roomCode}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopyLink()}
                    className="btn-ghost !min-h-[40px] text-xs"
                  >
                    {copied ? <Check className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4" />}
                    <span>{copied ? 'Link kopiert' : 'Einladungslink'}</span>
                  </button>
                </div>
                <p className="text-xs text-stone-400">
                  Teile den Code oder den Link — bis zu 3 Freunde können mitspielen, der Rest sind Bots.
                </p>
              </div>

              {qrDataUrl && (
                <div className="flex items-center gap-3 bg-parchment p-2.5 rounded-2xl self-start shrink-0">
                  <img src={qrDataUrl} alt={`QR-Code für Raum ${roomCode}`} className="w-20 h-20 rounded-lg" />
                  <div className="pr-2 text-stone-800 text-xs max-w-[110px] leading-snug">
                    <QrCode className="w-4 h-4 mb-1 text-brass-700" />
                    Mit Handy scannen zum Mitspielen
                  </div>
                </div>
              )}
            </div>

            {isHost || connectionStatus === 'connected' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {seats.map((seat) => (
                  <div
                    key={seat.seat}
                    className="flex items-center gap-3 px-4 py-3 rounded-2xl bg-black/30 border border-white/10 min-w-0"
                  >
                    <span
                      aria-hidden="true"
                      className={`flex items-center justify-center w-10 h-10 rounded-full border font-display font-bold shrink-0 ${SEAT_AVATAR_CLASSES[seat.seat] ?? SEAT_AVATAR_CLASSES[0]}`}
                    >
                      {seat.isBot ? <Bot className="w-5 h-5" /> : (seat.name.trim().charAt(0).toUpperCase() || '?')}
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white truncate">
                        Platz {seat.seat + 1}: {seat.name}
                      </div>
                      <div className="text-xs text-stone-400 truncate">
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
              <div className="px-4 py-5 rounded-2xl bg-black/30 border border-white/10 text-sm text-stone-200 flex items-center gap-3">
                {connectionStatus === 'connecting' && <Loader2 className="w-5 h-5 animate-spin text-brass-300 shrink-0" />}
                <span>
                  {connectionStatus === 'error'
                    ? 'Raum konnte nicht geladen werden. Bitte prüfe den Raumcode oder tritt erneut bei.'
                    : `Suche Gastgeber für Raum ${roomCode}…`}
                </span>
              </div>
            )}

            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-1">
              {connectionStatus === 'error' ? (
                <button type="button" onClick={handleLeaveLobby} className="btn-ghost w-full sm:w-auto">
                  Zurück zur Raumauswahl
                </button>
              ) : connectionStatus === 'connecting' ? (
                <p className="text-sm text-brass-200 inline-flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                  Verbindung wird aufgebaut (bei Firewall-Blockade automatischer Wechsel auf
                  verschlüsseltes Relay)…
                </p>
              ) : isHost ? (
                <>
                  <p className="text-xs text-stone-300">
                    Freie Plätze werden beim Start automatisch von Bots besetzt.
                  </p>
                  <button
                    type="button"
                    onClick={() => p2pRoom.startGame()}
                    className="btn-primary w-full sm:w-auto !min-h-[52px] whitespace-nowrap"
                  >
                    <Play className="w-4 h-4 fill-current shrink-0" />
                    <span>Spiel jetzt starten</span>
                  </button>
                </>
              ) : (
                <p className="text-sm text-stone-200 inline-flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-brass-300 shrink-0" />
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

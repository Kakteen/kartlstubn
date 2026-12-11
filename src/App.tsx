import React, {Component, Suspense, useEffect, useState} from 'react';
import {HomeScreen} from './components/lobby/HomeScreen.tsx';
import {OfflineIndicator} from './components/pwa/PWAControls.tsx';
import {parseRoomCodeFromHash} from './net/roomCode.ts';
import {useGameStore} from './store/useGameStore.ts';

// Lazy: keeps trystero + QR-code and the animated game table (motion) out
// of the initial home-screen bundle.
const MultiplayerLobby = React.lazy(() =>
  import('./components/lobby/MultiplayerLobby.tsx').then((m) => ({default: m.MultiplayerLobby})),
);
const GameTable = React.lazy(() =>
  import('./components/table/GameTable.tsx').then((m) => ({default: m.GameTable})),
);

class ErrorBoundary extends Component<{children: React.ReactNode}, {error: Error | null}> {
  state: {error: Error | null} = {error: null};

  static getDerivedStateFromError(error: Error): {error: Error} {
    return {error};
  }

  componentDidCatch(error: Error): void {
    console.error('UI-Fehler:', error);
  }

  render(): React.ReactNode {
    if (this.state.error) {
      return (
        <div className="min-h-dvh wirtshaus-felt flex items-center justify-center p-6 text-stone-100">
          <div className="oak-panel rounded-3xl p-6 text-center space-y-4 max-w-sm">
            <h1 className="font-display text-xl font-bold text-white">Etwas ist schiefgelaufen</h1>
            <p className="text-sm text-stone-300">
              Der Tisch konnte nicht geladen werden. Deine Einstellungen bleiben erhalten — lade die
              Seite einfach neu.
            </p>
            <button type="button" onClick={() => window.location.reload()} className="btn-primary">
              Seite neu laden
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const screen = useGameStore((s) => s.screen);
  const setScreen = useGameStore((s) => s.setScreen);
  const [hashRoomCode, setHashRoomCode] = useState<string | null>(() => parseRoomCodeFromHash());

  useEffect(() => {
    const initialCode = parseRoomCodeFromHash();
    if (initialCode) {
      setHashRoomCode(initialCode);
      setScreen('lobby');
    }

    const onHashChange = () => {
      const code = parseRoomCodeFromHash();
      if (code) {
        setHashRoomCode(code);
        setScreen('lobby');
      }
    };

    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [setScreen]);

  return (
    <ErrorBoundary>
      {screen === 'table' ? (
        <Suspense
          fallback={
            <div className="min-h-dvh wirtshaus-felt flex items-center justify-center p-6 text-stone-200">
              <div className="oak-panel rounded-3xl px-6 py-5 text-sm">Spieltisch wird aufgebaut…</div>
            </div>
          }
        >
          <GameTable />
        </Suspense>
      ) : screen === 'lobby' ? (
        <Suspense
          fallback={
            <div className="min-h-dvh wirtshaus-felt flex items-center justify-center p-6 text-stone-200">
              <div className="oak-panel rounded-3xl px-6 py-5 text-sm">Mehrspieler-Stube wird geladen…</div>
            </div>
          }
        >
          <MultiplayerLobby
            initialRoomCode={hashRoomCode}
            onBack={() => {
              setHashRoomCode(null);
              setScreen('home');
            }}
          />
        </Suspense>
      ) : (
        <HomeScreen onOpenMultiplayerLobby={() => setScreen('lobby')} />
      )}
      <OfflineIndicator />
    </ErrorBoundary>
  );
}

import {useEffect, useState} from 'react';
import {HomeScreen} from './components/lobby/HomeScreen.tsx';
import {MultiplayerLobby} from './components/lobby/MultiplayerLobby.tsx';
import {GameTable} from './components/table/GameTable.tsx';
import {OfflineIndicator} from './components/pwa/PWAControls.tsx';
import {parseRoomCodeFromHash} from './net/p2pRoom.ts';
import {useGameStore} from './store/useGameStore.ts';

export default function App() {
  const screen = useGameStore((s) => s.screen);
  const setScreen = useGameStore((s) => s.setScreen);
  const [hashRoomCode, setHashRoomCode] = useState<string | null>(() =>
    parseRoomCodeFromHash(),
  );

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
    <>
      {screen === 'table' ? (
        <GameTable />
      ) : screen === 'lobby' ? (
        <MultiplayerLobby
          initialRoomCode={hashRoomCode}
          onBack={() => {
            setHashRoomCode(null);
            setScreen('home');
          }}
        />
      ) : (
        <HomeScreen onOpenMultiplayerLobby={() => setScreen('lobby')} />
      )}
      <OfflineIndicator />
    </>
  );
}

import React, {useState} from 'react';
import {
  ArrowLeft,
  BookOpen,
  Compass,
  Play,
  Settings2,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {BotDifficulty, LobbyRules, createCard} from '../../engine/index.ts';
import {useGameStore} from '../../store/useGameStore.ts';
import {BavarianCard} from '../cards/BavarianCard.tsx';
import {RulesModal} from '../help/RulesModal.tsx';
import {PWAInstallButton} from '../pwa/PWAControls.tsx';

interface HomeScreenProps {
  onOpenMultiplayerLobby?: (initialCode?: string) => void;
}

const RULE_LABELS: Array<{key: keyof LobbyRules; label: string; hint: string}> = [
  {key: 'ramsch', label: 'Ramsch', hint: 'Wenn alle passen'},
  {key: 'klopfen', label: 'Klopfen', hint: 'Verdoppeln auf 4 Karten'},
  {key: 'kontraRe', label: 'Kontra & Re', hint: 'Gegner können spritzen'},
  {key: 'tout', label: 'Tout', hint: 'Alle 8 Stiche ansagen'},
  {key: 'sie', label: 'Sie', hint: '4 Ober + 4 Unter'},
  {key: 'geier', label: 'Geier', hint: 'Nur die 4 Ober Trumpf'},
];

const SHOWCASE_CARDS = [
  createCard('eichel', 'ober'),
  createCard('gras', 'ober'),
  createCard('herz', 'sau'),
  createCard('schellen', 'sau'),
];

export const HomeScreen: React.FC<HomeScreenProps> = ({onOpenMultiplayerLobby}) => {
  const {
    playerName,
    difficulty,
    rules,
    tariff,
    soundEnabled,
    setPlayerName,
    setDifficulty,
    updateRules,
    updateTariff,
    toggleSound,
    startSoloGame,
  } = useGameStore();

  const [rulesModalOpen, setRulesModalOpen] = useState(false);
  const [rulesTab, setRulesTab] = useState<'rules' | 'tutorial'>('rules');
  const [showAdvancedTariff, setShowAdvancedTariff] = useState(false);

  const openHelp = (tab: 'rules' | 'tutorial') => {
    setRulesTab(tab);
    setRulesModalOpen(true);
  };

  return (
    <div className="min-h-dvh wirtshaus-felt flex flex-col text-stone-100">
      {/* Top Bar */}
      <header className="pt-safe px-4 sm:px-8 h-16 flex items-center justify-between gap-4 border-b border-white/10 bg-black/25 backdrop-blur-md">
        <span className="font-display text-lg sm:text-xl font-bold tracking-tight text-amber-200 whitespace-nowrap shrink-0">
          Stammtisch Schafkopf
        </span>

        <nav className="flex items-center gap-4 sm:gap-6 text-sm font-medium text-stone-200">
          <button
            type="button"
            onClick={() => openHelp('rules')}
            className="hover:text-amber-300 transition-colors flex items-center gap-1.5 min-h-[44px] whitespace-nowrap shrink-0"
          >
            <BookOpen className="w-4 h-4 hidden sm:inline" />
            <span>Regeln</span>
          </button>
          <button
            type="button"
            onClick={() => openHelp('tutorial')}
            className="hover:text-amber-300 transition-colors flex items-center gap-1.5 min-h-[44px] whitespace-nowrap shrink-0"
          >
            <Compass className="w-4 h-4 hidden sm:inline" />
            <span>Tutorial</span>
          </button>
          <button
            type="button"
            onClick={toggleSound}
            aria-label={soundEnabled ? 'Ton ausschalten' : 'Ton einschalten'}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-white/10 transition-colors shrink-0"
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-stone-400" />}
          </button>
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <PWAInstallButton />
          <button
            type="button"
            onClick={startSoloGame}
            className="hidden sm:flex items-center gap-2 px-4 py-2 min-h-[44px] rounded-xl bg-amber-600 hover:bg-amber-500 text-sm font-semibold text-white transition-colors whitespace-nowrap shrink-0 shadow-md"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Sofort spielen</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-8 py-5 sm:py-8 grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 items-start">
        <div className="lg:col-span-12 flex items-center justify-between gap-4">
          <a
            href="https://kakteen.github.io/Kakteen-Lobby/"
            className="inline-flex items-center gap-2 px-4 py-2 min-h-[44px] rounded-xl bg-black/35 hover:bg-black/50 border border-white/15 text-sm font-semibold text-stone-100 transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4 text-amber-300 shrink-0" />
            <span>Zurück zur Lobby</span>
          </a>
        </div>

        {/* Left Column: Hero & Play Modes */}
        <section className="lg:col-span-7 space-y-6">
          <div className="space-y-3">
            <p className="text-xs sm:text-sm text-amber-300/90 font-medium">
              Kurzes bayerisches Blatt · 32 Karten · 4 Spieler
            </p>
            <h1 className="font-display text-3xl sm:text-5xl font-bold text-white leading-tight text-balance">
              Klassisches Wirtshaus-Schafkopf direkt am Tisch
            </h1>
            <p className="text-sm sm:text-base text-stone-200 max-w-xl leading-relaxed">
              Spiele offline gegen drei faire Bots mit Spielvorschlag und Zug-Rücknahme oder lade Freunde per 5-stelligem Raumcode an deinen Tisch ein.
            </p>
          </div>

          {/* Card Fan Showcase */}
          <div className="flex items-center justify-start py-2 pl-2">
            {SHOWCASE_CARDS.map((card, idx) => (
              <div
                key={card.id}
                className={idx === 0 ? '' : '-ml-5 sm:-ml-4'}
                style={{
                  transform: `rotate(${(idx - 1.5) * 6}deg) translateY(${Math.abs(idx - 1.5) * 3}px)`,
                }}
              >
                <BavarianCard card={card} size="sm" playable={false} />
              </div>
            ))}
          </div>

          {/* Player Name & Mode Launchers */}
          <div className="oak-panel rounded-2xl p-5 sm:p-6 space-y-5 shadow-xl">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-stone-300">Dein Name am Tisch</span>
                <input
                  type="text"
                  maxLength={18}
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  placeholder="z. B. Lukas"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-black/35 border border-white/15 text-sm text-white placeholder:text-stone-500 focus:outline-none focus:border-amber-400"
                />
              </label>

              <div className="space-y-1.5">
                <span className="text-xs font-medium text-stone-300 block">Bot-Spielstärke</span>
                <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-black/35">
                  {(['leicht', 'mittel', 'schwer'] as BotDifficulty[]).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setDifficulty(lvl)}
                      className={`min-h-[38px] rounded-lg text-xs font-semibold capitalize transition-colors whitespace-nowrap ${
                        difficulty === lvl
                          ? 'bg-amber-600 text-white'
                          : 'text-stone-300 hover:text-white'
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 pt-1">
              <button
                type="button"
                onClick={startSoloGame}
                className="flex-1 min-h-[48px] px-5 py-3 rounded-xl bg-amber-600 hover:bg-amber-500 active:scale-[0.99] text-sm sm:text-base font-semibold text-white transition-all flex items-center justify-center gap-2 shadow-lg whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Solo gegen Bots spielen</span>
              </button>

              <button
                type="button"
                onClick={() => onOpenMultiplayerLobby?.()}
                className="flex-1 min-h-[48px] px-5 py-3 rounded-xl bg-emerald-800/80 hover:bg-emerald-700 border border-emerald-400/25 text-sm sm:text-base font-semibold text-white transition-colors flex items-center justify-center gap-2 whitespace-nowrap"
              >
                <Users className="w-4 h-4" />
                <span>Mehrspieler-Lobby</span>
              </button>
            </div>
          </div>
        </section>

        {/* Right Column: Rules & Tariff Settings */}
        <aside className="lg:col-span-5 oak-panel rounded-2xl p-5 sm:p-6 space-y-5 shadow-xl">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <div className="flex items-center gap-2">
              <Settings2 className="w-4 h-4 text-amber-400" />
              <h2 className="font-display text-lg font-bold text-white">
                Tischregeln & Tarif
              </h2>
            </div>
            <span className="text-xs font-mono-num text-stone-300">
              {tariff.sauspielBase} / {tariff.soloBase} · +{tariff.zuschlag}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
            {RULE_LABELS.map(({key, label, hint}) => {
              const active = rules[key];
              return (
                <button
                  key={key}
                  type="button"
                  role="switch"
                  aria-checked={active}
                  onClick={() => updateRules({[key]: !active})}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5 min-h-[48px] rounded-xl bg-black/25 hover:bg-black/35 border border-white/10 text-left transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white">{label}</div>
                    <div className="text-xs text-stone-400 truncate">{hint}</div>
                  </div>
                  <div
                    className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
                      active ? 'bg-amber-600' : 'bg-stone-700'
                    }`}
                  >
                    <div
                      className={`w-5 h-5 rounded-full bg-white transition-transform ${
                        active ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </div>
                </button>
              );
            })}
          </div>

          {/* Tariff Config */}
          <div className="border-t border-white/10 pt-3">
            <button
              type="button"
              onClick={() => setShowAdvancedTariff((v) => !v)}
              className="text-xs font-semibold text-amber-300 hover:text-amber-200 min-h-[36px] flex items-center gap-1"
            >
              <span>{showAdvancedTariff ? 'Tarif-Einstellungen ausblenden' : 'Tarif anpassen (Standard 10/50)'}</span>
            </button>

            {showAdvancedTariff && (
              <div className="grid grid-cols-3 gap-2.5 pt-3">
                <label className="space-y-1">
                  <span className="text-[11px] text-stone-400 block">Sauspiel</span>
                  <input
                    type="number"
                    min={5}
                    max={100}
                    step={5}
                    value={tariff.sauspielBase}
                    onChange={(e) =>
                      updateTariff({sauspielBase: Math.max(5, Number(e.target.value) || 10)})
                    }
                    className="w-full min-h-[40px] px-2.5 rounded-lg bg-black/35 border border-white/15 text-sm font-mono-num text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] text-stone-400 block">Solo / Wenz</span>
                  <input
                    type="number"
                    min={10}
                    max={500}
                    step={10}
                    value={tariff.soloBase}
                    onChange={(e) =>
                      updateTariff({soloBase: Math.max(10, Number(e.target.value) || 50)})
                    }
                    className="w-full min-h-[40px] px-2.5 rounded-lg bg-black/35 border border-white/15 text-sm font-mono-num text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] text-stone-400 block">Zuschlag</span>
                  <input
                    type="number"
                    min={5}
                    max={100}
                    step={5}
                    value={tariff.zuschlag}
                    onChange={(e) =>
                      updateTariff({zuschlag: Math.max(5, Number(e.target.value) || 10)})
                    }
                    className="w-full min-h-[40px] px-2.5 rounded-lg bg-black/35 border border-white/15 text-sm font-mono-num text-white"
                  />
                </label>
              </div>
            )}
          </div>
        </aside>
      </main>

      <RulesModal
        open={rulesModalOpen}
        initialTab={rulesTab}
        onClose={() => setRulesModalOpen(false)}
      />
    </div>
  );
};

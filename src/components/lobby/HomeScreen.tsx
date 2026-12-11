import React, {useEffect, useState} from 'react';
import {
  ArrowLeft,
  BookOpen,
  Compass,
  Play,
  RotateCcw,
  Settings2,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {BotDifficulty, LobbyRules, TariffConfig, createCard} from '../../engine/index.ts';
import {useGameStore} from '../../store/useGameStore.ts';
import {BavarianCard, SuitIcon} from '../cards/BavarianCard.tsx';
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

const DIFFICULTY_INFO: Record<BotDifficulty, {label: string; hint: string}> = {
  leicht: {label: 'Leicht', hint: 'Gemütliche Bots — gut zum Üben'},
  mittel: {label: 'Mittel', hint: 'Solide Gegner mit fairer Fehlerquote'},
  schwer: {label: 'Schwer', hint: 'Scharfe Bots — taktisch & aufmerksam'},
};

const SHOWCASE_CARDS = [
  createCard('eichel', 'ober'),
  createCard('gras', 'ober'),
  createCard('herz', 'sau'),
  createCard('schellen', 'sau'),
];

const DEFAULT_TARIFF_VALUES: TariffConfig = {
  sauspielBase: 10,
  soloBase: 50,
  ramschBase: 10,
  zuschlag: 10,
};

/** Numeric tariff input: free typing while focused, clamped commit on blur/Enter. */
const TariffInput: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  onCommit: (value: number) => void;
}> = ({label, value, min, max, onCommit}) => {
  const [draft, setDraft] = useState(String(value));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) setDraft(String(value));
  }, [value, focused]);

  const commit = () => {
    const parsed = Number.parseInt(draft.replace(/[^\d-]/g, ''), 10);
    if (Number.isNaN(parsed)) {
      setDraft(String(value));
      return;
    }
    const clamped = Math.max(min, Math.min(max, parsed));
    setDraft(String(clamped));
    if (clamped !== value) onCommit(clamped);
  };

  return (
    <label className="space-y-1 block">
      <span className="text-[11px] font-medium text-stone-300 block">{label}</span>
      <input
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        step={5}
        value={draft}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          setFocused(false);
          commit();
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
        }}
        onChange={(e) => setDraft(e.target.value)}
        className="field-input !min-h-[42px] font-mono-num text-center"
      />
    </label>
  );
};

const RuleSwitch: React.FC<{
  label: string;
  hint: string;
  active: boolean;
  onToggle: () => void;
}> = ({label, hint, active, onToggle}) => (
  <button
    type="button"
    role="switch"
    aria-checked={active}
    onClick={onToggle}
    className="flex items-center justify-between gap-3 px-3.5 py-2.5 min-h-[48px] rounded-xl bg-black/25 hover:bg-black/40 border border-white/10 text-left transition-colors w-full"
  >
    <span className="min-w-0">
      <span className="block text-sm font-semibold text-white">{label}</span>
      <span className="block text-xs text-stone-400 truncate">{hint}</span>
    </span>
    <span
      aria-hidden="true"
      className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
        active ? 'bg-brass-600' : 'bg-stone-700'
      }`}
    >
      <span
        className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
          active ? 'translate-x-5' : 'translate-x-0'
        }`}
      />
    </span>
  </button>
);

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

  const isDefaultTariff =
    tariff.sauspielBase === DEFAULT_TARIFF_VALUES.sauspielBase &&
    tariff.soloBase === DEFAULT_TARIFF_VALUES.soloBase &&
    tariff.ramschBase === DEFAULT_TARIFF_VALUES.ramschBase &&
    tariff.zuschlag === DEFAULT_TARIFF_VALUES.zuschlag;

  return (
    <div className="min-h-dvh wirtshaus-felt flex flex-col text-stone-100">
      <header className="pt-safe px-3 sm:px-6 min-h-14 py-2 flex items-center justify-between gap-2 sm:gap-4 border-b border-white/10 bg-black/30 backdrop-blur-md">
        <div className="flex items-center gap-2 min-w-0">
          <span className="flex items-center justify-center w-9 h-9 rounded-xl bg-brass-500/15 border border-brass-400/30 shrink-0">
            <SuitIcon suit="herz" className="w-5 h-5" />
          </span>
          <span className="font-display text-base sm:text-xl font-bold tracking-tight text-brass-200 truncate">
            Stammtisch Schafkopf
          </span>
        </div>

        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <nav className="flex items-center" aria-label="Hilfe">
            <button
              type="button"
              onClick={() => openHelp('rules')}
              aria-label="Regeln"
              title="Regeln"
              className="icon-btn !px-2.5 text-sm font-medium whitespace-nowrap"
            >
              <BookOpen className="w-4 h-4 sm:mr-1.5" />
              <span className="hidden sm:inline" aria-hidden="true">Regeln</span>
            </button>
            <button
              type="button"
              onClick={() => openHelp('tutorial')}
              aria-label="Tutorial"
              title="Tutorial"
              className="icon-btn !px-2.5 text-sm font-medium whitespace-nowrap"
            >
              <Compass className="w-4 h-4 sm:mr-1.5" />
              <span className="hidden sm:inline" aria-hidden="true">Tutorial</span>
            </button>
            <button
              type="button"
              onClick={toggleSound}
              aria-label={soundEnabled ? 'Ton ausschalten' : 'Ton einschalten'}
              className="icon-btn"
            >
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-stone-400" />}
            </button>
          </nav>
          <PWAInstallButton />
        </div>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-8 py-5 sm:py-8 grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 items-start pb-safe">
        <section className="lg:col-span-7 space-y-6 min-w-0">
          <div className="space-y-3">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="chip !text-brass-200 !border-brass-400/30">
                Kurzes bayerisches Blatt · 32 Karten · 4 Spieler
              </span>
              <a
                href="https://kakteen.github.io/Kakteen-Lobby/"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[32px] rounded-full bg-black/35 hover:bg-black/50 border border-white/15 text-xs font-semibold text-stone-100 transition-colors whitespace-nowrap"
              >
                <ArrowLeft className="w-3.5 h-3.5 text-brass-300 shrink-0" />
                Zurück zur Lobby
              </a>
            </div>
            <h1 className="font-display text-3xl sm:text-5xl font-bold text-white leading-[1.08] text-balance">
              Klassisches Wirtshaus-Schafkopf direkt am Tisch
            </h1>
            <p className="text-sm sm:text-base text-stone-200 max-w-xl leading-relaxed">
              Spiele offline gegen drei faire Bots mit Spielvorschlag und Zug-Rücknahme oder lade
              Freunde per 5-stelligem Raumcode an deinen Tisch ein.
            </p>
          </div>

          <div className="flex items-center py-1 pl-3" aria-hidden="true">
            {SHOWCASE_CARDS.map((card, idx) => {
              const rot = (idx - 1.5) * 6;
              return (
                <div
                  key={card.id}
                  className={`fan-float ${idx === 0 ? '' : '-ml-5 sm:-ml-4'}`}
                  style={
                    {
                      '--fan-rot': `${rot}deg`,
                      transform: `rotate(${rot}deg) translateY(${Math.abs(idx - 1.5) * 3}px)`,
                      animationDelay: `${idx * 0.45}s`,
                      zIndex: idx + 1,
                    } as React.CSSProperties
                  }
                >
                  <BavarianCard card={card} size="sm" playable={false} />
                </div>
              );
            })}
            <div className="ml-4 hidden sm:block text-xs text-stone-300 leading-relaxed max-w-[180px]">
              Eichel-Ober, Gras-Ober, Herz-Sau &amp; Schellen-Sau — so fängt fast jede gute Runde an.
            </div>
          </div>

          <div className="oak-panel rounded-3xl p-5 sm:p-6 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-stone-300">Dein Name am Tisch</span>
                <input
                  type="text"
                  maxLength={18}
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  placeholder="z. B. Lukas"
                  className="field-input"
                />
              </label>

              <div className="space-y-1.5">
                <span className="text-xs font-medium text-stone-300 block">Bot-Spielstärke</span>
                <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-black/35" role="group" aria-label="Bot-Spielstärke">
                  {(Object.keys(DIFFICULTY_INFO) as BotDifficulty[]).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      aria-pressed={difficulty === lvl}
                      onClick={() => setDifficulty(lvl)}
                      className={`min-h-[38px] px-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                        difficulty === lvl ? 'bg-brass-600 text-white' : 'text-stone-300 hover:text-white'
                      }`}
                    >
                      {DIFFICULTY_INFO[lvl].label}
                    </button>
                  ))}
                </div>
                <span className="block text-[11px] text-stone-400">{DIFFICULTY_INFO[difficulty].hint}</span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <button type="button" onClick={startSoloGame} className="btn-primary !min-h-[56px] !text-base w-full">
                <Play className="w-5 h-5 fill-current shrink-0" />
                <span>Solo gegen Bots spielen</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenMultiplayerLobby?.()}
                className="btn-emerald !min-h-[56px] !text-base w-full"
              >
                <Users className="w-5 h-5 shrink-0" />
                <span>Mehrspieler-Lobby</span>
              </button>
            </div>
            <p className="text-[11px] text-stone-400 leading-relaxed">
              Solo: Du spielst auf Platz 1 gegen Sepp, Vroni &amp; Xaver — mit Tipp, Augen-Anzeige und
              Rücknahme. Mehrspieler: Raumcode teilen, Freunde steigen ein, freie Plätze füllen Bots.
            </p>
          </div>

        </section>

        <aside className="lg:col-span-5 oak-panel rounded-3xl p-5 sm:p-6 space-y-5 min-w-0">
          <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3">
            <div className="flex items-center gap-2 min-w-0">
              <Settings2 className="w-4 h-4 text-brass-400 shrink-0" />
              <h2 className="font-display text-lg font-bold text-white truncate">Tischregeln &amp; Tarif</h2>
            </div>
            <span className="text-xs font-mono-num text-stone-300 shrink-0">
              {tariff.sauspielBase} / {tariff.soloBase} · +{tariff.zuschlag}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
            {RULE_LABELS.map(({key, label, hint}) => (
              <RuleSwitch
                key={key}
                label={label}
                hint={hint}
                active={rules[key]}
                onToggle={() => updateRules({[key]: !rules[key]})}
              />
            ))}
          </div>

          <div className="border-t border-white/10 pt-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setShowAdvancedTariff((v) => !v)}
                aria-expanded={showAdvancedTariff}
                className="text-xs font-semibold text-brass-300 hover:text-brass-200 min-h-[36px] flex items-center gap-1 whitespace-nowrap"
              >
                <span>{showAdvancedTariff ? 'Tarif-Einstellungen ausblenden' : 'Tarif anpassen (Standard 10/50)'}</span>
              </button>
              {!isDefaultTariff && (
                <button
                  type="button"
                  onClick={() => updateTariff({...DEFAULT_TARIFF_VALUES})}
                  className="text-[11px] font-semibold text-stone-300 hover:text-white inline-flex items-center gap-1 min-h-[32px] whitespace-nowrap"
                >
                  <RotateCcw className="w-3 h-3" />
                  Standard
                </button>
              )}
            </div>

            {showAdvancedTariff && (
              <div className="space-y-3 pt-1">
                <div className="grid grid-cols-2 gap-2.5">
                  <TariffInput
                    label="Sauspiel-Grundtarif"
                    value={tariff.sauspielBase}
                    min={5}
                    max={100}
                    onCommit={(v) => updateTariff({sauspielBase: v})}
                  />
                  <TariffInput
                    label="Solo / Wenz / Geier"
                    value={tariff.soloBase}
                    min={10}
                    max={500}
                    onCommit={(v) => updateTariff({soloBase: v})}
                  />
                  <TariffInput
                    label="Ramsch-Grundtarif"
                    value={tariff.ramschBase}
                    min={5}
                    max={100}
                    onCommit={(v) => updateTariff({ramschBase: v})}
                  />
                  <TariffInput
                    label="Zuschlag je Stufe"
                    value={tariff.zuschlag}
                    min={5}
                    max={100}
                    onCommit={(v) => updateTariff({zuschlag: v})}
                  />
                </div>
                <p className="text-[11px] text-stone-400 leading-relaxed">
                  Zuschlag gilt für Schneider, Schwarz und jeden Laufenden. Klopfen, Kontra und Re
                  multiplizieren den Spielwert jeweils mit 2. Werte werden beim Verlassen des Feldes
                  übernommen und geklemmt.
                </p>
              </div>
            )}
          </div>
        </aside>

        <footer className="lg:col-span-12 text-center text-[11px] text-stone-400 pt-1">
          Alle Texte auf Deutsch · Solo funktioniert offline · Mehrspieler läuft direkt zwischen den
          Geräten (P2P) — ohne Konto.
        </footer>
      </main>

      <RulesModal open={rulesModalOpen} initialTab={rulesTab} onClose={() => setRulesModalOpen(false)} />
    </div>
  );
};

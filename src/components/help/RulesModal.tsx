import React, {useEffect, useState} from 'react';
import {X, BookOpen, Compass} from 'lucide-react';
import {BavarianCard} from '../cards/BavarianCard.tsx';
import {createCard} from '../../engine/index.ts';

interface RulesModalProps {
  open: boolean;
  initialTab?: 'rules' | 'tutorial';
  onClose: () => void;
}

const TUTORIAL_STEPS = [
  {
    title: '1. Die höchsten Trümpfe: Ober vor Unter',
    body: 'Im bayerischen Schafkopf (kurzes Blatt, 32 Karten) schlagen alle Ober die Unter, und beide stehen über der Trumpffarbe (im Sauspiel Herz). Die Farbreihenfolge lautet immer: Eichel > Gras > Herz > Schellen.',
    cards: [
      createCard('eichel', 'ober'),
      createCard('gras', 'ober'),
      createCard('eichel', 'unter'),
      createCard('herz', 'sau'),
    ],
  },
  {
    title: '2. Sauspiel & die Ruf-Sau',
    body: 'Beim Sauspiel rufst du eine fremde Sau (Eichel, Gras oder Schellen), von deren Farbe du mindestens eine Nicht-Trumpf-Karte besitzt. Wer die gerufene Sau hält, ist dein geheimer Partner — gemeinsam braucht ihr 61 von 120 Augen.',
    cards: [
      createCard('eichel', 'sau'),
      createCard('eichel', '10'),
      createCard('schellen', 'sau'),
      createCard('gras', 'sau'),
    ],
  },
  {
    title: '3. Ruf-Sau-Pflichten & Davonlaufen',
    body: 'Wird die Ruffarbe angespielt, muss der Partner die gerufene Sau zugeben (Zugabepflicht) und darf sie vorher nicht abwerfen (Schmierverbot). Ausnahme: Mit 4 oder mehr Nicht-Trumpf-Karten dieser Farbe darf er selbst mit einer anderen Karte „davonlaufen“.',
    cards: [
      createCard('gras', '7'),
      createCard('gras', '8'),
      createCard('gras', 'koenig'),
      createCard('gras', 'sau'),
    ],
  },
  {
    title: '4. Wenz, Solo & Abrechnung',
    body: 'Solo schlägt Wenz, Wenz schlägt Sauspiel. Beim Wenz sind nur die 4 Unter Trumpf (Laufende ab 2!), beim Farbsolo Ober, Unter und die gewählte Farbe (Laufende ab 3). Ab 90 Augen gibt es Schneider (+10), bei 0 Stichen Schwarz (+10).',
    cards: [
      createCard('eichel', 'unter'),
      createCard('gras', 'unter'),
      createCard('herz', 'unter'),
      createCard('schellen', 'unter'),
    ],
  },
];

export const RulesModal: React.FC<RulesModalProps> = ({
  open,
  initialTab = 'rules',
  onClose,
}) => {
  const [tab, setTab] = useState<'rules' | 'tutorial'>(initialTab);
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
    }
  }, [open, initialTab]);

  if (!open) return null;

  const currentTutorial = TUTORIAL_STEPS[step];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Schafkopf Regeln und Tutorial"
    >
      <div className="oak-panel w-full sm:max-w-2xl max-h-[90dvh] rounded-t-3xl sm:rounded-2xl flex flex-col overflow-hidden text-stone-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-white/10">
          <div className="flex items-center gap-2 p-1 rounded-xl bg-black/30">
            <button
              type="button"
              onClick={() => setTab('rules')}
              className={`flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                tab === 'rules'
                  ? 'bg-amber-600 text-white'
                  : 'text-stone-300 hover:text-white'
              }`}
            >
              <BookOpen className="w-4 h-4" />
              Regelwerk
            </button>
            <button
              type="button"
              onClick={() => setTab('tutorial')}
              className={`flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                tab === 'tutorial'
                  ? 'bg-amber-600 text-white'
                  : 'text-stone-300 hover:text-white'
              }`}
            >
              <Compass className="w-4 h-4" />
              Kurztutorial
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Schließen"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-stone-300 hover:bg-white/10 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5 text-sm leading-relaxed text-stone-200">
          {tab === 'tutorial' ? (
            <div className="space-y-5">
              <div className="flex items-center justify-between text-xs text-amber-300/90 font-mono-num">
                <span>Schritt {step + 1} von {TUTORIAL_STEPS.length}</span>
                <span>Grundlagen</span>
              </div>

              <h3 className="font-display text-xl font-bold text-white">
                {currentTutorial.title}
              </h3>

              <p className="text-stone-200">{currentTutorial.body}</p>

              <div className="flex items-center justify-center gap-2 sm:gap-3 py-4 px-3 rounded-xl bg-emerald-950/60 border border-white/10">
                {currentTutorial.cards.map((card) => (
                  <BavarianCard key={card.id} card={card} size="sm" playable={false} />
                ))}
              </div>

              <div className="flex items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setStep((s) => Math.max(0, s - 1))}
                  disabled={step === 0}
                  className="px-4 py-2.5 min-h-[44px] rounded-xl bg-white/10 text-sm font-medium text-white disabled:opacity-35 hover:bg-white/15 transition-colors whitespace-nowrap"
                >
                  Zurück
                </button>
                {step < TUTORIAL_STEPS.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setStep((s) => s + 1)}
                    className="px-5 py-2.5 min-h-[44px] rounded-xl bg-amber-600 text-sm font-semibold text-white hover:bg-amber-500 transition-colors whitespace-nowrap"
                  >
                    Nächster Schritt
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-5 py-2.5 min-h-[44px] rounded-xl bg-emerald-600 text-sm font-semibold text-white hover:bg-emerald-500 transition-colors whitespace-nowrap"
                  >
                    Verstanden, los geht’s
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <section className="space-y-2">
                <h3 className="font-display text-base font-bold text-amber-300">
                  Karten & Augenwerte (120 Augen)
                </h3>
                <p>
                  Gespielt wird mit dem kurzen bayerischen Blatt (32 Karten: Eichel, Gras, Herz, Schellen):
                  Sau = 11, Zehner = 10, König = 4, Ober = 3, Unter = 2, 9/8/7 = 0 Augen.
                </p>
              </section>

              <section className="space-y-2 border-t border-white/10 pt-4">
                <h3 className="font-display text-base font-bold text-amber-300">
                  Spielarten & Ansagerangfolge
                </h3>
                <ul className="space-y-1.5 list-disc pl-5 text-stone-300">
                  <li>
                    <strong className="text-white">Sauspiel:</strong> Alle Ober, alle Unter und Herz sind Trumpf. Du rufst eine fremde Sau, wenn du mindestens eine Nicht-Trumpf-Karte dieser Farbe hast.
                  </li>
                  <li>
                    <strong className="text-white">Wenz:</strong> Nur die 4 Unter sind Trumpf (Eichel &gt; Gras &gt; Herz &gt; Schellen). Alle Farben folgen A, 10, K, O, 9, 8, 7.
                  </li>
                  <li>
                    <strong className="text-white">Geier (optional):</strong> Nur die 4 Ober sind Trumpf.
                  </li>
                  <li>
                    <strong className="text-white">Farbsolo:</strong> Alle Ober, alle Unter und die gewählte Farbe sind Trumpf.
                  </li>
                  <li>
                    <strong className="text-white">Tout & Sie (optional):</strong> Beim Tout müssen alle 8 Stiche gewonnen werden. Ein Sie (alle 4 Ober + 4 Unter) gewinnt sofort.
                  </li>
                  <li>
                    <strong className="text-white">Ramsch (optional):</strong> Wenn alle passen. Wer die meisten Augen sticht, verliert (Durchmarsch = alle 8 Stiche gewinnt).
                  </li>
                </ul>
                <p className="text-xs text-stone-400 pt-1">
                  Rangfolge: Sie &gt; Solo Tout &gt; Wenz Tout &gt; Geier Tout &gt; Farbsolo &gt; Wenz &gt; Geier &gt; Sauspiel. Bei gleicher Spielklasse sticht Vorhand vor Hinterhand.
                </p>
              </section>

              <section className="space-y-2 border-t border-white/10 pt-4">
                <h3 className="font-display text-base font-bold text-amber-300">
                  Ruf-Sau-Sonderregeln
                </h3>
                <ul className="space-y-1.5 list-disc pl-5 text-stone-300">
                  <li>
                    <strong className="text-white">Zugabepflicht:</strong> Wird die Ruffarbe erstmals angespielt, muss der Partner die gerufene Sau zugeben.
                  </li>
                  <li>
                    <strong className="text-white">Schmierverbot:</strong> Solange die Ruffarbe nicht gesucht wurde, darf die gerufene Sau nicht abgeworfen werden (außer als letzte Karte auf der Hand).
                  </li>
                  <li>
                    <strong className="text-white">Davonlaufen:</strong> Wer 4 oder mehr Nicht-Trumpf-Karten der Ruffarbe hält, darf selbst eine andere Karte dieser Farbe ausspielen; danach ist die Sau frei.
                  </li>
                </ul>
              </section>

              <section className="space-y-2 border-t border-white/10 pt-4">
                <h3 className="font-display text-base font-bold text-amber-300">
                  Abrechnung & Tarife
                </h3>
                <p className="text-stone-300">
                  Die Spielerpartei braucht <strong className="text-white">61 Augen</strong> (60:60 gewinnt die Gegenpartei). Hat der Verlierer höchstens 30 Augen, zählt <strong className="text-white">Schneider</strong> (+Zuschlag); bei 0 Stichen zusätzlich <strong className="text-white">Schwarz</strong> (+Zuschlag). Ununterbrochene höchste Trümpfe zählen als <strong className="text-white">Laufende</strong> (ab 3, bei Wenz/Geier ab 2). Klopfen, Kontra und Re verdoppeln jeweils den Spielwert.
                </p>
              </section>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

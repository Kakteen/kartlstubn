import React, {useEffect, useState} from 'react';
import {BookOpen, Compass, ChevronLeft, ChevronRight, X} from 'lucide-react';
import {BavarianCard, SuitIcon} from '../cards/BavarianCard.tsx';
import {Modal} from '../ui/Modal.tsx';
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
    body: 'Solo schlägt Wenz, Wenz schlägt Sauspiel. Beim Wenz sind nur die 4 Unter Trumpf (Laufende ab 2!), beim Farbsolo Ober, Unter und die gewählte Farbe (Laufende ab 3). Ab 90 Augen gibt es Schneider (+10), bei 0 Stichen zusätzlich Schwarz (+10).',
    cards: [
      createCard('eichel', 'unter'),
      createCard('gras', 'unter'),
      createCard('herz', 'unter'),
      createCard('schellen', 'unter'),
    ],
  },
];

const EYE_ROWS: Array<[string, string]> = [
  ['Sau (Ass)', '11'],
  ['Zehner', '10'],
  ['König', '4'],
  ['Ober', '3'],
  ['Unter', '2'],
  ['9 / 8 / 7', '0'],
];

export const RulesModal: React.FC<RulesModalProps> = ({open, initialTab = 'rules', onClose}) => {
  const [tab, setTab] = useState<'rules' | 'tutorial'>(initialTab);
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setStep(0);
    }
  }, [open, initialTab]);

  const currentTutorial = TUTORIAL_STEPS[step];

  return (
    <Modal open={open} onClose={onClose} ariaLabel="Schafkopf Regeln und Tutorial" size="lg">
      <div className="flex flex-col max-h-[92dvh]">
        <div className="shrink-0 flex items-center justify-between gap-3 px-5 py-4 border-b border-white/10">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-black/30">
            <button
              type="button"
              onClick={() => setTab('rules')}
              aria-pressed={tab === 'rules'}
              className={`flex items-center gap-1.5 px-3 py-2 min-h-[40px] text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                tab === 'rules' ? 'bg-brass-600 text-white' : 'text-stone-300 hover:text-white'
              }`}
            >
              <BookOpen className="w-4 h-4" />
              Regelwerk
            </button>
            <button
              type="button"
              onClick={() => setTab('tutorial')}
              aria-pressed={tab === 'tutorial'}
              className={`flex items-center gap-1.5 px-3 py-2 min-h-[40px] text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                tab === 'tutorial' ? 'bg-brass-600 text-white' : 'text-stone-300 hover:text-white'
              }`}
            >
              <Compass className="w-4 h-4" />
              Kurztutorial
            </button>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden md:flex items-center gap-1.5 text-stone-400">
              <SuitIcon suit="eichel" className="w-4 h-4 opacity-70" />
              <SuitIcon suit="gras" className="w-4 h-4 opacity-70" />
              <SuitIcon suit="herz" className="w-4 h-4 opacity-70" />
              <SuitIcon suit="schellen" className="w-4 h-4 opacity-70" />
            </span>
            <button type="button" onClick={onClose} aria-label="Schließen" className="icon-btn">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto tabular-scroll p-5 sm:p-6 space-y-5 text-sm leading-relaxed text-stone-200">
          {tab === 'tutorial' ? (
            <div className="space-y-5">
              <div className="flex items-center justify-between text-xs text-brass-300/90 font-mono-num">
                <span>
                  Schritt {step + 1} von {TUTORIAL_STEPS.length}
                </span>
                <span className="flex items-center gap-1.5" aria-label={`Schritt ${step + 1} von ${TUTORIAL_STEPS.length}`}>
                  {TUTORIAL_STEPS.map((s, i) => (
                    <button
                      key={s.title}
                      type="button"
                      aria-label={`Zu Schritt ${i + 1}`}
                      onClick={() => setStep(i)}
                      className={`h-2 rounded-full transition-all ${i === step ? 'w-6 bg-brass-400' : 'w-2 bg-white/25 hover:bg-white/40'}`}
                    />
                  ))}
                </span>
              </div>

              <h3 className="font-display text-xl font-bold text-white">{currentTutorial.title}</h3>
              <p className="text-stone-200">{currentTutorial.body}</p>

              <div className="flex items-center justify-center gap-2 sm:gap-3 py-4 px-3 rounded-xl bg-felt-900/70 border border-white/10 overflow-x-auto">
                {currentTutorial.cards.map((card) => (
                  <BavarianCard key={card.id} card={card} size="sm" playable={false} />
                ))}
              </div>

              <div className="flex items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setStep((s) => Math.max(0, s - 1))}
                  disabled={step === 0}
                  className="btn-ghost whitespace-nowrap"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Zurück
                </button>
                {step < TUTORIAL_STEPS.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setStep((s) => s + 1)}
                    className="btn-primary whitespace-nowrap"
                  >
                    Nächster Schritt
                    <ChevronRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button type="button" onClick={onClose} className="btn-emerald whitespace-nowrap">
                    Verstanden, los geht’s
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <section className="space-y-2">
                <h3 className="font-display text-base font-bold text-brass-300">
                  Karten & Augenwerte (120 Augen)
                </h3>
                <p>
                  Gespielt wird mit dem kurzen bayerischen Blatt (32 Karten: Eichel, Gras, Herz,
                  Schellen). Zusammen ergeben alle Karten 120 Augen:
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 pt-1">
                  {EYE_ROWS.map(([label, value]) => (
                    <div
                      key={label}
                      className="flex items-center justify-between px-3 py-2 rounded-lg bg-black/25 border border-white/10"
                    >
                      <span className="text-xs text-stone-300">{label}</span>
                      <span className="font-mono-num text-sm font-bold text-brass-300">{value}</span>
                    </div>
                  ))}
                </div>
              </section>

              <section className="space-y-2 border-t border-white/10 pt-4">
                <h3 className="font-display text-base font-bold text-brass-300">
                  Spielarten & Ansagerangfolge
                </h3>
                <ul className="space-y-1.5 list-disc pl-5 text-stone-300">
                  <li>
                    <strong className="text-white">Sauspiel:</strong> Alle Ober, alle Unter und Herz sind
                    Trumpf. Du rufst eine fremde Sau, wenn du mindestens eine Nicht-Trumpf-Karte dieser
                    Farbe hast.
                  </li>
                  <li>
                    <strong className="text-white">Wenz:</strong> Nur die 4 Unter sind Trumpf (Eichel &gt;
                    Gras &gt; Herz &gt; Schellen). Alle Farben folgen A, 10, K, O, 9, 8, 7.
                  </li>
                  <li>
                    <strong className="text-white">Geier (optional):</strong> Nur die 4 Ober sind Trumpf.
                  </li>
                  <li>
                    <strong className="text-white">Farbsolo:</strong> Alle Ober, alle Unter und die
                    gewählte Farbe sind Trumpf.
                  </li>
                  <li>
                    <strong className="text-white">Tout & Sie (optional):</strong> Beim Tout müssen alle
                    8 Stiche gewonnen werden. Ein Sie (alle 4 Ober + 4 Unter) gewinnt sofort.
                  </li>
                  <li>
                    <strong className="text-white">Ramsch (optional):</strong> Wenn alle passen. Wer die
                    meisten Augen sticht, verliert (Durchmarsch = alle 8 Stiche gewinnt).
                  </li>
                </ul>
                <p className="text-xs text-stone-400 pt-1">
                  Rangfolge: Sie &gt; Solo Tout &gt; Wenz Tout &gt; Geier Tout &gt; Farbsolo &gt; Wenz &gt;
                  Geier &gt; Sauspiel. Bei gleicher Spielklasse sticht Vorhand vor Hinterhand.
                </p>
              </section>

              <section className="space-y-2 border-t border-white/10 pt-4">
                <h3 className="font-display text-base font-bold text-brass-300">Ruf-Sau-Sonderregeln</h3>
                <ul className="space-y-1.5 list-disc pl-5 text-stone-300">
                  <li>
                    <strong className="text-white">Zugabepflicht:</strong> Wird die Ruffarbe erstmals
                    angespielt, muss der Partner die gerufene Sau zugeben.
                  </li>
                  <li>
                    <strong className="text-white">Schmierverbot:</strong> Solange die Ruffarbe nicht
                    gesucht wurde, darf die gerufene Sau nicht abgeworfen werden (außer als letzte Karte
                    auf der Hand).
                  </li>
                  <li>
                    <strong className="text-white">Davonlaufen:</strong> Wer 4 oder mehr Nicht-Trumpf-Karten
                    der Ruffarbe hält, darf selbst eine andere Karte dieser Farbe ausspielen; danach ist
                    die Sau frei.
                  </li>
                </ul>
              </section>

              <section className="space-y-2 border-t border-white/10 pt-4">
                <h3 className="font-display text-base font-bold text-brass-300">Abrechnung & Tarife</h3>
                <p className="text-stone-300">
                  Die Spielerpartei braucht <strong className="text-white">61 Augen</strong> (60:60 gewinnt
                  die Gegenpartei). Hat der Verlierer höchstens 30 Augen, zählt{' '}
                  <strong className="text-white">Schneider</strong> (+Zuschlag); bei 0 Stichen zusätzlich{' '}
                  <strong className="text-white">Schwarz</strong> (+Zuschlag). Ununterbrochene höchste
                  Trümpfe zählen als <strong className="text-white">Laufende</strong> (ab 3, bei Wenz/Geier
                  ab 2). Klopfen, Kontra und Re verdoppeln jeweils den Spielwert.
                </p>
              </section>
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
};

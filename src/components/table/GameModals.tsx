import React from 'react';
import {Trophy} from 'lucide-react';
import {BavarianCard} from '../cards/BavarianCard.tsx';
import {Modal} from '../ui/Modal.tsx';
import {
  PlayerSeatMeta,
  RoundResult,
  SeatIndex,
  Trick,
  formatContractName,
} from '../../engine/index.ts';
import {RoundHistoryItem} from '../../store/useGameStore.ts';

interface LastTrickModalProps {
  open: boolean;
  trick: Trick | null;
  seats: readonly PlayerSeatMeta[];
  onClose: () => void;
}

export const LastTrickModal: React.FC<LastTrickModalProps> = ({open, trick, seats, onClose}) => (
  <Modal open={open} onClose={onClose} title="Letzter Stich" ariaLabel="Letzter Stich" size="md">
    <div className="p-5">
      {!trick ? (
        <p className="text-sm text-stone-300 py-6 text-center">
          In dieser Runde wurde noch kein Stich beendet.
        </p>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-4 gap-2 justify-items-center py-2">
            {trick.plays.map((play) => {
              const isWinner = trick.winner === play.seat;
              return (
                <div key={play.card.id} className="flex flex-col items-center gap-1.5 min-w-0">
                  <BavarianCard card={play.card} size="sm" playable={false} highlighted={isWinner} />
                  <span
                    className={`text-xs truncate max-w-[74px] ${
                      isWinner ? 'text-brass-300 font-semibold' : 'text-stone-300'
                    }`}
                  >
                    {seats[play.seat]?.name ?? `Platz ${play.seat + 1}`}
                  </span>
                </div>
              );
            })}
          </div>
          <div className="flex items-center justify-between text-sm border-t border-white/10 pt-3 text-stone-300">
            <span>
              Gewonnen von{' '}
              <strong className="text-white">
                {trick.winner !== null ? seats[trick.winner]?.name : '—'}
              </strong>
            </span>
            <span className="font-mono-num text-brass-300 font-semibold">{trick.points} Augen</span>
          </div>
        </div>
      )}
    </div>
  </Modal>
);

interface HistoryModalProps {
  open: boolean;
  history: readonly RoundHistoryItem[];
  scores: readonly [number, number, number, number];
  seats: readonly PlayerSeatMeta[];
  onClose: () => void;
}

export const HistoryModal: React.FC<HistoryModalProps> = ({
  open,
  history,
  scores,
  seats,
  onClose,
}) => (
  <Modal open={open} onClose={onClose} title="Spielverlauf" ariaLabel="Spielverlauf" size="md">
    <div className="grid grid-cols-4 gap-2 px-5 py-3 bg-black/25 border-b border-white/10">
      {seats.map((seat) => {
        const val = scores[seat.seat];
        return (
          <div key={seat.seat} className="text-center min-w-0">
            <div className="text-xs text-stone-400 truncate">{seat.name}</div>
            <div
              className={`font-mono-num text-base font-bold ${
                val > 0 ? 'text-emerald-300' : val < 0 ? 'text-rose-300' : 'text-stone-200'
              }`}
            >
              {val > 0 ? `+${val}` : val}
            </div>
          </div>
        );
      })}
    </div>
    <div className="p-5 space-y-3">
      {history.length === 0 ? (
        <p className="text-sm text-stone-400 text-center py-8">Noch keine abgeschlossenen Runden.</p>
      ) : (
        history.map((item, idx) => (
          <div key={`${item.roundNumber}-${idx}`} className="p-3.5 rounded-xl bg-white/5 border border-white/10 space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-xs text-stone-400">
              <span className="font-mono-num">Runde {item.roundNumber}</span>
              <span className="truncate">{item.winnerLabel}</span>
            </div>
            <div className="text-sm font-semibold text-white">{item.contractLabel}</div>
            <p className="text-xs text-stone-300">{item.summaryText}</p>
            <div className="grid grid-cols-2 min-[420px]:grid-cols-4 gap-1 pt-1 text-xs font-mono-num">
              {seats.map((s) => {
                const d = item.pointDeltas[s.seat];
                return (
                  <div key={s.seat} className="truncate">
                    <span className="text-stone-400">{s.name.slice(0, 8)}: </span>
                    <span className={d > 0 ? 'text-emerald-300' : d < 0 ? 'text-rose-300' : 'text-stone-300'}>
                      {d > 0 ? `+${d}` : d}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        ))
      )}
    </div>
  </Modal>
);

interface RoundResultModalProps {
  result: RoundResult;
  roundNumber: number;
  mySeat: SeatIndex;
  seats: readonly PlayerSeatMeta[];
  scores: readonly [number, number, number, number];
  canTriggerNext: boolean;
  onNextRound: () => void;
  onLeave: () => void;
}

export const RoundResultModal: React.FC<RoundResultModalProps> = ({
  result,
  roundNumber,
  mySeat,
  seats,
  scores,
  canTriggerNext,
  onNextRound,
  onLeave,
}) => {
  const myDelta = result.pointDeltas[mySeat];
  const won = myDelta > 0;
  const declarerPct = Math.max(0, Math.min(100, (result.declarerPoints / 120) * 100));

  return (
    <Modal open dismissible={false} ariaLabel="Rundenabrechnung" size="md">
      <div className="p-5 sm:p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs text-stone-400 font-mono-num truncate">
              Runde {roundNumber} · {formatContractName(result.contract)}
            </div>
            <h2
              className={`font-display text-2xl font-bold mt-0.5 ${won ? 'text-brass-300' : 'text-stone-100'}`}
            >
              {won ? 'Runde gewonnen!' : 'Runde verloren'}
            </h2>
          </div>
          <div
            className={`px-3 py-1.5 rounded-xl font-mono-num text-base font-bold shrink-0 ${
              won ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
            }`}
          >
            {myDelta > 0 ? `+${myDelta}` : myDelta} Pkt
          </div>
        </div>

        <p className="text-sm text-stone-200">{result.summaryText}</p>

        {result.contract.type !== 'ramsch' && result.contract.type !== 'sie' && (
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs text-stone-300 font-mono-num">
              <span>Spielerpartei: {result.declarerPoints} Augen</span>
              <span>Gegner: {result.defenderPoints} Augen</span>
            </div>
            <div className="relative h-2.5 w-full rounded-full bg-black/40 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-brass-600 to-brass-400 transition-all"
                style={{width: `${declarerPct}%`}}
              />
              <div className="absolute inset-y-0 left-[25%] w-px bg-white/35" title="Schneider-Grenze (30)" />
            </div>
            <div className="flex justify-between text-[10px] text-stone-500 font-mono-num">
              <span>0</span>
              <span>30 (Schneider)</span>
              <span>61 nötig</span>
              <span>120</span>
            </div>
          </div>
        )}

        <div className="rounded-xl bg-black/25 border border-white/10 p-3 space-y-1.5 text-xs">
          {result.breakdown.map((item, idx) => (
            <div key={idx} className="flex justify-between gap-3 text-stone-300">
              <span className="truncate">{item.label}</span>
              <span className="font-mono-num text-stone-100 shrink-0">+{item.amount}</span>
            </div>
          ))}
          <div className="flex justify-between border-t border-white/10 pt-1.5 font-semibold text-brass-300">
            <span>Wert pro Gegner</span>
            <span className="font-mono-num">{result.perOpponentValue} Pkt</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {seats.map((seat) => {
            const delta = result.pointDeltas[seat.seat];
            const total = scores[seat.seat];
            const isMe = seat.seat === mySeat;
            return (
              <div
                key={seat.seat}
                className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border min-w-0 ${
                  isMe ? 'bg-brass-500/10 border-brass-400/35' : 'bg-white/5 border-white/10'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-white truncate">
                    {seat.name}
                    {seat.seat === result.declarerSeat ? ' (Sp)' : ''}
                    {seat.seat === result.partnerSeat ? ' (P)' : ''}
                  </div>
                  <div className="text-[11px] font-mono-num text-stone-400">
                    Konto: {total > 0 ? `+${total}` : total}
                  </div>
                </div>
                <span
                  className={`font-mono-num text-sm font-bold shrink-0 ${
                    delta > 0 ? 'text-emerald-300' : delta < 0 ? 'text-rose-300' : 'text-stone-300'
                  }`}
                >
                  {delta > 0 ? `+${delta}` : delta}
                </span>
              </div>
            );
          })}
        </div>

        <div className="flex items-center gap-3 pt-1">
          <button type="button" onClick={onLeave} className="btn-ghost whitespace-nowrap">
            Tisch verlassen
          </button>
          {canTriggerNext ? (
            <button type="button" onClick={onNextRound} className="btn-primary flex-1 whitespace-nowrap">
              <Trophy className="w-4 h-4" />
              Nächste Runde
            </button>
          ) : (
            <div className="flex-1 text-center text-xs text-stone-400 py-3">
              Warte auf Gastgeber für nächste Runde…
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
};

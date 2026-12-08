import React from 'react';
import {X, Trophy, History, Layers} from 'lucide-react';
import {BavarianCard} from '../cards/BavarianCard.tsx';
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

export const LastTrickModal: React.FC<LastTrickModalProps> = ({
  open,
  trick,
  seats,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Letzter Stich"
    >
      <div className="oak-panel w-full max-w-md rounded-2xl p-5 text-stone-100 shadow-2xl space-y-4">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <Layers className="w-5 h-5 text-amber-400" />
            <h2 className="font-display text-lg font-bold text-white">Letzter Stich</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Schließen"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-stone-300 hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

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
                  <div key={play.card.id} className="flex flex-col items-center gap-1.5">
                    <BavarianCard
                      card={play.card}
                      size="sm"
                      playable={false}
                      highlighted={isWinner}
                    />
                    <span
                      className={`text-xs truncate max-w-[74px] ${
                        isWinner ? 'text-amber-300 font-semibold' : 'text-stone-300'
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
              <span className="font-mono-num text-amber-300 font-semibold">
                {trick.points} Augen
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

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
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Spielverlauf"
    >
      <div className="oak-panel w-full sm:max-w-xl max-h-[85dvh] rounded-t-3xl sm:rounded-2xl flex flex-col overflow-hidden text-stone-100 shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div className="flex items-center gap-2">
            <History className="w-5 h-5 text-amber-400" />
            <h2 className="font-display text-lg font-bold text-white">Spielverlauf</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Schließen"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-stone-300 hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Current Standings */}
        <div className="grid grid-cols-4 gap-2 px-5 py-3 bg-black/25 border-b border-white/10">
          {seats.map((seat) => {
            const val = scores[seat.seat];
            return (
              <div key={seat.seat} className="text-center">
                <div className="text-xs text-stone-400 truncate">{seat.name}</div>
                <div
                  className={`font-mono-num text-base font-bold ${
                    val > 0
                      ? 'text-emerald-400'
                      : val < 0
                        ? 'text-rose-400'
                        : 'text-stone-200'
                  }`}
                >
                  {val > 0 ? `+${val}` : val}
                </div>
              </div>
            );
          })}
        </div>

        {/* Round Log */}
        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {history.length === 0 ? (
            <p className="text-sm text-stone-400 text-center py-8">
              Noch keine abgeschlossenen Runden.
            </p>
          ) : (
            history.map((item) => (
              <div
                key={item.roundNumber}
                className="p-3.5 rounded-xl bg-white/5 border border-white/10 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2 text-xs text-stone-400">
                  <span className="font-mono-num">Runde {item.roundNumber}</span>
                  <span>{item.winnerLabel}</span>
                </div>
                <div className="text-sm font-semibold text-white">
                  {item.contractLabel}
                </div>
                <p className="text-xs text-stone-300">{item.summaryText}</p>
                <div className="grid grid-cols-4 gap-1 pt-1 text-xs font-mono-num">
                  {seats.map((s) => {
                    const d = item.pointDeltas[s.seat];
                    return (
                      <div key={s.seat} className="truncate">
                        <span className="text-stone-400">{s.name.slice(0, 6)}: </span>
                        <span
                          className={
                            d > 0
                              ? 'text-emerald-400'
                              : d < 0
                                ? 'text-rose-400'
                                : 'text-stone-300'
                          }
                        >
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
      </div>
    </div>
  );
};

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

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Rundenabrechnung"
    >
      <div className="oak-panel w-full max-w-md rounded-2xl p-5 sm:p-6 text-stone-100 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-xs text-stone-400 font-mono-num">
              Runde {roundNumber} · {formatContractName(result.contract)}
            </div>
            <h2
              className={`font-display text-2xl font-bold mt-0.5 ${
                won ? 'text-amber-300' : 'text-stone-100'
              }`}
            >
              {won ? 'Runde gewonnen!' : 'Runde verloren'}
            </h2>
          </div>
          <div
            className={`px-3 py-1.5 rounded-xl font-mono-num text-base font-bold ${
              won ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
            }`}
          >
            {myDelta > 0 ? `+${myDelta}` : myDelta} Pkt
          </div>
        </div>

        <p className="text-sm text-stone-200">{result.summaryText}</p>

        {/* Eyes Bar (for non-Sie / non-Ramsch) */}
        {result.contract.type !== 'ramsch' && result.contract.type !== 'sie' && (
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs text-stone-300 font-mono-num">
              <span>Spielerpartei: {result.declarerPoints} Augen</span>
              <span>Gegner: {result.defenderPoints} Augen</span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-black/40 overflow-hidden flex">
              <div
                className="h-full bg-amber-500 transition-all"
                style={{width: `${(result.declarerPoints / 120) * 100}%`}}
              />
            </div>
          </div>
        )}

        {/* Tariff Breakdown */}
        <div className="rounded-xl bg-black/25 border border-white/10 p-3 space-y-1.5 text-xs">
          {result.breakdown.map((item, idx) => (
            <div key={idx} className="flex justify-between text-stone-300">
              <span>{item.label}</span>
              <span className="font-mono-num text-stone-100">+{item.amount}</span>
            </div>
          ))}
          <div className="flex justify-between border-t border-white/10 pt-1.5 font-semibold text-amber-300">
            <span>Wert pro Gegner</span>
            <span className="font-mono-num">{result.perOpponentValue} Pkt</span>
          </div>
        </div>

        {/* 4 Players Deltas & Total */}
        <div className="grid grid-cols-2 gap-2">
          {seats.map((seat) => {
            const delta = result.pointDeltas[seat.seat];
            const total = scores[seat.seat];
            const isMe = seat.seat === mySeat;
            return (
              <div
                key={seat.seat}
                className={`flex items-center justify-between px-3 py-2 rounded-xl border ${
                  isMe
                    ? 'bg-amber-500/10 border-amber-400/35'
                    : 'bg-white/5 border-white/10'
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
                    delta > 0 ? 'text-emerald-400' : delta < 0 ? 'text-rose-400' : 'text-stone-300'
                  }`}
                >
                  {delta > 0 ? `+${delta}` : delta}
                </span>
              </div>
            );
          })}
        </div>

        {/* Actions */}
        <div className="flex items-center gap-3 pt-1">
          <button
            type="button"
            onClick={onLeave}
            className="px-4 py-3 min-h-[44px] rounded-xl bg-white/10 text-sm font-medium text-stone-200 hover:bg-white/15 transition-colors whitespace-nowrap"
          >
            Tisch verlassen
          </button>
          {canTriggerNext ? (
            <button
              type="button"
              onClick={onNextRound}
              className="flex-1 px-5 py-3 min-h-[44px] rounded-xl bg-amber-600 text-sm font-semibold text-white hover:bg-amber-500 transition-colors flex items-center justify-center gap-2 whitespace-nowrap shadow-lg"
            >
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
    </div>
  );
};

import React, {useMemo, useState} from 'react';
import {AnimatePresence, motion} from 'motion/react';
import {
  ArrowLeft,
  BookOpen,
  Eye,
  EyeOff,
  History,
  Layers,
  Lightbulb,
  MessageSquare,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  BidOption,
  NON_HERZ_SUITS,
  SUIT_LABELS,
  SeatIndex,
  formatBidShort,
  formatContractName,
  isTrump,
  toPlayerView,
} from '../../engine/index.ts';
import {useGameStore} from '../../store/useGameStore.ts';
import {BavarianCard, CardBack, SuitIcon} from '../cards/BavarianCard.tsx';
import {RulesModal} from '../help/RulesModal.tsx';
import {HistoryModal, LastTrickModal, RoundResultModal} from './GameModals.tsx';

const QUICK_PHRASES = ['Gut gespielt!', 'Weiter geht’s!', 'Sauber!', 'Oha!'];

export const GameTable: React.FC = () => {
  const {
    mode,
    seats,
    mySeat,
    scores,
    roundHistory,
    gameState,
    remoteView,
    displayedTrick,
    dealBanner,
    redealBanner,
    soloSnapshots,
    soundEnabled,
    showEyesInSolo,
    hintCardId,
    hintBid,
    hintReason,
    quickBubbles,
    isHost,
    roomCode,
    connectionStatus,
    toggleSound,
    toggleShowEyes,
    dispatchHumanAction,
    undoLastHumanMove,
    requestHint,
    startNextSoloRound,
    leaveTable,
    sendQuickMessage,
    mpNextRoundHandler,
  } = useGameStore();

  const [showLastTrick, setShowLastTrick] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [showQuickChat, setShowQuickChat] = useState(false);
  const [bidTab, setBidTab] = useState<'main' | 'solo'>('main');

  const view = useMemo(() => {
    if (mode === 'solo' && gameState) {
      return toPlayerView(gameState, mySeat);
    }
    return remoteView;
  }, [mode, gameState, mySeat, remoteView]);

  if (!view) {
    return (
      <div className="min-h-dvh wirtshaus-felt flex items-center justify-center p-6 text-stone-200">
        <div className="oak-panel rounded-2xl p-6 text-center space-y-3 max-w-sm">
          <p className="text-base font-medium">Verbindung zum Spieltisch wird hergestellt…</p>
          <button
            type="button"
            onClick={leaveTable}
            className="px-4 py-2.5 min-h-[44px] rounded-xl bg-white/10 text-sm text-white hover:bg-white/15"
          >
            Zurück zur Lobby
          </button>
        </div>
      </div>
    );
  }

  // Relative positions around the table: 0=Bottom (Me), 1=Left, 2=Top, 3=Right
  const relSeat = (offset: 0 | 1 | 2 | 3): SeatIndex =>
    ((mySeat + offset) % 4) as SeatIndex;

  const leftSeat = relSeat(1);
  const topSeat = relSeat(2);
  const rightSeat = relSeat(3);

  const activeTrick = displayedTrick ?? view.currentTrick;
  const isMyTurn = view.currentTurn === mySeat && !displayedTrick && view.phase !== 'finished';
  const legalCardIds = new Set(view.legalCards.map((c) => c.id));

  // Solo live eyes count for human & partner
  const myTeamPoints = useMemo(() => {
    if (mode !== 'solo' || !showEyesInSolo) return null;
    let pts = 0;
    for (const t of view.completedTricks) {
      if (
        t.winner === mySeat ||
        (view.publicPartnerSeat !== null && t.winner === view.publicPartnerSeat)
      ) {
        pts += t.points;
      }
    }
    return pts;
  }, [mode, showEyesInSolo, view.completedTricks, mySeat, view.publicPartnerSeat]);

  const contractBanner = view.contract
    ? formatContractName(view.contract)
    : view.highestBid
      ? `Aktuell: ${formatBidShort(view.highestBid)}`
      : view.phase === 'knocking'
        ? 'Klopfen (erste 4 Karten)'
        : 'Ansage läuft';

  const knockCount = view.knockDecisions.filter((k) => k === true).length;

  const playForSeat = (seat: SeatIndex) =>
    activeTrick.plays.find((p) => p.seat === seat) ?? null;

  const handlePlayCard = (cardId: string) => {
    if (!isMyTurn || view.phase !== 'playing') return;
    if (!legalCardIds.has(cardId)) return;
    dispatchHumanAction({type: 'PLAY_CARD', seat: mySeat, cardId});
  };

  const renderSeatBadge = (seatIdx: SeatIndex, compact = false) => {
    const meta = seats[seatIdx];
    const isTurn = view.currentTurn === seatIdx && view.phase !== 'finished' && !displayedTrick;
    const isDealer = view.dealer === seatIdx;
    const isDeclarer = view.declarerSeat === seatIdx;
    const isPartner = view.publicPartnerSeat === seatIdx;
    const knocked = view.knockDecisions[seatIdx] === true;
    const score = scores[seatIdx];
    const bubble = quickBubbles[seatIdx];
    const cardCount = view.otherHandCounts[seatIdx];

    return (
      <div className="relative flex flex-col items-center gap-1">
        {bubble && (
          <motion.div
            initial={{opacity: 0, y: 6}}
            animate={{opacity: 1, y: 0}}
            exit={{opacity: 0}}
            className="absolute -top-9 z-30 px-2.5 py-1 rounded-lg bg-amber-500 text-stone-950 text-xs font-semibold whitespace-nowrap shadow-lg"
          >
            {bubble.text}
          </motion.div>
        )}

        <div
          className={[
            'px-2.5 py-1.5 rounded-xl backdrop-blur-md transition-colors border text-left',
            compact ? 'min-w-[88px] max-w-[116px]' : 'min-w-[118px] max-w-[160px]',
            isTurn
              ? 'bg-amber-950/85 border-amber-400 shadow-[0_0_14px_rgba(245,158,11,0.35)]'
              : 'bg-black/45 border-white/12',
          ].join(' ')}
        >
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-xs font-semibold text-white truncate">
              {meta?.name ?? `Spieler ${seatIdx + 1}`}
            </span>
            <span
              className={`font-mono-num text-xs font-bold shrink-0 ${
                score > 0 ? 'text-emerald-300' : score < 0 ? 'text-rose-300' : 'text-stone-300'
              }`}
            >
              {score > 0 ? `+${score}` : score}
            </span>
          </div>

          <div className="flex items-center gap-1.5 text-[10px] text-stone-300 mt-0.5 truncate">
            {isDealer && <span>Geber</span>}
            {isDeclarer && (
              <>
                {isDealer && <span aria-hidden="true">·</span>}
                <span className="text-amber-300 font-semibold">Spieler</span>
              </>
            )}
            {isPartner && (
              <>
                {(isDealer || isDeclarer) && <span aria-hidden="true">·</span>}
                <span className="text-emerald-300 font-semibold">Partner</span>
              </>
            )}
            {knocked && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-amber-200">Klopft</span>
              </>
            )}
            {!meta?.connected && !meta?.isBot && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-rose-300">Bot-Vertretung</span>
              </>
            )}
            {!isDealer && !isDeclarer && !isPartner && !knocked && (
              <span>{cardCount} Karten</span>
            )}
          </div>
        </div>

        {/* Mini card backs for top opponent on larger screens */}
        {seatIdx === topSeat && (
          <div className="hidden sm:flex items-center -space-x-6 mt-0.5">
            {Array.from({length: Math.min(cardCount, 8)}).map((_, idx) => (
              <CardBack key={idx} size="xs" className="scale-75 origin-top" />
            ))}
          </div>
        )}
      </div>
    );
  };

  const renderTrickSlot = (seatIdx: SeatIndex, slotClass: string) => {
    const play = playForSeat(seatIdx);
    const isTrickWinner = activeTrick.winner === seatIdx;
    return (
      <div className={`flex items-center justify-center ${slotClass}`}>
        <AnimatePresence mode="popLayout">
          {play ? (
            <motion.div
              key={play.card.id}
              initial={{opacity: 0, scale: 0.72, y: seatIdx === mySeat ? 28 : -16}}
              animate={{opacity: 1, scale: 1, y: 0}}
              exit={{opacity: 0, scale: 0.75}}
              transition={{duration: 0.18, ease: [0.16, 1, 0.3, 1]}}
              className="relative"
            >
              <BavarianCard
                card={play.card}
                size="sm"
                playable={false}
                highlighted={isTrickWinner}
              />
            </motion.div>
          ) : (
            <div className="w-12 h-16 sm:w-14 sm:h-20 rounded-lg border border-white/10 bg-black/15" />
          )}
        </AnimatePresence>
      </div>
    );
  };

  const renderBiddingControls = () => {
    const sauspiels = view.legalBids.filter(
      (b): b is Extract<BidOption, {type: 'sauspiel'}> => b.type === 'sauspiel',
    );
    const hasPass = view.legalBids.some((b) => b.type === 'pass');
    const soloOrSpecial = view.legalBids.filter(
      (b) => b.type !== 'pass' && b.type !== 'sauspiel',
    );

    const isHintMatch = (b: BidOption) =>
      hintBid !== null && JSON.stringify(hintBid) === JSON.stringify(b);

    return (
      <div className="oak-panel rounded-2xl p-3 sm:p-4 max-w-xl w-full mx-auto space-y-2.5 shadow-2xl">
        <div className="flex items-center justify-between gap-2">
          <div className="text-xs sm:text-sm font-semibold text-white">
            {view.highestBid
              ? `Überbieten (${formatBidShort(view.highestBid)} von ${seats[view.highestBidder!]?.name})`
              : 'Dein Spiel ansagen'}
          </div>
          <div className="flex items-center gap-1 p-0.5 rounded-lg bg-black/35">
            <button
              type="button"
              onClick={() => setBidTab('main')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap ${
                bidTab === 'main' ? 'bg-amber-600 text-white' : 'text-stone-300'
              }`}
            >
              Rufen & Weiter
            </button>
            <button
              type="button"
              onClick={() => setBidTab('solo')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap ${
                bidTab === 'solo' ? 'bg-amber-600 text-white' : 'text-stone-300'
              }`}
            >
              Wenz & Solo
            </button>
          </div>
        </div>

        {bidTab === 'main' ? (
          <div className="flex flex-wrap items-center gap-2">
            {hasPass && (
              <button
                type="button"
                onClick={() =>
                  dispatchHumanAction({type: 'BID', seat: mySeat, bid: {type: 'pass'}})
                }
                className={`px-4 py-2.5 min-h-[44px] rounded-xl text-sm font-semibold bg-white/10 hover:bg-white/15 text-stone-100 whitespace-nowrap ${
                  hintBid?.type === 'pass' ? 'ring-2 ring-amber-400' : ''
                }`}
              >
                Weiter
              </button>
            )}
            {NON_HERZ_SUITS.map((suit) => {
              const bid = sauspiels.find((b) => b.calledSuit === suit);
              return (
                <button
                  key={suit}
                  type="button"
                  disabled={!bid}
                  onClick={() =>
                    bid && dispatchHumanAction({type: 'BID', seat: mySeat, bid})
                  }
                  className={[
                    'flex items-center gap-1.5 px-3.5 py-2.5 min-h-[44px] rounded-xl text-sm font-semibold transition-colors whitespace-nowrap',
                    bid
                      ? 'bg-emerald-700 hover:bg-emerald-600 text-white'
                      : 'bg-white/5 text-stone-500 cursor-not-allowed',
                    bid && isHintMatch(bid) ? 'ring-2 ring-amber-400' : '',
                  ].join(' ')}
                >
                  <SuitIcon suit={suit} className="w-4 h-4" />
                  <span>{SUIT_LABELS[suit]}-Sau</span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2 max-h-36 overflow-y-auto">
            {soloOrSpecial.length === 0 ? (
              <span className="text-xs text-stone-400 py-2">
                Keine höhere Wenz- oder Solo-Ansage möglich.
              </span>
            ) : (
              soloOrSpecial.map((bid, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() =>
                    dispatchHumanAction({type: 'BID', seat: mySeat, bid})
                  }
                  className={`flex items-center gap-1.5 px-3 py-2.5 min-h-[44px] rounded-xl text-xs sm:text-sm font-semibold bg-amber-700/90 hover:bg-amber-600 text-white whitespace-nowrap ${
                    isHintMatch(bid) ? 'ring-2 ring-white' : ''
                  }`}
                >
                  {bid.type === 'farbsolo' && <SuitIcon suit={bid.suit} className="w-4 h-4" />}
                  <span>{formatBidShort(bid)}</span>
                </button>
              ))
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="h-dvh w-full wirtshaus-felt flex flex-col overflow-hidden select-none">
      {/* Compact Top Bar (<= 10% mobile height) */}
      <header className="pt-safe shrink-0 h-12 sm:h-14 px-3 sm:px-5 flex items-center justify-between gap-2 bg-black/35 border-b border-white/10 backdrop-blur-md z-20">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={leaveTable}
            aria-label="Zurück zur Lobby"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-stone-200 hover:bg-white/10 transition-colors shrink-0"
          >
            <ArrowLeft className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
          <div className="min-w-0">
            <div className="text-xs sm:text-sm font-semibold text-white truncate">
              {contractBanner}
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-stone-300 font-mono-num truncate">
              <span>Runde {view.roundNumber}</span>
              {knockCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-300">{knockCount}× geklopft</span>
                </>
              )}
              {view.kontraBy !== null && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-rose-300">Kontra</span>
                </>
              )}
              {view.reBy !== null && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-300">Re</span>
                </>
              )}
              {roomCode && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Raum {roomCode}</span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setShowLastTrick(true)}
            title="Letzter Stich"
            aria-label="Letzter Stich"
            className="min-h-[40px] min-w-[40px] sm:px-2.5 flex items-center justify-center gap-1.5 rounded-lg text-stone-200 hover:bg-white/10 text-xs font-medium whitespace-nowrap"
          >
            <Layers className="w-4 h-4" />
            <span className="hidden md:inline">Letzter Stich</span>
          </button>
          <button
            type="button"
            onClick={() => setShowHistory(true)}
            title="Spielverlauf"
            aria-label="Spielverlauf"
            className="min-h-[40px] min-w-[40px] sm:px-2.5 flex items-center justify-center gap-1.5 rounded-lg text-stone-200 hover:bg-white/10 text-xs font-medium whitespace-nowrap"
          >
            <History className="w-4 h-4" />
            <span className="hidden md:inline">Verlauf</span>
          </button>
          <button
            type="button"
            onClick={() => setShowRules(true)}
            title="Regeln & Kurztutorial"
            aria-label="Regeln"
            className="min-h-[40px] min-w-[40px] sm:px-2.5 flex items-center justify-center gap-1.5 rounded-lg text-stone-200 hover:bg-white/10 text-xs font-medium whitespace-nowrap"
          >
            <BookOpen className="w-4 h-4" />
            <span className="hidden md:inline">Regeln</span>
          </button>
          <button
            type="button"
            onClick={toggleSound}
            title={soundEnabled ? 'Ton ausschalten' : 'Ton einschalten'}
            aria-label={soundEnabled ? 'Ton ausschalten' : 'Ton einschalten'}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-stone-200 hover:bg-white/10"
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-stone-400" />}
          </button>
        </div>
      </header>

      {/* Main Wirtshaus Arena */}
      <main className="flex-1 min-h-0 flex flex-col justify-between px-2 sm:px-6 py-2 relative">
        {/* Top Opponent */}
        <div className="flex justify-center pt-0.5 z-10">
          {renderSeatBadge(topSeat)}
        </div>

        {/* Middle Row: Left Opponent — Center Trick — Right Opponent */}
        <div className="flex-1 min-h-0 flex items-center justify-between gap-1 sm:gap-4 max-w-5xl w-full mx-auto relative">
          <div className="shrink-0 z-10">{renderSeatBadge(leftSeat, true)}</div>

          {/* Center Trick Diamond */}
          <div className="flex-1 flex flex-col items-center justify-center relative min-h-[150px] sm:min-h-[210px]">
            <div className="grid grid-cols-3 grid-rows-3 gap-1 sm:gap-2 w-[176px] h-[156px] sm:w-[230px] sm:h-[210px] items-center justify-items-center">
              <div className="col-start-2 row-start-1">
                {renderTrickSlot(topSeat, '')}
              </div>
              <div className="col-start-1 row-start-2">
                {renderTrickSlot(leftSeat, '')}
              </div>
              <div className="col-start-2 row-start-2 flex items-center justify-center">
                {activeTrick.plays.length === 4 && activeTrick.winner !== null ? (
                  <div className="px-2 py-1 rounded-lg bg-amber-500/90 text-stone-950 text-[11px] font-bold font-mono-num shadow">
                    +{activeTrick.points}
                  </div>
                ) : (
                  <div className="w-2.5 h-2.5 rounded-full bg-amber-400/30" />
                )}
              </div>
              <div className="col-start-3 row-start-2">
                {renderTrickSlot(rightSeat, '')}
              </div>
              <div className="col-start-2 row-start-3">
                {renderTrickSlot(mySeat, '')}
              </div>
            </div>

            {/* Deal / Redeal / Connection Toast */}
            <AnimatePresence>
              {(dealBanner || redealBanner || (mode === 'multiplayer' && connectionStatus === 'connecting')) && (
                <motion.div
                  initial={{opacity: 0, y: 8}}
                  animate={{opacity: 1, y: 0}}
                  exit={{opacity: 0}}
                  className="absolute bottom-0 px-3.5 py-1.5 rounded-xl bg-black/75 border border-amber-400/30 text-xs font-medium text-amber-200 shadow-lg whitespace-nowrap"
                >
                  {redealBanner ?? dealBanner ?? 'Verbindung zum Raum wird aufgebaut…'}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className="shrink-0 z-10">{renderSeatBadge(rightSeat, true)}</div>
        </div>

        {/* Ergonomic Bottom Thumb Zone: Prompts + Learning Aids + Player Hand */}
        <div className="shrink-0 flex flex-col items-center gap-2 pb-safe z-20">
          {/* Hint Reason Banner */}
          {hintReason && (
            <div className="px-3 py-1.5 rounded-xl bg-amber-500/20 border border-amber-400/40 text-xs text-amber-100 text-center max-w-md">
              {hintReason}
            </div>
          )}

          {/* Phase Action Controls */}
          {isMyTurn && view.phase === 'knocking' && (
            <div className="oak-panel rounded-2xl px-4 py-3 flex flex-wrap items-center justify-center gap-3 shadow-xl">
              <span className="text-xs sm:text-sm font-medium text-stone-200">
                Mit diesen 4 Karten klopfen?
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    dispatchHumanAction({type: 'KNOCK', seat: mySeat, knock: false})
                  }
                  className="px-4 py-2.5 min-h-[44px] rounded-xl bg-white/10 hover:bg-white/15 text-sm font-semibold text-white whitespace-nowrap"
                >
                  Weiter
                </button>
                <button
                  type="button"
                  onClick={() =>
                    dispatchHumanAction({type: 'KNOCK', seat: mySeat, knock: true})
                  }
                  className="px-4 py-2.5 min-h-[44px] rounded-xl bg-amber-600 hover:bg-amber-500 text-sm font-semibold text-white whitespace-nowrap"
                >
                  Klopfen (×2)
                </button>
              </div>
            </div>
          )}

          {isMyTurn && view.phase === 'bidding' && renderBiddingControls()}

          {isMyTurn && view.phase === 'kontra' && (
            <div className="oak-panel rounded-2xl px-4 py-3 flex flex-wrap items-center justify-center gap-3 shadow-xl">
              <span className="text-xs sm:text-sm font-medium text-stone-200">
                {view.canKontra ? 'Kontra geben (×2)?' : 'Re auf Kontra geben (×2)?'}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    dispatchHumanAction({
                      type: view.canKontra ? 'KONTRA' : 'RE',
                      seat: mySeat,
                      call: false,
                    })
                  }
                  className="px-4 py-2.5 min-h-[44px] rounded-xl bg-white/10 hover:bg-white/15 text-sm font-semibold text-white whitespace-nowrap"
                >
                  Weiter
                </button>
                <button
                  type="button"
                  onClick={() =>
                    dispatchHumanAction({
                      type: view.canKontra ? 'KONTRA' : 'RE',
                      seat: mySeat,
                      call: true,
                    })
                  }
                  className="px-4 py-2.5 min-h-[44px] rounded-xl bg-rose-600 hover:bg-rose-500 text-sm font-semibold text-white whitespace-nowrap"
                >
                  {view.canKontra ? 'Kontra!' : 'Re!'}
                </button>
              </div>
            </div>
          )}

          {/* Status & Learning/Chat Strip */}
          <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
            <div
              className={`px-3 py-1 rounded-lg border ${
                isMyTurn
                  ? 'bg-amber-500/20 border-amber-400/50 text-amber-200 font-semibold'
                  : 'bg-black/35 border-white/10 text-stone-300'
              }`}
            >
              {isMyTurn
                ? view.phase === 'playing'
                  ? 'Du bist dran — Karte wählen'
                  : 'Du bist am Zug'
                : displayedTrick && activeTrick.winner !== null
                  ? `Stich an ${seats[activeTrick.winner]?.name ?? ''}`
                  : `Am Zug: ${seats[view.currentTurn]?.name ?? ''}`}
            </div>

            {mode === 'solo' && (
              <>
                <button
                  type="button"
                  onClick={requestHint}
                  disabled={!isMyTurn}
                  className="min-h-[36px] px-2.5 py-1 rounded-lg bg-black/40 border border-white/12 text-stone-200 hover:bg-white/10 disabled:opacity-40 flex items-center gap-1 whitespace-nowrap"
                >
                  <Lightbulb className="w-3.5 h-3.5 text-amber-300" />
                  <span>{view.phase === 'bidding' ? 'Spielvorschlag' : 'Tipp'}</span>
                </button>
                <button
                  type="button"
                  onClick={undoLastHumanMove}
                  disabled={soloSnapshots.length === 0}
                  className="min-h-[36px] px-2.5 py-1 rounded-lg bg-black/40 border border-white/12 text-stone-200 hover:bg-white/10 disabled:opacity-40 flex items-center gap-1 whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Zurück</span>
                </button>
                <button
                  type="button"
                  onClick={toggleShowEyes}
                  className="min-h-[36px] px-2.5 py-1 rounded-lg bg-black/40 border border-white/12 text-stone-200 hover:bg-white/10 flex items-center gap-1 font-mono-num whitespace-nowrap"
                >
                  {showEyesInSolo ? (
                    <>
                      <Eye className="w-3.5 h-3.5 text-emerald-300" />
                      <span>Augen: {myTeamPoints ?? 0}</span>
                    </>
                  ) : (
                    <>
                      <EyeOff className="w-3.5 h-3.5 text-stone-400" />
                      <span>Augen aus</span>
                    </>
                  )}
                </button>
              </>
            )}

            <div className="relative">
              <button
                type="button"
                onClick={() => setShowQuickChat((v) => !v)}
                className="min-h-[36px] px-2.5 py-1 rounded-lg bg-black/40 border border-white/12 text-stone-200 hover:bg-white/10 flex items-center gap-1 whitespace-nowrap"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>Spruch</span>
              </button>
              {showQuickChat && (
                <div className="absolute bottom-10 right-0 oak-panel rounded-xl p-1.5 flex flex-col gap-1 min-w-[140px] shadow-2xl z-30">
                  {QUICK_PHRASES.map((phrase) => (
                    <button
                      key={phrase}
                      type="button"
                      onClick={() => {
                        sendQuickMessage(phrase);
                        setShowQuickChat(false);
                      }}
                      className="px-3 py-2 text-left text-xs text-stone-100 hover:bg-white/10 rounded-lg whitespace-nowrap"
                    >
                      {phrase}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Human Player Hand Fan */}
          <div className="w-full flex items-end justify-center pt-1 pb-1">
            <div className="flex items-end justify-center">
              {view.myHand.map((card, idx) => {
                const isPlayingPhase = view.phase === 'playing';
                const canPlayThis =
                  isMyTurn && isPlayingPhase && legalCardIds.has(card.id);
                const isDimmed =
                  isMyTurn && isPlayingPhase && !legalCardIds.has(card.id);
                const isCardTrump = isTrump(card, view.contract);

                return (
                  <motion.div
                    key={card.id}
                    initial={{opacity: 0, y: 24}}
                    animate={{opacity: 1, y: 0}}
                    transition={{duration: 0.18, delay: idx * 0.025}}
                    className={
                      idx === 0
                        ? ''
                        : '-ml-[26px] sm:-ml-5 md:-ml-3 transition-all'
                    }
                    style={{zIndex: idx + 1}}
                  >
                    <BavarianCard
                      card={card}
                      size="md"
                      playable={canPlayThis || !isPlayingPhase}
                      disabled={isDimmed}
                      highlighted={hintCardId === card.id}
                      isTrumpCard={isCardTrump}
                      onClick={
                        isPlayingPhase && isMyTurn
                          ? () => handlePlayCard(card.id)
                          : undefined
                      }
                    />
                  </motion.div>
                );
              })}
            </div>
          </div>

          {/* Self Seat Footer */}
          <div className="flex items-center gap-3 text-xs text-stone-200">
            <span className="font-semibold text-white">
              {seats[mySeat]?.name ?? 'Du'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num text-amber-300 font-semibold">
              {scores[mySeat] > 0 ? `+${scores[mySeat]}` : scores[mySeat]} Punkte
            </span>
            {view.dealer === mySeat && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-stone-300">Geber</span>
              </>
            )}
            {view.declarerSeat === mySeat && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-amber-300 font-semibold">Spieler</span>
              </>
            )}
          </div>
        </div>
      </main>

      {/* Modals */}
      <LastTrickModal
        open={showLastTrick}
        trick={view.lastTrick}
        seats={seats}
        onClose={() => setShowLastTrick(false)}
      />

      <HistoryModal
        open={showHistory}
        history={roundHistory}
        scores={scores}
        seats={seats}
        onClose={() => setShowHistory(false)}
      />

      <RulesModal open={showRules} onClose={() => setShowRules(false)} />

      {view.phase === 'finished' && view.result && !displayedTrick && (
        <RoundResultModal
          result={view.result}
          roundNumber={view.roundNumber}
          mySeat={mySeat}
          seats={seats}
          scores={scores}
          canTriggerNext={mode === 'solo' || isHost}
          onNextRound={() => {
            if (mode === 'solo') {
              startNextSoloRound();
            } else if (mpNextRoundHandler) {
              mpNextRoundHandler();
            }
          }}
          onLeave={leaveTable}
        />
      )}
    </div>
  );
};

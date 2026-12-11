import React, {useEffect, useMemo, useState} from 'react';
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
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  BidOption,
  NON_HERZ_SUITS,
  SUIT_LABELS,
  SeatIndex,
  formatBidShort,
  formatContractName,
  getBidClassRank,
  isTrump,
  toPlayerView,
} from '../../engine/index.ts';
import {useGameStore} from '../../store/useGameStore.ts';
import {BavarianCard, CardBack, SuitIcon} from '../cards/BavarianCard.tsx';
import {RulesModal} from '../help/RulesModal.tsx';
import {HistoryModal, LastTrickModal, RoundResultModal} from './GameModals.tsx';

const QUICK_PHRASES = ['Gut gespielt!', 'Weiter geht’s!', 'Sauber!', 'Oha!'];

const AVATAR_CLASSES = [
  'bg-brass-600/25 text-brass-200 border-brass-400/40',
  'bg-emerald-500/20 text-emerald-200 border-emerald-400/30',
  'bg-sky-500/20 text-sky-200 border-sky-400/30',
  'bg-rose-500/20 text-rose-200 border-rose-400/30',
];

function bidValueLabel(bid: BidOption, tariff: {sauspielBase: number; soloBase: number}): string {
  if (bid.type === 'pass') return '';
  if (bid.type === 'sauspiel') return `${tariff.sauspielBase} Pkt`;
  if (bid.type === 'sie') return `${tariff.soloBase * 4} Pkt`;
  return bid.tout ? `${tariff.soloBase * 2} Pkt` : `${tariff.soloBase} Pkt`;
}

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
    clearHint,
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
    if (mode === 'solo' && gameState) return toPlayerView(gameState, mySeat);
    return remoteView;
  }, [mode, gameState, mySeat, remoteView]);

  // Tricks won per seat (also shown as pips in the seat badges).
  const tricksWon = useMemo(() => {
    const won: [number, number, number, number] = [0, 0, 0, 0];
    if (view) {
      for (const trick of view.completedTricks) {
        if (trick.winner !== null) won[trick.winner]++;
      }
    }
    return won;
  }, [view]);

  // Solo live eyes: only eyes that are certainly mine (own tricks plus the
  // public partner once revealed). Never guesses at the hidden partner.
  const myTeamPoints = useMemo(() => {
    if (!view || mode !== 'solo' || !showEyesInSolo) return null;
    let pts = 0;
    for (const t of view.completedTricks) {
      if (t.winner === mySeat || (view.publicPartnerSeat !== null && t.winner === view.publicPartnerSeat)) {
        pts += t.points;
      }
    }
    return pts;
  }, [mode, showEyesInSolo, view, mySeat]);

  useEffect(() => {
    if (!showQuickChat) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowQuickChat(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [showQuickChat]);

  if (!view) {
    return (
      <div className="min-h-dvh wirtshaus-felt flex items-center justify-center p-6 text-stone-200">
        <div className="oak-panel rounded-3xl p-6 text-center space-y-4 max-w-sm">
          <p className="text-base font-medium">Verbindung zum Spieltisch wird hergestellt…</p>
          <button type="button" onClick={leaveTable} className="btn-ghost">
            Zurück zur Lobby
          </button>
        </div>
      </div>
    );
  }

  const relSeat = (offset: 0 | 1 | 2 | 3): SeatIndex => ((mySeat + offset) % 4) as SeatIndex;
  const leftSeat = relSeat(1);
  const topSeat = relSeat(2);
  const rightSeat = relSeat(3);

  const activeTrick = displayedTrick ?? view.currentTrick;
  const isMyTurn = view.currentTurn === mySeat && !displayedTrick && view.phase !== 'finished';
  const myTurnName = seats[view.currentTurn]?.name ?? '';
  const legalCardIds = new Set(view.legalCards.map((c) => c.id));

  const contractBanner = view.contract
    ? formatContractName(view.contract)
    : view.highestBid
      ? `Aktuell: ${formatBidShort(view.highestBid)}`
      : view.phase === 'knocking'
        ? 'Klopfen (erste 4 Karten)'
        : 'Ansage läuft';

  const knockCount = view.knockDecisions.filter((k) => k === true).length;
  const playForSeat = (seat: SeatIndex) => activeTrick.plays.find((p) => p.seat === seat) ?? null;

  const handlePlayCard = (cardId: string) => {
    if (!isMyTurn || view.phase !== 'playing') return;
    if (!legalCardIds.has(cardId)) return;
    dispatchHumanAction({type: 'PLAY_CARD', seat: mySeat, cardId});
  };

  // Why is only a subset of my hand playable right now? (Farb-/Trumpfzwang, Ruf-Sau)
  const legalRestrictionHint = ((): string | null => {
    if (!isMyTurn || view.phase !== 'playing' || view.myHand.length <= 1) return null;
    if (view.legalCards.length === 0 || view.legalCards.length >= view.myHand.length) return null;
    const trick = view.currentTrick;
    if (trick.plays.length === 0) return 'Ruf-Sau-Regel schränkt dein Ausspiel ein.';
    const contract = view.contract;
    if (!contract) return null;
    const leadCard = trick.plays[0].card;
    const calledSuit = contract.type === 'sauspiel' ? contract.calledSuit : null;
    const holdsLockedAce =
      calledSuit !== null &&
      !view.calledAcePlayed &&
      !view.calledAceEscaped &&
      view.myHand.some((c) => c.suit === calledSuit && c.rank === 'sau');
    let reason = 'Nur diese Karte ist erlaubt';
    if (calledSuit && holdsLockedAce && !isTrump(leadCard, contract) && leadCard.suit === calledSuit) {
      reason = 'Die gerufene Sau muss zugegeben werden';
    } else if (isTrump(leadCard, contract)) {
      reason = 'Trumpfzwang — Trumpf muss folgen';
    } else if (view.myHand.some((c) => c.suit === leadCard.suit && !isTrump(c, contract))) {
      reason = 'Farbzwang — Ledfarbe muss bedient werden';
    } else if (holdsLockedAce) {
      reason = 'Ruf-Sau darf nicht geschmiert werden';
    }
    return `${reason} (${view.legalCards.length} von ${view.myHand.length} Karten)`;
  })();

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
    const won = tricksWon[seatIdx];
    const isSelf = seatIdx === mySeat;
    const initial = (meta?.name?.trim().charAt(0) ?? '?').toUpperCase();

    // Mini card backs for every opponent (also on small phones), scaled to fit.
    const backCount = Math.min(cardCount, 8);
    const backScale = compact ? 0.34 : 0.5;
    const backStep = compact ? 9 : 13;
    const backHeight = compact ? 24 : 34;
    const backWidth = backCount > 0 ? Math.round(backStep * (backCount - 1) + 44 * backScale) : 0;

    return (
      <div className="relative flex flex-col items-center gap-1">
        {bubble && (
          <div className="absolute -top-9 z-40 px-2.5 py-1 rounded-lg bg-brass-500 text-stone-950 text-xs font-semibold whitespace-nowrap shadow-lg">
            {bubble.text}
          </div>
        )}

        <div
          title={meta?.name}
          className={[
            'rounded-2xl backdrop-blur-md border transition-all',
            compact ? 'w-[80px] sm:w-[128px] px-1.5 sm:px-2.5 py-1.5' : 'min-w-[148px] max-w-[200px] px-3 py-2',
            isTurn
              ? 'turn-live bg-brass-700/40 border-brass-400/80 shadow-[0_0_16px_rgba(245,192,78,0.3)]'
              : 'bg-black/50 border-white/15',
          ].join(' ')}
        >
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              aria-hidden="true"
              className={`flex items-center justify-center rounded-full border font-display font-bold shrink-0 ${
                compact ? 'w-6 h-6 text-[11px]' : 'w-8 h-8 text-sm'
              } ${AVATAR_CLASSES[seatIdx]}`}
            >
              {initial}
            </span>
            <span className={`font-semibold text-white truncate ${compact ? 'text-[11px] sm:text-xs' : 'text-sm'}`}>
              {meta?.name ?? `Spieler ${seatIdx + 1}`}
            </span>
            <span
              className={`ml-auto font-mono-num font-bold shrink-0 ${compact ? 'text-[11px] sm:text-xs' : 'text-sm'} ${
                score > 0 ? 'text-emerald-300' : score < 0 ? 'text-rose-300' : 'text-stone-300'
              }`}
            >
              {score > 0 ? `+${score}` : score}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1 mt-1">
            {isDealer && <span className="chip">Geber</span>}
            {isDeclarer && <span className="chip !text-brass-200 !border-brass-400/40">Spieler</span>}
            {isPartner && <span className="chip !text-emerald-200 !border-emerald-400/30">Partner</span>}
            {knocked && <span className="chip !text-brass-200">Klopft</span>}
            {meta && !meta.connected && !meta.isBot && (
              <span className="chip !text-rose-200 !border-rose-400/40">Bot-Vertretung</span>
            )}
            {isTurn && <span className="chip !text-brass-200 !border-brass-400/50">am Zug</span>}
          </div>

          {!isSelf && (
            <div className={`font-mono-num text-stone-400 mt-1 ${compact ? 'text-[9px] sm:text-[10px]' : 'text-[11px]'}`}>
              {cardCount} Karten · {won} {won === 1 ? 'Stich' : 'Stiche'}
            </div>
          )}
        </div>

        {!isSelf && backCount > 0 && (
          <div aria-hidden="true" className="relative" style={{width: backWidth, height: backHeight}}>
            {Array.from({length: backCount}).map((_, i) => (
              <div
                key={i}
                className="absolute top-0 origin-top-left"
                style={{left: i * backStep, transform: `scale(${backScale})`, zIndex: i + 1}}
              >
                <CardBack size="xs" />
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  const renderTrickSlot = (seatIdx: SeatIndex, positionClass: string) => {
    const play = playForSeat(seatIdx);
    const isTrickWinner = activeTrick.winner === seatIdx && activeTrick.plays.length === 4;
    return (
      <div className={`absolute ${positionClass} z-10`}>
        <AnimatePresence mode="popLayout">
          {play ? (
            <motion.div
              key={play.card.id}
              initial={{opacity: 0, scale: 0.72, y: seatIdx === mySeat ? 26 : -14}}
              animate={{opacity: 1, scale: 1, y: 0}}
              exit={{opacity: 0, scale: 0.75}}
              transition={{duration: 0.18, ease: [0.16, 1, 0.3, 1]}}
            >
              <BavarianCard card={play.card} size="sm" playable={false} highlighted={isTrickWinner} />
            </motion.div>
          ) : (
            <div className="w-14 h-20 sm:w-16 sm:h-24 rounded-lg border border-dashed border-white/12 bg-white/[0.03]" />
          )}
        </AnimatePresence>
      </div>
    );
  };

  const bidValue = (bid: BidOption) => bidValueLabel(bid, view.tariff);

  const renderBiddingControls = () => {
    const sauspiels = view.legalBids.filter(
      (b): b is Extract<BidOption, {type: 'sauspiel'}> => b.type === 'sauspiel',
    );
    const hasPass = view.legalBids.some((b) => b.type === 'pass');
    const soloOrSpecial = view.legalBids
      .filter((b) => b.type !== 'pass' && b.type !== 'sauspiel')
      .sort((a, b) => getBidClassRank(b) - getBidClassRank(a));

    const isHintMatch = (b: BidOption) =>
      hintBid !== null && JSON.stringify(hintBid) === JSON.stringify(b);

    const passButton = (extraClass = '') => (
      <button
        type="button"
        onClick={() => dispatchHumanAction({type: 'BID', seat: mySeat, bid: {type: 'pass'}})}
        className={`btn-ghost whitespace-nowrap ${hintBid?.type === 'pass' ? '!ring-2 !ring-brass-400' : ''} ${extraClass}`}
      >
        Weiter
      </button>
    );

    const bidButton = (bid: BidOption) => {
      const isSie = bid.type === 'sie';
      return (
        <button
          key={formatBidShort(bid)}
          type="button"
          onClick={() => dispatchHumanAction({type: 'BID', seat: mySeat, bid})}
          className={[
            'inline-flex items-center gap-1.5 px-3 py-2.5 min-h-[44px] rounded-xl text-xs sm:text-sm font-semibold text-white whitespace-nowrap transition-all active:scale-[0.98]',
            isSie
              ? 'bg-gradient-to-b from-brass-500 to-brass-700 border border-brass-200/50 shadow-[0_6px_18px_rgba(245,192,78,0.35)]'
              : 'bg-brass-700/90 hover:bg-brass-600 border border-brass-400/25',
            isHintMatch(bid) ? 'ring-2 ring-white' : '',
          ].join(' ')}
        >
          {isSie && <Trophy className="w-4 h-4 shrink-0" />}
          {bid.type === 'farbsolo' && <SuitIcon suit={bid.suit} className="w-4 h-4 shrink-0" />}
          <span>{formatBidShort(bid)}</span>
          <span className="font-mono-num text-[10px] opacity-75 shrink-0">{bidValue(bid)}</span>
        </button>
      );
    };

    return (
      <div className="oak-panel rounded-3xl p-3 sm:p-4 max-w-xl w-full mx-auto space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs sm:text-sm font-semibold text-white truncate">
              {view.highestBid
                ? `Überbieten (${formatBidShort(view.highestBid)} von ${seats[view.highestBidder!]?.name})`
                : 'Dein Spiel ansagen'}
            </div>
            <div className="text-[11px] text-stone-400 truncate">
              {soloOrSpecial.length > 0
                ? `${soloOrSpecial.length} höhere Ansage${soloOrSpecial.length === 1 ? '' : 'n'} möglich`
                : 'Nur Rufen oder Weiter möglich'}
            </div>
          </div>
          <div className="flex items-center gap-1 p-0.5 rounded-lg bg-black/35 shrink-0" role="tablist" aria-label="Ansagen auswählen">
            <button
              type="button"
              role="tab"
              aria-selected={bidTab === 'main'}
              onClick={() => setBidTab('main')}
              className={`px-2.5 py-1.5 min-h-[36px] text-xs font-medium rounded-md whitespace-nowrap ${
                bidTab === 'main' ? 'bg-brass-600 text-white' : 'text-stone-300'
              }`}
            >
              Rufen &amp; Weiter
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={bidTab === 'solo'}
              onClick={() => setBidTab('solo')}
              className={`px-2.5 py-1.5 min-h-[36px] text-xs font-medium rounded-md whitespace-nowrap ${
                bidTab === 'solo' ? 'bg-brass-600 text-white' : 'text-stone-300'
              }`}
            >
              Wenz &amp; Solo
            </button>
          </div>
        </div>

        {bidTab === 'main' ? (
          <div className="flex flex-wrap items-center gap-2">
            {hasPass && passButton()}
            {NON_HERZ_SUITS.map((suit) => {
              const bid = sauspiels.find((b) => b.calledSuit === suit);
              return (
                <button
                  key={suit}
                  type="button"
                  disabled={!bid}
                  title={bid ? undefined : 'Nicht möglich (Sau auf der Hand, keine Karte der Farbe oder schon überboten)'}
                  onClick={() => bid && dispatchHumanAction({type: 'BID', seat: mySeat, bid})}
                  className={[
                    'inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-[44px] rounded-xl text-sm font-semibold transition-all whitespace-nowrap active:scale-[0.98]',
                    bid
                      ? 'bg-felt-700 hover:bg-felt-600 text-white border border-emerald-300/25'
                      : 'bg-white/5 text-stone-500 cursor-not-allowed border border-white/5',
                    bid && isHintMatch(bid) ? 'ring-2 ring-brass-400' : '',
                  ].join(' ')}
                >
                  <SuitIcon suit={suit} className="w-4 h-4 shrink-0" />
                  <span>{SUIT_LABELS[suit]}-Sau</span>
                  {bid && <span className="font-mono-num text-[10px] opacity-75">{bidValue(bid)}</span>}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 max-h-40 overflow-y-auto tabular-scroll pr-0.5">
              {soloOrSpecial.length === 0 ? (
                <span className="text-xs text-stone-400 py-2">
                  Keine höhere Wenz- oder Solo-Ansage möglich.
                </span>
              ) : (
                soloOrSpecial.map((bid) => bidButton(bid))
              )}
            </div>
            {hasPass && (
              <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-2">
                <span className="text-[11px] text-stone-400">Kein Spiel gefunden?</span>
                {passButton()}
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  const firstNonTrumpIdx = view.myHand.findIndex((c) => !isTrump(c, view.contract));
  const statusText = isMyTurn
    ? view.phase === 'playing'
      ? 'Du bist dran — Karte wählen'
      : 'Du bist am Zug'
    : displayedTrick && activeTrick.winner !== null
      ? `Stich an ${seats[activeTrick.winner]?.name ?? ''}`
      : `Am Zug: ${myTurnName}`;

  return (
    <div className="h-dvh w-full wirtshaus-felt flex flex-col overflow-hidden select-none">
      <header className="pt-safe shrink-0 min-h-12 px-2 sm:px-4 py-1.5 flex items-center justify-between gap-2 bg-black/35 border-b border-white/10 backdrop-blur-md z-30">
        <div className="flex items-center gap-1.5 min-w-0">
          <button
            type="button"
            onClick={leaveTable}
            aria-label="Zurück zur Lobby"
            title="Tisch verlassen"
            className="icon-btn shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <div className="text-xs sm:text-sm font-semibold text-white truncate" title={contractBanner}>
              {contractBanner}
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-stone-300 font-mono-num truncate">
              <span>Runde {view.roundNumber}</span>
              {knockCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-brass-300">{knockCount}× geklopft</span>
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
                  <span className="text-brass-300">Re</span>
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

        <div className="flex items-center gap-0.5 shrink-0">
          <button type="button" onClick={() => setShowLastTrick(true)} title="Letzter Stich" aria-label="Letzter Stich" className="icon-btn">
            <Layers className="w-4 h-4" />
          </button>
          <button type="button" onClick={() => setShowHistory(true)} title="Spielverlauf" aria-label="Spielverlauf" className="icon-btn">
            <History className="w-4 h-4" />
          </button>
          <button type="button" onClick={() => setShowRules(true)} title="Regeln & Kurztutorial" aria-label="Regeln" className="icon-btn">
            <BookOpen className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={toggleSound}
            title={soundEnabled ? 'Ton ausschalten' : 'Ton einschalten'}
            aria-label={soundEnabled ? 'Ton ausschalten' : 'Ton einschalten'}
            className="icon-btn"
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-stone-400" />}
          </button>
        </div>
      </header>

      <main className="flex-1 min-h-0 flex flex-col px-2 sm:px-6 py-1.5 relative">
        <div className="flex justify-center z-10 shrink-0 compact-height-scale-sm origin-top">{renderSeatBadge(topSeat)}</div>

        <div className="flex-1 min-h-0 flex items-center justify-between gap-1 sm:gap-4 max-w-5xl w-full mx-auto relative">
          <div className="shrink-0 z-10 self-center compact-height-scale">{renderSeatBadge(leftSeat, true)}</div>

          <div className="flex-1 min-w-0 flex items-center justify-center relative">
            <div className="relative felt-oval compact-height-scale-sm rounded-[48%] w-[176px] h-[172px] sm:w-[236px] sm:h-[224px]">
              {renderTrickSlot(topSeat, 'top-1 left-1/2 -translate-x-1/2')}
              {renderTrickSlot(leftSeat, 'left-1 top-1/2 -translate-y-1/2')}
              {renderTrickSlot(rightSeat, 'right-1 top-1/2 -translate-y-1/2')}
              {renderTrickSlot(mySeat, 'bottom-1 left-1/2 -translate-x-1/2')}
              <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-0">
                {activeTrick.plays.length === 4 && activeTrick.winner !== null ? (
                  <div className="px-2.5 py-1 rounded-full bg-brass-500 text-stone-950 text-[11px] font-bold font-mono-num shadow-lg whitespace-nowrap">
                    +{activeTrick.points}
                  </div>
                ) : (
                  <div className="px-2 py-0.5 rounded-full bg-black/30 border border-white/10 text-[10px] font-mono-num text-stone-300 whitespace-nowrap">
                    Stich {Math.min(view.completedTricks.length + 1, 8)}/8
                  </div>
                )}
              </div>
            </div>

            <AnimatePresence>
              {(dealBanner || redealBanner || (mode === 'multiplayer' && connectionStatus === 'connecting')) && (
                <motion.div
                  initial={{opacity: 0, y: 8}}
                  animate={{opacity: 1, y: 0}}
                  exit={{opacity: 0}}
                  className="absolute -bottom-2 left-1/2 -translate-x-1/2 px-3.5 py-1.5 rounded-xl bg-black/80 border border-brass-400/30 text-xs font-medium text-brass-200 shadow-lg whitespace-nowrap z-20"
                >
                  {redealBanner ?? dealBanner ?? 'Verbindung zum Raum wird aufgebaut…'}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className="shrink-0 z-10 self-center compact-height-scale">{renderSeatBadge(rightSeat, true)}</div>
        </div>

        <div className="shrink-0 flex flex-col items-center gap-1.5 pb-safe z-20">
          {hintReason && (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-brass-500/15 border border-brass-400/40 text-xs text-brass-200 text-center max-w-md">
              <span>{hintReason}</span>
              <button type="button" onClick={clearHint} aria-label="Tipp schließen" className="shrink-0 text-brass-300 hover:text-white">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {isMyTurn && view.phase === 'knocking' && (
            <div className="oak-panel rounded-3xl px-4 py-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 shadow-xl max-w-xl w-full mx-auto">
              <span className="text-xs sm:text-sm font-medium text-stone-200 text-center">
                Mit diesen 4 Karten klopfen?
                <span className="block text-[11px] text-stone-400 font-normal">Klopfen verdoppelt den Spielwert.</span>
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => dispatchHumanAction({type: 'KNOCK', seat: mySeat, knock: false})}
                  className="btn-ghost whitespace-nowrap"
                >
                  Weiter
                </button>
                <button
                  type="button"
                  onClick={() => dispatchHumanAction({type: 'KNOCK', seat: mySeat, knock: true})}
                  className="btn-primary whitespace-nowrap"
                >
                  Klopfen (×2)
                </button>
              </div>
            </div>
          )}

          {isMyTurn && view.phase === 'bidding' && renderBiddingControls()}

          {isMyTurn && view.phase === 'kontra' && (
            <div className="oak-panel rounded-3xl px-4 py-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 shadow-xl max-w-xl w-full mx-auto">
              <span className="text-xs sm:text-sm font-medium text-stone-200 text-center">
                {view.canKontra ? 'Kontra geben (×2)?' : 'Re auf Kontra geben (×2)?'}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    dispatchHumanAction({type: view.canKontra ? 'KONTRA' : 'RE', seat: mySeat, call: false})
                  }
                  className="btn-ghost whitespace-nowrap"
                >
                  Weiter
                </button>
                <button
                  type="button"
                  onClick={() =>
                    dispatchHumanAction({type: view.canKontra ? 'KONTRA' : 'RE', seat: mySeat, call: true})
                  }
                  className="btn-danger whitespace-nowrap"
                >
                  {view.canKontra ? 'Kontra!' : 'Re!'}
                </button>
              </div>
            </div>
          )}

          {legalRestrictionHint && (
            <div className="px-3 py-1 rounded-lg bg-black/45 border border-white/12 text-[11px] text-stone-200 text-center max-w-md">
              {legalRestrictionHint}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-1.5 text-xs">
            <div
              aria-live="polite"
              className={`px-3 py-1.5 min-h-[32px] inline-flex items-center rounded-lg border whitespace-nowrap ${
                isMyTurn
                  ? 'turn-live bg-brass-500/20 border-brass-400/60 text-brass-200 font-semibold'
                  : 'bg-black/40 border-white/12 text-stone-300'
              }`}
            >
              {statusText}
            </div>

            {mode === 'solo' && (
              <>
                <button
                  type="button"
                  onClick={requestHint}
                  disabled={!isMyTurn}
                  className="btn-ghost !min-h-[32px] !px-2.5 !text-xs disabled:opacity-40"
                >
                  <Lightbulb className="w-3.5 h-3.5 text-brass-300" />
                  <span>{view.phase === 'bidding' ? 'Spielvorschlag' : 'Tipp'}</span>
                </button>
                <button
                  type="button"
                  onClick={undoLastHumanMove}
                  disabled={soloSnapshots.length === 0 || view.phase === 'finished'}
                  title={view.phase === 'finished' ? 'Nach der Abrechnung nicht mehr möglich' : 'Letzten Zug zurücknehmen'}
                  className="btn-ghost !min-h-[32px] !px-2.5 !text-xs disabled:opacity-40"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Zurück</span>
                </button>
                <button
                  type="button"
                  onClick={toggleShowEyes}
                  title="Nur sicher bekannte Augen (eigene Stiche + bekannter Partner)"
                  className="btn-ghost !min-h-[32px] !px-2.5 !text-xs font-mono-num"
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
                aria-expanded={showQuickChat}
                className="btn-ghost !min-h-[32px] !px-2.5 !text-xs"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>Spruch</span>
              </button>
              {showQuickChat && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setShowQuickChat(false)} aria-hidden="true" />
                  <div className="absolute bottom-10 right-0 oak-panel rounded-2xl p-1.5 flex flex-col gap-1 min-w-[150px] shadow-2xl z-40">
                    {QUICK_PHRASES.map((phrase) => (
                      <button
                        key={phrase}
                        type="button"
                        onClick={() => {
                          sendQuickMessage(phrase);
                          setShowQuickChat(false);
                        }}
                        className="px-3 py-2.5 min-h-[40px] text-left text-xs text-stone-100 hover:bg-white/10 rounded-lg whitespace-nowrap"
                      >
                        {phrase}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>

          <div className="w-full flex items-end justify-center pt-1 px-1">
            <div className="flex items-end justify-center max-w-full compact-height-scale origin-bottom">
              {view.myHand.map((card, idx) => {
                const isPlayingPhase = view.phase === 'playing';
                const canPlayThis = isMyTurn && isPlayingPhase && legalCardIds.has(card.id);
                const isLocked = isMyTurn && isPlayingPhase && !legalCardIds.has(card.id);
                const isCardTrump = isTrump(card, view.contract);
                return (
                  <React.Fragment key={card.id}>
                    {idx === firstNonTrumpIdx && idx > 0 && (
                      <div aria-hidden="true" className="w-2.5 sm:w-4 shrink-0 self-stretch flex items-end justify-center pb-2">
                        <div className="w-px h-10 bg-gradient-to-t from-transparent via-brass-400/50 to-transparent" />
                      </div>
                    )}
                    <motion.div
                      initial={{opacity: 0, y: 24}}
                      animate={{opacity: 1, y: 0}}
                      transition={{duration: 0.18, delay: idx * 0.025}}
                      className={idx === 0 ? 'shrink-0' : 'shrink-0 -ml-[24px] sm:-ml-5 md:-ml-3'}
                      style={{zIndex: idx + 1}}
                    >
                      <BavarianCard
                        card={card}
                        size="md"
                        playable={canPlayThis}
                        disabled={isLocked}
                        highlighted={hintCardId === card.id}
                        isTrumpCard={isCardTrump}
                        showPoints
                        onClick={canPlayThis ? () => handlePlayCard(card.id) : undefined}
                      />
                    </motion.div>
                  </React.Fragment>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-xs text-stone-200 pb-0.5">
            <span className="font-semibold text-white">{seats[mySeat]?.name ?? 'Du'}</span>
            <span className="font-mono-num text-brass-300 font-semibold">
              {scores[mySeat] > 0 ? `+${scores[mySeat]}` : scores[mySeat]} Punkte
            </span>
            <span className="font-mono-num text-stone-400">{tricksWon[mySeat]} Stiche</span>
            {view.dealer === mySeat && <span className="chip">Geber</span>}
            {view.declarerSeat === mySeat && <span className="chip !text-brass-200 !border-brass-400/40">Spieler</span>}
            {view.publicPartnerSeat === mySeat && (
              <span className="chip !text-emerald-200 !border-emerald-400/30">Partner</span>
            )}
            {view.knockDecisions[mySeat] === true && <span className="chip !text-brass-200">Klopft</span>}
          </div>
        </div>
      </main>

      <LastTrickModal open={showLastTrick} trick={view.lastTrick} seats={seats} onClose={() => setShowLastTrick(false)} />
      <HistoryModal open={showHistory} history={roundHistory} scores={scores} seats={seats} onClose={() => setShowHistory(false)} />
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
            if (mode === 'solo') startNextSoloRound();
            else if (mpNextRoundHandler) mpNextRoundHandler();
          }}
          onLeave={leaveTable}
        />
      )}
    </div>
  );
};

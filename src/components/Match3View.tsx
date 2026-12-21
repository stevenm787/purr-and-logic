import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  areAdjacent,
  countRemainingCushions,
  createBoard,
  createSeededRng,
  hasValidMoves,
  resolveSwap,
  shuffleBoard,
} from '../engines/match3';
import { CatAvatar } from '../assets/cats/CatAvatar';
import { soundEngine } from '../assets/audio/soundEngine';
import { t, type TranslationKey } from '../i18n';
import type {
  CatBreed,
  CatTile,
  Coord,
  Locale,
  Match3LevelConfig,
} from '../types/game';

interface Match3ViewProps {
  config: Match3LevelConfig;
  locale: Locale;
  hasZenStartBonus: boolean;
  soundEnabled: boolean;
  onConsumeZenBonus: () => void;
  onToggleSound: () => void;
  onToggleLocale: () => void;
  onBackHome: () => void;
  onComplete: (stars: 1 | 2 | 3, score: number, purrHintsEarned: number) => void;
}

const SWIPE_THRESHOLD_PX = 18;
const PURR_METER_MAX = 4;

export const Match3View: React.FC<Match3ViewProps> = ({
  config,
  locale,
  hasZenStartBonus,
  soundEnabled,
  onConsumeZenBonus,
  onToggleSound,
  onToggleLocale,
  onBackHome,
  onComplete,
}) => {
  const rngRef = useRef(createSeededRng(config.seed + 7919));
  const zenConsumedRef = useRef(false);
  const completedRef = useRef(false);
  const pointerStartRef = useRef<{ coord: Coord; x: number; y: number } | null>(null);
  const oomDialogRef = useRef<HTMLDialogElement>(null);

  const [board, setBoard] = useState<CatTile[][]>(() =>
    createBoard({
      size: config.gridSize,
      breeds: config.breeds,
      seed: config.seed,
      cushionCoords: config.cushionCoords,
      zenStartBomb: hasZenStartBonus,
    })
  );
  const [selected, setSelected] = useState<Coord | null>(null);
  const [clearingSet, setClearingSet] = useState<Set<string>>(new Set());
  const [wiggleSet, setWiggleSet] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [score, setScore] = useState(0);
  const [movesLeft, setMovesLeft] = useState(config.maxMoves);
  const [collected, setCollected] = useState<Partial<Record<CatBreed, number>>>({});
  const [purrProgress, setPurrProgress] = useState(0);
  const [purrHintsEarned, setPurrHintsEarned] = useState(0);
  const [toast, setToast] = useState<string | null>(() => {
    if (hasZenStartBonus) return t(locale, 'match3.zen_applied');
    if (config.introducesLilacFold) return t(locale, 'match3.new_cat');
    return null;
  });
  const [comboBanner, setComboBanner] = useState<string | null>(null);
  const [showOutOfMoves, setShowOutOfMoves] = useState(false);
  const [refillTick, setRefillTick] = useState(0);

  // Consume Zen Start bonus once on mount
  useEffect(() => {
    if (hasZenStartBonus && !zenConsumedRef.current) {
      zenConsumedRef.current = true;
      onConsumeZenBonus();
    }
  }, [hasZenStartBonus, onConsumeZenBonus]);

  // Clear initial banner gently
  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(id);
  }, [toast]);

  // Manage Out-of-Moves native <dialog>
  useEffect(() => {
    const dialog = oomDialogRef.current;
    if (!dialog) return;
    if (showOutOfMoves && !dialog.open) {
      dialog.showModal();
    } else if (!showOutOfMoves && dialog.open) {
      dialog.close();
      dialog.returnValue = '';
    }
  }, [showOutOfMoves]);

  const checkObjectiveMet = useCallback(
    (nextScore: number, nextCollected: Partial<Record<CatBreed, number>>, nextBoard: CatTile[][]) => {
      if (config.objective.type === 'score') {
        return nextScore >= config.objective.target;
      }
      if (config.objective.type === 'collect') {
        return Object.entries(config.objective.targets).every(
          ([breed, target]) => (nextCollected[breed as CatBreed] ?? 0) >= (target ?? 0)
        );
      }
      return countRemainingCushions(nextBoard) === 0;
    },
    [config.objective]
  );

  const computeStars = useCallback(
    (finalScore: number, remainingMoves: number): 1 | 2 | 3 => {
      const boosted = finalScore + remainingMoves * 80;
      const [, two, three] = config.starThresholds;
      if (boosted >= three) return 3;
      if (boosted >= two) return 2;
      return 1;
    },
    [config.starThresholds]
  );

  const handleRestart = useCallback(() => {
    soundEngine.tap();
    completedRef.current = false;
    setShowOutOfMoves(false);
    setSelected(null);
    setClearingSet(new Set());
    setWiggleSet(new Set());
    setBusy(false);
    setScore(0);
    setMovesLeft(config.maxMoves);
    setCollected({});
    setPurrProgress(0);
    setPurrHintsEarned(0);
    setComboBanner(null);
    setRefillTick((n) => n + 1);
    rngRef.current = createSeededRng(config.seed + 7919);
    setBoard(
      createBoard({
        size: config.gridSize,
        breeds: config.breeds,
        seed: config.seed + Math.floor(Math.random() * 100),
        cushionCoords: config.cushionCoords,
      })
    );
  }, [config]);

  const attemptSwap = useCallback(
    async (a: Coord, b: Coord) => {
      if (busy || completedRef.current || showOutOfMoves) return;
      if (!areAdjacent(a, b)) return;

      setSelected(null);
      setBusy(true);
      soundEngine.swap();

      const res = resolveSwap(board, a, b, config.breeds, rngRef.current);
      if (!res.valid) {
        soundEngine.invalid();
        const bad = new Set([`${a.row},${a.col}`, `${b.row},${b.col}`]);
        setWiggleSet(bad);
        window.setTimeout(() => {
          setWiggleSet(new Set());
          setBusy(false);
        }, 280);
        return;
      }

      const nextMoves = Math.max(0, movesLeft - 1);
      setMovesLeft(nextMoves);

      let runningScore = score;
      let runningCollected: Partial<Record<CatBreed, number>> = { ...collected };
      let runningPurr = purrProgress;
      let runningHints = purrHintsEarned;
      let latestBoard = board;

      for (const step of res.steps) {
        // Show cleared highlight / pop
        const clearedKeys = new Set(step.clearedCoords.map((c) => `${c.row},${c.col}`));
        setBoard(step.boardBeforeClear as CatTile[][]);
        setClearingSet(clearedKeys);

        if (step.triggeredCombo || step.spawnedPowerUps.length > 0) {
          soundEngine.powerUp();
        } else {
          soundEngine.match(step.comboIndex);
        }

        if (step.triggeredCombo) {
          setComboBanner(t(locale, 'match3.combo_mega'));
        } else if (step.comboIndex >= 2) {
          setComboBanner(t(locale, 'match3.combo', { combo: step.comboIndex }));
        }

        await new Promise((r) => window.setTimeout(r, 230));

        // Update tallies
        runningScore += step.scoreGained;
        for (const [breed, count] of Object.entries(step.clearedBreeds)) {
          const br = breed as CatBreed;
          runningCollected[br] = (runningCollected[br] ?? 0) + (count ?? 0);
        }

        setScore(runningScore);
        setCollected({ ...runningCollected });
        setClearingSet(new Set());
        setBoard(step.boardAfterRefill);
        setRefillTick((n) => n + 1);
        latestBoard = step.boardAfterRefill;

        await new Promise((r) => window.setTimeout(r, 210));
      }

      // Charge Purr-fect Hint meter on cascades or power-up chains
      if (res.maxCombo >= 2 || res.totalScore >= 320) {
        const gain = res.maxCombo >= 3 ? 2 : 1;
        runningPurr += gain;
        if (runningPurr >= PURR_METER_MAX) {
          runningPurr -= PURR_METER_MAX;
          runningHints += 1;
          soundEngine.purr();
          setToast(t(locale, 'match3.purr_earned'));
        }
        setPurrProgress(runningPurr);
        setPurrHintsEarned(runningHints);
      }

      window.setTimeout(() => setComboBanner(null), 500);

      // Deadlock detection -> playful "Cat Nap Shuffle"
      if (!hasValidMoves(latestBoard)) {
        soundEngine.shuffle();
        setToast(t(locale, 'match3.shuffle_toast'));
        const shuffled = shuffleBoard(latestBoard, config.breeds, rngRef.current);
        setBoard(shuffled);
        latestBoard = shuffled;
        await new Promise((r) => window.setTimeout(r, 380));
      }

      setBusy(false);

      // Check victory or gentle out-of-moves
      if (checkObjectiveMet(runningScore, runningCollected, latestBoard)) {
        completedRef.current = true;
        const stars = computeStars(runningScore, nextMoves);
        // Ensure at least 1 Purr hint earned on victory if player had high mastery
        onComplete(stars, runningScore, Math.max(runningHints, stars === 3 ? 1 : 0));
      } else if (nextMoves === 0) {
        setShowOutOfMoves(true);
      }
    },
    [
      board,
      busy,
      checkObjectiveMet,
      collected,
      computeStars,
      config.breeds,
      locale,
      movesLeft,
      onComplete,
      purrHintsEarned,
      purrProgress,
      score,
      showOutOfMoves,
    ]
  );

  const handleTilePointerDown = (coord: Coord, e: React.PointerEvent<HTMLButtonElement>) => {
    if (busy || showOutOfMoves) return;
    soundEngine.unlock();
    pointerStartRef.current = { coord, x: e.clientX, y: e.clientY };
  };

  const handleTilePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!pointerStartRef.current || busy || showOutOfMoves) return;
    const { coord, x, y } = pointerStartRef.current;
    const dx = e.clientX - x;
    const dy = e.clientY - y;
    if (Math.hypot(dx, dy) >= SWIPE_THRESHOLD_PX) {
      pointerStartRef.current = null;
      let target: Coord;
      if (Math.abs(dx) > Math.abs(dy)) {
        target = { row: coord.row, col: coord.col + (dx > 0 ? 1 : -1) };
      } else {
        target = { row: coord.row + (dy > 0 ? 1 : -1), col: coord.col };
      }
      if (
        target.row >= 0 &&
        target.row < config.gridSize &&
        target.col >= 0 &&
        target.col < config.gridSize
      ) {
        void attemptSwap(coord, target);
      }
    }
  };

  const handleTilePointerUp = (coord: Coord) => {
    const start = pointerStartRef.current;
    pointerStartRef.current = null;
    if (!start || busy || showOutOfMoves) return;

    // Tap-then-tap selection
    if (!selected) {
      soundEngine.tap();
      setSelected(coord);
    } else if (selected.row === coord.row && selected.col === coord.col) {
      setSelected(null);
    } else if (areAdjacent(selected, coord)) {
      void attemptSwap(selected, coord);
    } else {
      soundEngine.tap();
      setSelected(coord);
    }
  };

  const cushionsLeft = countRemainingCushions(board);

  const renderObjective = () => {
    if (config.objective.type === 'score') {
      const pct = Math.min(100, Math.round((score / config.objective.target) * 100));
      return (
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-sm font-bold text-ts-cyan">
            <span>{t(locale, 'match3.goal_score', { target: config.objective.target })}</span>
            <span className="text-ts-lime">{pct}%</span>
          </div>
          <div className="h-3 w-full overflow-hidden rounded-full bg-void">
            <div
              className="h-full rounded-full bg-ts-cyan transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      );
    }

    if (config.objective.type === 'collect') {
      return (
        <div className="flex flex-col gap-2">
          <span className="text-sm font-bold text-ts-lavender">
            {t(locale, 'match3.goal_collect')}
          </span>
          <div className="flex flex-wrap gap-2">
            {Object.entries(config.objective.targets).map(([breed, target]) => {
              const br = breed as CatBreed;
              const got = collected[br] ?? 0;
              const done = got >= (target ?? 0);
              return (
                <div
                  key={breed}
                  className={`flex items-center gap-2 rounded-xl border px-2.5 py-1.5 text-sm font-bold ${
                    done
                      ? 'border-ts-lime bg-purple-surface text-ts-lime'
                      : 'border-[#2D2740] bg-void text-ts-cyan'
                  }`}
                >
                  <CatAvatar breed={br} size={26} />
                  <span>
                    {Math.min(got, target ?? 0)}/{target}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    return (
      <div className="flex items-center justify-between rounded-xl border border-ts-purple/60 bg-purple-surface px-3 py-2 text-sm font-bold text-ts-cyan">
        <span>{t(locale, 'match3.goal_cushions', { left: cushionsLeft })}</span>
        <span aria-hidden="true" className="text-lg text-ts-lime">◆</span>
      </div>
    );
  };

  return (
    <div className="flex h-[100dvh] w-full flex-col overflow-hidden bg-void text-ts-cyan">
      {/* Compact Header */}
      <header className="flex shrink-0 items-center justify-between gap-2 border-b border-[#2D2740] bg-graphite px-3 py-2">
        <button
          type="button"
          onClick={onBackHome}
          className="touch-btn rounded-xl border border-ts-purple/70 bg-graphite-raised px-4 text-sm font-bold text-ts-cyan hover:bg-purple-surface"
        >
          ← {t(locale, 'common.back')}
        </button>

        <div className="flex flex-col items-center text-center">
          <h1 className="text-base font-extrabold leading-tight text-ts-cyan sm:text-lg">
            {t(locale, 'common.level', { level: config.level })} •{' '}
            {t(locale, 'common.mode_match3')} •{' '}
            {t(locale, `match3.difficulty.${config.difficulty}` as const)}
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleSound}
            aria-label={t(locale, soundEnabled ? 'common.sound_on' : 'common.sound_off')}
            aria-pressed={soundEnabled}
            className="touch-btn rounded-xl border border-ts-purple/70 bg-graphite-raised px-3 text-sm font-bold text-ts-cyan"
          >
            {soundEnabled ? '♪' : '♪×'}
          </button>
          <button
            type="button"
            onClick={onToggleLocale}
            className="touch-btn rounded-xl border border-ts-cyan/70 bg-cyan-surface px-3 text-xs font-extrabold text-ts-cyan"
          >
            {locale.toUpperCase()}
          </button>
        </div>
      </header>

      {/* Main Play Area: Landscape (board left, HUD right) | Portrait (HUD top, board center) */}
      <main className="flex flex-1 flex-col-reverse items-center justify-center gap-3 overflow-hidden p-3 landscape:flex-row landscape:items-center landscape:justify-center landscape:gap-5">
        {/* Square 120Hz Board */}
        <style>{`
          .m3-board-shell {
            width: min(calc(100vw - 24px), calc(100dvh - 290px), 610px);
            height: min(calc(100vw - 24px), calc(100dvh - 290px), 610px);
          }
          @media (orientation: landscape) {
            .m3-board-shell {
              width: min(calc(100dvh - 96px), calc(100vw - 360px), 680px);
              height: min(calc(100dvh - 96px), calc(100vw - 360px), 680px);
            }
          }
        `}</style>
        <section
          aria-label={t(locale, 'common.mode_match3')}
          className="m3-board-shell relative flex shrink-0 items-center justify-center rounded-3xl border-2 border-ts-purple/70 bg-graphite-raised p-2 shadow-[0_0_36px_rgba(155,92,255,0.18)]"
        >
          <div
            className="board-gesture-surface grid h-full w-full gap-1"
            style={{
              gridTemplateColumns: `repeat(${config.gridSize}, minmax(0, 1fr))`,
              gridTemplateRows: `repeat(${config.gridSize}, minmax(0, 1fr))`,
            }}
          >
            {board.map((row, r) =>
              row.map((tile, c) => {
                const k = `${r},${c}`;
                const isSelected = selected?.row === r && selected?.col === c;
                const isClearing = clearingSet.has(k);
                const isWiggling = wiggleSet.has(k);
                const shouldIdle = (r * 7 + c * 13 + refillTick) % 9 === 0 && !busy;

                return (
                  <button
                    key={tile.id}
                    type="button"
                    data-row={r}
                    data-col={c}
                    aria-label={`${t(locale, `cat.${tile.breed}` as TranslationKey)} (${r + 1},${c + 1})`}
                    aria-pressed={isSelected}
                    onPointerDown={(e) => handleTilePointerDown({ row: r, col: c }, e)}
                    onPointerMove={handleTilePointerMove}
                    onPointerUp={() => handleTilePointerUp({ row: r, col: c })}
                    onPointerCancel={() => {
                      pointerStartRef.current = null;
                    }}
                    className={`relative flex min-h-0 min-w-0 items-center justify-center rounded-xl border transition-transform duration-150 ${
                      tile.hasCushion
                        ? 'border-ts-purple bg-[#2E1F4A]'
                        : 'border-[#2D2740] bg-graphite'
                    } ${
                      isSelected
                        ? 'z-10 scale-105 border-2 border-ts-lime bg-purple-surface shadow-[0_0_16px_rgba(170,255,0,0.45)]'
                        : 'hover:border-ts-purple/80'
                    } ${isClearing ? 'anim-match-pop' : ''} ${
                      isWiggling ? 'anim-wiggle' : ''
                    } ${!isClearing && !isWiggling && refillTick > 0 ? 'anim-drop-in' : ''}`}
                    style={
                      tile.hasCushion
                        ? {
                            backgroundImage:
                              'repeating-linear-gradient(45deg, rgba(155,92,255,0.16) 0, rgba(155,92,255,0.16) 6px, transparent 6px, transparent 12px)',
                          }
                        : undefined
                    }
                  >
                    <CatAvatar
                      breed={tile.breed}
                      powerUp={tile.powerUp}
                      className={`h-[88%] w-[88%] pointer-events-none ${
                        shouldIdle ? 'anim-idle-twitch' : ''
                      }`}
                    />
                  </button>
                );
              })
            )}
          </div>

          {/* Combo Pop Banner */}
          {comboBanner && (
            <div
              aria-live="polite"
              className="anim-float-up pointer-events-none absolute inset-x-0 top-1/3 flex justify-center"
            >
              <span className="rounded-2xl border-2 border-void bg-ts-lime px-5 py-2 text-2xl font-extrabold text-void shadow-xl">
                {comboBanner}
              </span>
            </div>
          )}

          {/* Toast (Shuffle / Zen Start / Purr Earned) */}
          {toast && (
            <div
              role="status"
              aria-live="polite"
              className="pointer-events-none absolute bottom-3 left-3 right-3 rounded-2xl border border-ts-cyan bg-void/95 px-4 py-2 text-center text-sm font-extrabold text-ts-cyan shadow-lg"
            >
              {toast}
            </div>
          )}
        </section>

        {/* HUD & Synergy Panel */}
        <aside className="flex w-full max-w-[640px] shrink-0 flex-col gap-2.5 rounded-3xl border border-[#2D2740] bg-graphite p-3.5 landscape:w-[290px] landscape:self-center">
          {/* Moves & Score */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="flex flex-col items-center rounded-2xl border border-ts-purple/60 bg-purple-surface py-2">
              <span className="text-xs font-bold uppercase tracking-wider text-ts-lavender">
                {t(locale, 'match3.moves')}
              </span>
              <span
                className={`text-3xl font-extrabold leading-tight ${
                  movesLeft <= 5 ? 'text-ts-conflict-fg' : 'text-ts-cyan'
                }`}
              >
                {movesLeft}
              </span>
            </div>
            <div className="flex flex-col items-center rounded-2xl border border-ts-cyan/40 bg-cyan-surface py-2">
              <span className="text-xs font-bold uppercase tracking-wider text-ts-cyan-muted">
                {t(locale, 'match3.score')}
              </span>
              <span className="text-3xl font-extrabold leading-tight text-ts-cyan">
                {score}
              </span>
            </div>
          </div>

          {/* Objective */}
          <div className="rounded-2xl border border-[#2D2740] bg-graphite-raised p-3">
            {renderObjective()}
          </div>

          {/* Purr-fect Hint Synergy Meter */}
          <div className="hidden flex-col gap-1.5 rounded-2xl border border-[#2D2740] bg-graphite-raised p-3 landscape:flex">
            <div className="flex items-center justify-between text-xs font-bold text-ts-lavender">
              <span>{t(locale, 'match3.purr_meter')}</span>
              <span className="text-ts-lime">
                {purrHintsEarned > 0 ? `+${purrHintsEarned}` : `${purrProgress}/${PURR_METER_MAX}`}
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-void">
              <div
                className="h-full rounded-full bg-ts-lime transition-all duration-300"
                style={{ width: `${(purrProgress / PURR_METER_MAX) * 100}%` }}
              />
            </div>
            <p className="mt-1 text-xs font-medium text-ts-cyan-muted">
              {t(locale, 'match3.tip')}
            </p>
          </div>

          <button
            type="button"
            onClick={handleRestart}
            className="touch-btn w-full rounded-2xl border border-ts-purple bg-graphite-raised px-4 text-sm font-extrabold text-ts-cyan hover:bg-purple-surface"
          >
            ↻ {t(locale, 'common.restart')}
          </button>
        </aside>
      </main>

      {/* Native <dialog> for gentle Out-of-Moves retry (100% free) */}
      <dialog
        ref={oomDialogRef}
        aria-labelledby="oom-title"
        onCancel={(e) => {
          e.preventDefault();
          handleRestart();
        }}
      >
        <div className="flex flex-col items-center gap-4 p-7 text-center">
          <h1 id="oom-title" className="text-2xl font-extrabold text-ts-cyan">
            {t(locale, 'match3.oom_title')}
          </h1>
          <p className="text-base font-medium text-ts-cyan-muted">
            {t(locale, 'match3.oom_body')}
          </p>
          <div className="mt-2 flex w-full flex-col gap-3">
            <button
              type="button"
              autoFocus
              onClick={handleRestart}
              className="touch-btn w-full rounded-2xl border-2 border-void bg-ts-cyan px-6 py-3 text-lg font-extrabold text-void"
            >
              {t(locale, 'match3.oom_retry')}
            </button>
            <button
              type="button"
              onClick={onBackHome}
              className="touch-btn w-full rounded-2xl border border-ts-purple bg-graphite-raised px-6 py-3 text-base font-bold text-ts-lavender"
            >
              {t(locale, 'common.back')}
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
};

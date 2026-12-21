import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  areAdjacent,
  buildMatchParticles,
  computeDropDistances,
  computeMatchBeams,
  computeMatchCentroid,
  countRemainingCushions,
  createBoard,
  createSeededRng,
  hasValidMoves,
  resolveSwap,
  shuffleBoard,
  type MatchBeam,
  type MatchParticle,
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
  SpawnedPowerUp,
} from '../types/game';

interface MatchVfxBurst {
  id: string;
  clearedCoords: Coord[];
  beams: MatchBeam[];
  particles: MatchParticle[];
  spawnedPowerUps: SpawnedPowerUp[];
  centroid: { xPct: number; yPct: number };
  scoreGained: number;
  comboIndex: number;
  accentHex: '#AAFF00' | '#00F5FF';
}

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
  const vfxTimersRef = useRef<number[]>([]);
  const burstSeqRef = useRef(0);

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
  const [swapSlides, setSwapSlides] = useState<Record<string, { dxPct: number; dyPct: number }>>({});
  const [clearingSet, setClearingSet] = useState<Set<string>>(new Set());
  const [clearingDelays, setClearingDelays] = useState<Record<string, number>>({});
  const [dropDistances, setDropDistances] = useState<Record<string, number>>({});
  const [spawnedPowerUpIds, setSpawnedPowerUpIds] = useState<Set<string>>(new Set());
  const [bursts, setBursts] = useState<MatchVfxBurst[]>([]);
  const [boardImpacting, setBoardImpacting] = useState(false);
  const [scoreBumpTick, setScoreBumpTick] = useState(0);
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
  const [idleTick, setIdleTick] = useState(0);

  const clearVfxTimers = useCallback(() => {
    for (const id of vfxTimersRef.current) {
      window.clearTimeout(id);
    }
    vfxTimersRef.current = [];
  }, []);

  useEffect(() => {
    return () => clearVfxTimers();
  }, [clearVfxTimers]);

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
    clearVfxTimers();
    completedRef.current = false;
    setShowOutOfMoves(false);
    setSelected(null);
    setSwapSlides({});
    setClearingSet(new Set());
    setClearingDelays({});
    setDropDistances({});
    setSpawnedPowerUpIds(new Set());
    setBursts([]);
    setBoardImpacting(false);
    setScoreBumpTick(0);
    setWiggleSet(new Set());
    setBusy(false);
    setScore(0);
    setMovesLeft(config.maxMoves);
    setCollected({});
    setPurrProgress(0);
    setPurrHintsEarned(0);
    setComboBanner(null);
    setIdleTick((n) => n + 1);
    rngRef.current = createSeededRng(config.seed + 7919);
    setBoard(
      createBoard({
        size: config.gridSize,
        breeds: config.breeds,
        seed: config.seed + Math.floor(Math.random() * 100),
        cushionCoords: config.cushionCoords,
      })
    );
  }, [clearVfxTimers, config]);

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

      // Step 0: animate swapped pair sliding into their new slots
      if (res.steps.length > 0) {
        const swappedBoard = res.steps[0].boardBeforeClear as CatTile[][];
        const dx = (b.col - a.col) * 100;
        const dy = (b.row - a.row) * 100;
        setBoard(swappedBoard);
        setSwapSlides({
          [`${a.row},${a.col}`]: { dxPct: dx, dyPct: dy },
          [`${b.row},${b.col}`]: { dxPct: -dx, dyPct: -dy },
        });
        await new Promise((r) => window.setTimeout(r, 130));
        setSwapSlides({});
      }

      for (const step of res.steps) {
        // Show staggered neon pop, energy beams, shockwaves & particle burst
        const clearedKeys = new Set(step.clearedCoords.map((c) => `${c.row},${c.col}`));
        const delays: Record<string, number> = {};
        step.clearedCoords.forEach((c, idx) => {
          delays[`${c.row},${c.col}`] = Math.min(70, idx * 14);
        });

        const isPowerUpStep =
          Boolean(step.triggeredCombo) || step.spawnedPowerUps.length > 0;
        const accentHex: '#AAFF00' | '#00F5FF' =
          isPowerUpStep || step.comboIndex >= 2 ? '#00F5FF' : '#AAFF00';

        burstSeqRef.current += 1;
        const burstId = `burst-${burstSeqRef.current}`;
        const newBurst: MatchVfxBurst = {
          id: burstId,
          clearedCoords: step.clearedCoords,
          beams: computeMatchBeams(step.clearedCoords),
          particles: buildMatchParticles(
            step.clearedCoords,
            config.gridSize,
            step.comboIndex,
            isPowerUpStep
          ),
          spawnedPowerUps: step.spawnedPowerUps,
          centroid: computeMatchCentroid(step.clearedCoords, config.gridSize),
          scoreGained: step.scoreGained,
          comboIndex: step.comboIndex,
          accentHex,
        };

        setBoard(step.boardBeforeClear as CatTile[][]);
        setClearingSet(clearedKeys);
        setClearingDelays(delays);
        setBursts((prev) => [...prev, newBurst]);

        if (
          step.comboIndex >= 2 ||
          step.triggeredCombo ||
          step.clearedCoords.length >= 5
        ) {
          setBoardImpacting(false);
          window.requestAnimationFrame(() => setBoardImpacting(true));
          const impactTimer = window.setTimeout(() => setBoardImpacting(false), 280);
          vfxTimersRef.current.push(impactTimer);
        }

        const pruneTimer = window.setTimeout(() => {
          setBursts((prev) => prev.filter((item) => item.id !== burstId));
        }, 820);
        vfxTimersRef.current.push(pruneTimer);

        if (isPowerUpStep) {
          soundEngine.powerUp();
        } else {
          soundEngine.match(step.comboIndex);
        }

        if (step.triggeredCombo) {
          setComboBanner(t(locale, 'match3.combo_mega'));
        } else if (step.comboIndex >= 2) {
          setComboBanner(t(locale, 'match3.combo', { combo: step.comboIndex }));
        }

        await new Promise((r) => window.setTimeout(r, 350));

        // Update tallies & compute targeted gravity drop distances
        runningScore += step.scoreGained;
        for (const [breed, count] of Object.entries(step.clearedBreeds)) {
          const br = breed as CatBreed;
          runningCollected[br] = (runningCollected[br] ?? 0) + (count ?? 0);
        }

        const nextDrops = computeDropDistances(step.boardBeforeClear, step.boardAfterRefill);
        const newPowerIds = new Set<string>();
        const prevPowerIds = new Set<string>();
        for (const row of step.boardBeforeClear) {
          for (const tile of row) {
            if (tile && tile.powerUp !== 'none') prevPowerIds.add(tile.id);
          }
        }
        for (const row of step.boardAfterRefill) {
          for (const tile of row) {
            if (tile.powerUp !== 'none' && !prevPowerIds.has(tile.id)) {
              newPowerIds.add(tile.id);
            }
          }
        }

        setScore(runningScore);
        setScoreBumpTick((n) => n + 1);
        setCollected({ ...runningCollected });
        setClearingSet(new Set());
        setClearingDelays({});
        setDropDistances(nextDrops);
        setSpawnedPowerUpIds(newPowerIds);
        setBoard(step.boardAfterRefill);
        setIdleTick((n) => n + 1);
        latestBoard = step.boardAfterRefill;

        await new Promise((r) => window.setTimeout(r, 280));
        setDropDistances({});
        setSpawnedPowerUpIds(new Set());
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
      config.gridSize,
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
          <div className="flex items-center justify-between text-sm font-bold text-ts-lime">
            <span>{t(locale, 'match3.goal_score', { target: config.objective.target })}</span>
            <span className="text-ts-cyan">{pct}%</span>
          </div>
          <div className="h-3 w-full overflow-hidden rounded-full bg-void">
            <div
              className="h-full rounded-full bg-ts-lime transition-all duration-300"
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
                      ? 'border-ts-cyan bg-purple-surface text-ts-cyan'
                      : 'border-[#2D2740] bg-void text-ts-lime'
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
      <div className="flex items-center justify-between rounded-xl border border-ts-purple/60 bg-purple-surface px-3 py-2 text-sm font-bold text-ts-lime">
        <span>{t(locale, 'match3.goal_cushions', { left: cushionsLeft })}</span>
        <span aria-hidden="true" className="text-lg text-ts-cyan">◆</span>
      </div>
    );
  };

  return (
    <div className="flex h-[100dvh] w-full flex-col overflow-hidden bg-void text-ts-lime">
      {/* Compact Header */}
      <header className="flex shrink-0 items-center justify-between gap-2 border-b border-[#2D2740] bg-graphite px-3 py-2">
        <button
          type="button"
          onClick={onBackHome}
          className="touch-btn rounded-xl border border-ts-purple/70 bg-graphite-raised px-4 text-sm font-bold text-ts-lime hover:bg-purple-surface"
        >
          ← {t(locale, 'common.back')}
        </button>

        <div className="flex flex-col items-center text-center">
          <h1 className="text-base font-extrabold leading-tight text-ts-lime sm:text-lg">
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
            className="touch-btn rounded-xl border border-ts-purple/70 bg-graphite-raised px-3 text-sm font-bold text-ts-lime"
          >
            {soundEnabled ? '♪' : '♪×'}
          </button>
          <button
            type="button"
            onClick={onToggleLocale}
            className="touch-btn rounded-xl border border-ts-lime/70 bg-lime-surface px-3 text-xs font-extrabold text-ts-lime"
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
          className={`m3-board-shell relative flex shrink-0 items-center justify-center overflow-hidden rounded-3xl border-2 border-ts-purple/70 bg-graphite-raised p-2 shadow-[0_0_36px_rgba(155,92,255,0.18)] ${
            boardImpacting ? 'anim-board-impact' : ''
          }`}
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
                const popDelay = clearingDelays[k] ?? 0;
                const swapOffset = swapSlides[k];
                const dropRows = dropDistances[tile.id];
                const isSpawnedPowerUp = spawnedPowerUpIds.has(tile.id);
                const isWiggling = wiggleSet.has(k);
                const shouldIdle = (r * 7 + c * 13 + idleTick) % 9 === 0 && !busy;

                const tileStyle: React.CSSProperties = {
                  ...(tile.hasCushion
                    ? {
                        backgroundImage:
                          'repeating-linear-gradient(45deg, rgba(155,92,255,0.16) 0, rgba(155,92,255,0.16) 6px, transparent 6px, transparent 12px)',
                      }
                    : {}),
                  ...(isClearing
                    ? ({ '--pop-delay': `${popDelay}ms` } as React.CSSProperties)
                    : {}),
                  ...(swapOffset
                    ? ({
                        '--swap-x': `${swapOffset.dxPct}%`,
                        '--swap-y': `${swapOffset.dyPct}%`,
                      } as React.CSSProperties)
                    : {}),
                  ...(dropRows
                    ? ({ '--drop-rows': String(dropRows) } as React.CSSProperties)
                    : {}),
                };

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
                        ? 'z-10 scale-105 border-2 border-ts-cyan bg-purple-surface shadow-[0_0_16px_rgba(0,245,255,0.45)]'
                        : 'hover:border-ts-purple/80'
                    } ${isWiggling ? 'anim-wiggle' : ''} ${
                      swapOffset ? 'z-20 anim-swap-slide' : ''
                    } ${!isClearing && !isWiggling && !swapOffset && dropRows ? 'anim-drop-in' : ''}`}
                    style={Object.keys(tileStyle).length > 0 ? tileStyle : undefined}
                  >
                    {isClearing && (
                      <span
                        aria-hidden="true"
                        className="anim-cell-ignite pointer-events-none absolute inset-0 rounded-xl border-2 border-ts-lime bg-purple-surface"
                        style={{ '--pop-delay': `${popDelay}ms` } as React.CSSProperties}
                      />
                    )}
                    <CatAvatar
                      breed={tile.breed}
                      powerUp={tile.powerUp}
                      className={`h-[88%] w-[88%] pointer-events-none ${
                        isClearing
                          ? 'anim-match-pop'
                          : isSpawnedPowerUp
                            ? 'anim-powerup-spawn'
                            : shouldIdle
                              ? 'anim-idle-twitch'
                              : ''
                      }`}
                    />
                  </button>
                );
              })
            )}
          </div>

          {/* Match VFX Overlay Layer (strictly non-interactive, clipped to board) */}
          {bursts.length > 0 && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-2 overflow-hidden rounded-2xl"
            >
              {bursts.map((burst) => (
                <React.Fragment key={burst.id}>
                  {/* Glowing energy beams along contiguous match runs */}
                  {burst.beams.map((beam) => {
                    const isH = beam.orientation === 'h';
                    const leftPct = (beam.startCol / config.gridSize) * 100;
                    const topPct = (beam.startRow / config.gridSize) * 100;
                    const spanPct = (beam.length / config.gridSize) * 100;
                    const cellPct = 100 / config.gridSize;
                    return (
                      <div
                        key={`${burst.id}-${beam.id}`}
                        className={`absolute rounded-full ${isH ? 'anim-beam-h' : 'anim-beam-v'}`}
                        style={{
                          left: isH
                            ? `${leftPct + 1}%`
                            : `${leftPct + cellPct / 2}%`,
                          top: isH
                            ? `${topPct + cellPct / 2}%`
                            : `${topPct + 1}%`,
                          width: isH ? `${spanPct - 2}%` : '12px',
                          height: isH ? '12px' : `${spanPct - 2}%`,
                          backgroundColor: burst.accentHex,
                          boxShadow: `0 0 18px ${burst.accentHex}, 0 0 30px #9B5CFF`,
                        }}
                      />
                    );
                  })}

                  {/* Expanding shockwave rings on each cleared tile */}
                  {burst.clearedCoords.map((coord, idx) => {
                    const cx = ((coord.col + 0.5) / config.gridSize) * 100;
                    const cy = ((coord.row + 0.5) / config.gridSize) * 100;
                    const ringColor =
                      (idx + burst.comboIndex) % 2 === 0 ? burst.accentHex : '#9B5CFF';
                    return (
                      <div
                        key={`${burst.id}-ring-${coord.row}-${coord.col}`}
                        className="anim-shockwave absolute rounded-full border-[3px]"
                        style={
                          {
                            left: `${cx}%`,
                            top: `${cy}%`,
                            width: `${100 / config.gridSize}%`,
                            height: `${100 / config.gridSize}%`,
                            borderColor: ringColor,
                            boxShadow: `0 0 12px ${ringColor}`,
                            '--pop-delay': `${Math.min(70, idx * 14)}ms`,
                          } as React.CSSProperties
                        }
                      />
                    );
                  })}

                  {/* Power-up forge halos */}
                  {burst.spawnedPowerUps.map((sp) => {
                    const cx = ((sp.col + 0.5) / config.gridSize) * 100;
                    const cy = ((sp.row + 0.5) / config.gridSize) * 100;
                    return (
                      <div
                        key={`${burst.id}-forge-${sp.row}-${sp.col}`}
                        className="anim-powerup-forge absolute rounded-lg border-[3px] border-ts-cyan"
                        style={{
                          left: `${cx}%`,
                          top: `${cy}%`,
                          width: `${(100 / config.gridSize) * 1.15}%`,
                          height: `${(100 / config.gridSize) * 1.15}%`,
                          boxShadow: '0 0 22px #00F5FF, inset 0 0 12px #AAFF00',
                        }}
                      />
                    );
                  })}

                  {/* Radial sparkle, diamond, and dot particles */}
                  {burst.particles.map((p) => (
                    <span
                      key={`${burst.id}-${p.id}`}
                      className="anim-particle absolute"
                      style={
                        {
                          left: `${p.xPct}%`,
                          top: `${p.yPct}%`,
                          width: `${p.sizePx}px`,
                          height: `${p.sizePx}px`,
                          '--dx': `${p.dxPx}px`,
                          '--dy': `${p.dyPx}px`,
                          '--rot': `${p.rotDeg}deg`,
                          '--p-delay': `${p.delayMs}ms`,
                        } as React.CSSProperties
                      }
                    >
                      {p.shape === 'star' ? (
                        <svg viewBox="0 0 16 16" className="h-full w-full">
                          <polygon
                            points="8,0 10.2,5.8 16,8 10.2,10.2 8,16 5.8,10.2 0,8 5.8,5.8"
                            fill={p.color}
                          />
                        </svg>
                      ) : p.shape === 'diamond' ? (
                        <span
                          className="block h-full w-full rotate-45 rounded-[1px]"
                          style={{
                            backgroundColor: p.color,
                            boxShadow: `0 0 8px ${p.color}`,
                          }}
                        />
                      ) : (
                        <span
                          className="block h-full w-full rounded-full"
                          style={{
                            backgroundColor: p.color,
                            boxShadow: `0 0 8px ${p.color}`,
                          }}
                        />
                      )}
                    </span>
                  ))}

                  {/* Floating +score callout */}
                  <div
                    className={`anim-score-pop absolute rounded-full border-2 bg-void/95 px-3 py-0.5 text-sm font-extrabold sm:text-base ${
                      burst.accentHex === '#00F5FF'
                        ? 'border-ts-cyan text-ts-cyan shadow-[0_0_16px_rgba(0,245,255,0.45)]'
                        : 'border-ts-lime text-ts-lime shadow-[0_0_16px_rgba(170,255,0,0.45)]'
                    }`}
                    style={{
                      left: `${burst.centroid.xPct}%`,
                      top: `${burst.centroid.yPct}%`,
                    }}
                  >
                    +{burst.scoreGained}
                    {burst.comboIndex >= 2 ? ` ×${burst.comboIndex}` : ''}
                  </div>
                </React.Fragment>
              ))}
            </div>
          )}

          {/* Combo Pop Banner */}
          {comboBanner && (
            <div
              aria-live="polite"
              className="anim-float-up pointer-events-none absolute inset-x-0 top-1/3 flex justify-center"
            >
              <span className="rounded-2xl border-2 border-void bg-ts-cyan px-5 py-2 text-2xl font-extrabold text-void shadow-xl">
                {comboBanner}
              </span>
            </div>
          )}

          {/* Toast (Shuffle / Zen Start / Purr Earned) */}
          {toast && (
            <div
              role="status"
              aria-live="polite"
              className="pointer-events-none absolute bottom-3 left-3 right-3 rounded-2xl border border-ts-lime bg-void/95 px-4 py-2 text-center text-sm font-extrabold text-ts-lime shadow-lg"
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
                  movesLeft <= 5 ? 'text-ts-conflict-fg' : 'text-ts-lime'
                }`}
              >
                {movesLeft}
              </span>
            </div>
            <div className="flex flex-col items-center rounded-2xl border border-ts-lime/40 bg-lime-surface py-2">
              <span className="text-xs font-bold uppercase tracking-wider text-ts-lime-muted">
                {t(locale, 'match3.score')}
              </span>
              <span
                key={`score-${scoreBumpTick}`}
                className={`text-3xl font-extrabold leading-tight text-ts-lime ${
                  scoreBumpTick > 0 ? 'anim-hud-bump' : ''
                }`}
              >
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
              <span className="text-ts-cyan">
                {purrHintsEarned > 0 ? `+${purrHintsEarned}` : `${purrProgress}/${PURR_METER_MAX}`}
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-void">
              <div
                className="h-full rounded-full bg-ts-cyan transition-all duration-300"
                style={{ width: `${(purrProgress / PURR_METER_MAX) * 100}%` }}
              />
            </div>
            <p className="mt-1 text-xs font-medium text-ts-lime-muted">
              {t(locale, 'match3.tip')}
            </p>
          </div>

          <button
            type="button"
            onClick={handleRestart}
            className="touch-btn w-full rounded-2xl border border-ts-purple bg-graphite-raised px-4 text-sm font-extrabold text-ts-lime hover:bg-purple-surface"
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
          <h1 id="oom-title" className="text-2xl font-extrabold text-ts-lime">
            {t(locale, 'match3.oom_title')}
          </h1>
          <p className="text-base font-medium text-ts-lime-muted">
            {t(locale, 'match3.oom_body')}
          </p>
          <div className="mt-2 flex w-full flex-col gap-3">
            <button
              type="button"
              autoFocus
              onClick={handleRestart}
              className="touch-btn w-full rounded-2xl border-2 border-void bg-ts-lime px-6 py-3 text-lg font-extrabold text-void"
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

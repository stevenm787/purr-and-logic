import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  clearConflictingNotes,
  computeConflicts,
  generateSudoku,
  getSmartHint,
  isSudokuSolved,
} from '../engines/sudoku';
import { soundEngine } from '../assets/audio/soundEngine';
import { t } from '../i18n';
import type {
  Coord,
  Locale,
  SudokuCell,
  SudokuHint,
  SudokuLevelConfig,
} from '../types/game';

interface SudokuViewProps {
  config: SudokuLevelConfig;
  locale: Locale;
  savedPurrHints: number;
  gentleErrorHighlight: boolean;
  soundEnabled: boolean;
  onSpendPurrHint: () => void;
  onToggleGentleErrors: () => void;
  onToggleSound: () => void;
  onToggleLocale: () => void;
  onBackHome: () => void;
  onComplete: (stars: 1 | 2 | 3) => void;
}

function cloneCells(cells: SudokuCell[][]): SudokuCell[][] {
  return cells.map((r) => r.map((c) => ({ ...c, notes: [...c.notes] })));
}

export const SudokuView: React.FC<SudokuViewProps> = ({
  config,
  locale,
  savedPurrHints,
  gentleErrorHighlight,
  soundEnabled,
  onSpendPurrHint,
  onToggleGentleErrors,
  onToggleSound,
  onToggleLocale,
  onBackHome,
  onComplete,
}) => {
  const { size, boxRows, boxCols } = config;
  const completedRef = useRef(false);

  const [cells, setCells] = useState<SudokuCell[][]>(
    () =>
      generateSudoku({
        size,
        clues: config.clues,
        seed: config.seed,
        difficulty: config.difficulty,
      }).cells
  );
  const [history, setHistory] = useState<SudokuCell[][][]>([]);
  const [selected, setSelected] = useState<Coord | null>(null);
  const [lockedDigit, setLockedDigit] = useState<number | null>(null);
  const [notesMode, setNotesMode] = useState(false);
  const [activeHint, setActiveHint] = useState<SudokuHint | null>(null);
  const [hintsUsed, setHintsUsed] = useState(0);

  const selectedValue = useMemo(() => {
    if (lockedDigit !== null) return lockedDigit;
    if (!selected) return null;
    return cells[selected.row]?.[selected.col]?.value ?? null;
  }, [cells, lockedDigit, selected]);

  const applyDigitToCell = useCallback(
    (row: number, col: number, digit: number | null) => {
      if (completedRef.current) return;
      const target = cells[row][col];
      if (target.isGiven) return;

      soundEngine.unlock();
      setActiveHint(null);

      // Save undo snapshot
      setHistory((prev) => [...prev.slice(-39), cloneCells(cells)]);

      if (notesMode && digit !== null) {
        soundEngine.pencil();
        const next = cloneCells(cells);
        const cur = next[row][col];
        if (cur.value !== null) {
          cur.value = null;
        }
        cur.notes = cur.notes.includes(digit)
          ? cur.notes.filter((n) => n !== digit)
          : [...cur.notes, digit].sort((a, b) => a - b);
        setCells(computeConflicts(next, size));
        return;
      }

      soundEngine.tap();
      let next = cloneCells(cells);
      next[row][col].value = digit;
      if (digit !== null) {
        next[row][col].notes = [];
        // Auto-clear conflicting pencil marks in row/col/box when placing a valid digit
        if (digit === next[row][col].solution) {
          next = clearConflictingNotes(next, row, col, digit, size);
        }
      }
      next = computeConflicts(next, size);
      setCells(next);

      if (isSudokuSolved(next)) {
        completedRef.current = true;
        const stars: 1 | 2 | 3 = hintsUsed === 0 ? 3 : hintsUsed <= 2 ? 2 : 1;
        window.setTimeout(() => onComplete(stars), 260);
      }
    },
    [cells, hintsUsed, notesMode, onComplete, size]
  );

  const handleCellPress = (row: number, col: number) => {
    soundEngine.unlock();
    soundEngine.tap();
    setSelected({ row, col });
    if (lockedDigit !== null && !cells[row][col].isGiven) {
      applyDigitToCell(row, col, lockedDigit);
    }
  };

  const handlePadPress = (digit: number) => {
    soundEngine.unlock();
    if (lockedDigit === digit) {
      setLockedDigit(null);
      soundEngine.tap();
      return;
    }
    if (selected && !cells[selected.row][selected.col].isGiven && lockedDigit === null) {
      applyDigitToCell(selected.row, selected.col, digit);
    } else {
      setLockedDigit(digit);
      soundEngine.tap();
    }
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    soundEngine.tap();
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setCells(prev);
    setActiveHint(null);
  };

  const handleErase = () => {
    if (!selected) return;
    applyDigitToCell(selected.row, selected.col, null);
  };

  const handleFreeSmartHint = () => {
    soundEngine.unlock();
    const hint = getSmartHint(cells, size);
    if (!hint) return;
    soundEngine.hint();
    setSelected({ row: hint.row, col: hint.col });
    setActiveHint(hint);
    setHintsUsed((h) => h + 1);
  };

  const handleUsePurrHint = () => {
    if (savedPurrHints <= 0) return;
    const hint = activeHint ?? getSmartHint(cells, size);
    if (!hint) return;
    soundEngine.purr();
    onSpendPurrHint();
    setSelected({ row: hint.row, col: hint.col });
    setNotesMode(false);
    applyDigitToCell(hint.row, hint.col, hint.value);
  };

  const handleRestart = () => {
    soundEngine.tap();
    completedRef.current = false;
    setHistory([]);
    setSelected(null);
    setLockedDigit(null);
    setNotesMode(false);
    setActiveHint(null);
    setHintsUsed(0);
    setCells(
      generateSudoku({
        size,
        clues: config.clues,
        seed: config.seed + Math.floor(Math.random() * 50),
        difficulty: config.difficulty,
      }).cells
    );
  };

  // Keyboard support for easy desktop testing / iPad Smart Keyboard
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key >= '1' && e.key <= String(size)) {
        if (selected && !cells[selected.row][selected.col].isGiven) {
          applyDigitToCell(selected.row, selected.col, Number(e.key));
        }
      } else if (e.key === 'Backspace' || e.key === 'Delete') {
        if (selected) applyDigitToCell(selected.row, selected.col, null);
      } else if (e.key.toLowerCase() === 'n') {
        setNotesMode((m) => !m);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [applyDigitToCell, cells, selected, size]);

  const hintMessage = (hint: SudokuHint): string => {
    const params = {
      row: hint.row + 1,
      col: hint.col + 1,
      value: hint.value,
      unit: hint.unitIndex ?? 1,
    };
    if (hint.reason === 'naked_single') return t(locale, 'sudoku.hint_naked_single', params);
    if (hint.reason === 'hidden_single_row') return t(locale, 'sudoku.hint_hidden_row', params);
    if (hint.reason === 'hidden_single_col') return t(locale, 'sudoku.hint_hidden_col', params);
    if (hint.reason === 'hidden_single_box') return t(locale, 'sudoku.hint_hidden_box', params);
    return t(locale, 'sudoku.hint_deduction', params);
  };

  const digits = Array.from({ length: size }, (_, i) => i + 1);
  const hasAnyConflict =
    gentleErrorHighlight && cells.some((row) => row.some((c) => c.hasConflict));

  const subGridCols = size === 4 ? 2 : 3;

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
            {t(locale, `sudoku.difficulty.${config.difficulty}` as const)}
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleGentleErrors}
            aria-pressed={gentleErrorHighlight}
            aria-label={t(
              locale,
              gentleErrorHighlight ? 'common.errors_on' : 'common.errors_off'
            )}
            className="touch-btn rounded-xl border border-ts-purple/70 bg-graphite-raised px-3 text-sm font-bold text-ts-lavender"
          >
            {gentleErrorHighlight ? '!' : '○'}
          </button>
          <button
            type="button"
            onClick={onToggleSound}
            aria-pressed={soundEnabled}
            aria-label={t(locale, soundEnabled ? 'common.sound_on' : 'common.sound_off')}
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

      {/* Main Layout: Landscape (board left, pad right) | Portrait (board center, pad bottom) */}
      <main className="flex flex-1 flex-col items-center justify-center gap-3 overflow-hidden p-3 landscape:flex-row landscape:items-center landscape:justify-center landscape:gap-5">
        <style>{`
          .sudoku-board-box {
            width: min(calc(100vw - 24px), calc(100dvh - 340px), 610px);
            height: min(calc(100vw - 24px), calc(100dvh - 340px), 610px);
          }
          @media (orientation: landscape) {
            .sudoku-board-box {
              width: min(calc(100dvh - 96px), calc(100vw - 416px), 660px);
              height: min(calc(100dvh - 96px), calc(100vw - 416px), 660px);
            }
          }
        `}</style>

        {/* Sudoku Grid */}
        <section
          aria-label={t(locale, 'common.mode_sudoku')}
          className="sudoku-board-box shrink-0 overflow-hidden rounded-2xl border-[3px] border-ts-purple bg-graphite p-1 shadow-[0_0_32px_rgba(155,92,255,0.2)]"
        >
          <div
            className="grid h-full w-full"
            style={{
              gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))`,
              gridTemplateRows: `repeat(${size}, minmax(0, 1fr))`,
            }}
          >
            {cells.map((row, r) =>
              row.map((cell, c) => {
                const isSelected = selected?.row === r && selected?.col === c;
                const isHintTarget = activeHint?.row === r && activeHint?.col === c;
                const sameRow = selected?.row === r;
                const sameCol = selected?.col === c;
                const sameBox =
                  selected !== null &&
                  Math.floor(selected.row / boxRows) === Math.floor(r / boxRows) &&
                  Math.floor(selected.col / boxCols) === Math.floor(c / boxCols);
                const isPeer = !isSelected && (sameRow || sameCol || sameBox);
                const isMatchingDigit =
                  !isSelected &&
                  selectedValue !== null &&
                  cell.value === selectedValue;
                const showConflict = gentleErrorHighlight && cell.hasConflict;

                const thickRight = (c + 1) % boxCols === 0 && c !== size - 1;
                const thickBottom = (r + 1) % boxRows === 0 && r !== size - 1;

                let bgClass = 'bg-graphite';
                if (isHintTarget) bgClass = 'bg-[#0E363E]';
                else if (isSelected) bgClass = 'bg-purple-surface';
                else if (showConflict) bgClass = 'bg-ts-conflict-bg';
                else if (isMatchingDigit) bgClass = 'bg-lime-surface';
                else if (isPeer) bgClass = 'bg-graphite-raised';

                const textClass = showConflict
                  ? 'text-ts-conflict-fg'
                  : cell.isGiven
                    ? 'text-ts-lime'
                    : 'text-ts-lavender';

                return (
                  <button
                    key={`${r}-${c}`}
                    type="button"
                    data-r={r}
                    data-c={c}
                    aria-label={`${t(locale, 'sudoku.cell_aria', {
                      row: r + 1,
                      col: c + 1,
                    })}${cell.value ? `, ${cell.value}` : ''}${
                      cell.isGiven ? `, ${t(locale, 'sudoku.given')}` : ''
                    }${showConflict ? `, ${t(locale, 'sudoku.conflict')}` : ''}`}
                    aria-pressed={isSelected}
                    onClick={() => handleCellPress(r, c)}
                    className={`relative flex min-h-0 min-w-0 items-center justify-center border border-[#2D2740] transition-colors duration-100 ${bgClass} ${textClass} ${
                      thickRight ? 'border-r-[3px] border-r-ts-purple' : ''
                    } ${thickBottom ? 'border-b-[3px] border-b-ts-purple' : ''} ${
                      isSelected ? 'ring-2 ring-inset ring-ts-lime' : ''
                    } ${isHintTarget ? 'ring-2 ring-inset ring-ts-cyan' : ''}`}
                  >
                    {cell.value !== null ? (
                      <span
                        className={`leading-none ${
                          size === 4
                            ? 'text-4xl'
                            : size === 6
                              ? 'text-3xl'
                              : 'text-2xl sm:text-3xl'
                        } ${cell.isGiven ? 'font-extrabold' : 'font-bold'}`}
                      >
                        {cell.value}
                      </span>
                    ) : cell.notes.length > 0 ? (
                      <span
                        className="grid h-full w-full place-items-center p-0.5 text-[10px] font-bold leading-none text-ts-lime-muted sm:text-[11px]"
                        style={{
                          gridTemplateColumns: `repeat(${subGridCols}, minmax(0, 1fr))`,
                        }}
                      >
                        {digits.map((d) => (
                          <span key={d} className={cell.notes.includes(d) ? '' : 'opacity-0'}>
                            {d}
                          </span>
                        ))}
                      </span>
                    ) : null}

                    {/* Non-color conflict badge */}
                    {showConflict && (
                      <span
                        aria-hidden="true"
                        className="absolute right-0.5 top-0.5 text-[10px] font-black leading-none text-ts-conflict-fg"
                      >
                        !
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </section>

        {/* Controls, Tools, Hint Card & Number Pad */}
        <aside className="flex w-full max-w-[620px] shrink-0 flex-col gap-2.5 rounded-3xl border border-[#2D2740] bg-graphite p-3 landscape:w-[364px]">
          {/* Active Hint or Gentle Conflict Banner */}
          {(activeHint || hasAnyConflict) && (
            <div
              role="status"
              aria-live="polite"
              className={`rounded-2xl border px-3 py-2 text-xs font-bold leading-snug sm:text-sm ${
                activeHint
                  ? 'border-ts-cyan bg-cyan-surface text-ts-cyan'
                  : 'border-ts-conflict-fg bg-ts-conflict-bg text-ts-conflict-fg'
              }`}
            >
              {activeHint ? hintMessage(activeHint) : `! ${t(locale, 'sudoku.conflict_note')}`}
            </div>
          )}

          {/* Tool Row */}
          <div className="grid grid-cols-4 gap-2">
            <button
              type="button"
              onClick={handleUndo}
              disabled={history.length === 0}
              className="touch-btn flex-col gap-0.5 rounded-xl border border-ts-purple/70 bg-graphite-raised px-1.5 text-[11px] font-bold text-ts-lime disabled:opacity-40"
            >
              <span aria-hidden="true" className="text-base">↶</span>
              <span>{t(locale, 'sudoku.undo')}</span>
            </button>
            <button
              type="button"
              onClick={handleErase}
              className="touch-btn flex-col gap-0.5 rounded-xl border border-ts-purple/70 bg-graphite-raised px-1.5 text-[11px] font-bold text-ts-lime"
            >
              <span aria-hidden="true" className="text-base">⌫</span>
              <span>{t(locale, 'sudoku.erase')}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.tap();
                setNotesMode((m) => !m);
              }}
              aria-pressed={notesMode}
              className={`touch-btn flex-col gap-0.5 rounded-xl border-2 px-1.5 text-[11px] font-bold ${
                notesMode
                  ? 'border-ts-lime bg-lime-surface text-ts-lime'
                  : 'border-ts-purple/70 bg-graphite-raised text-ts-lavender'
              }`}
            >
              <span aria-hidden="true" className="text-base">✎</span>
              <span>{t(locale, 'sudoku.notes')}</span>
            </button>
            <button
              type="button"
              onClick={handleFreeSmartHint}
              className="touch-btn flex-col gap-0.5 rounded-xl border border-ts-cyan/80 bg-cyan-surface px-1.5 text-[11px] font-bold text-ts-cyan"
            >
              <span aria-hidden="true" className="text-base">✦</span>
              <span>{t(locale, 'sudoku.hint')}</span>
            </button>
          </div>

          {/* Number Pad (dual input: tap cell->digit OR tap digit to lock & rapid-fill) */}
          <div
            className="grid gap-2"
            style={{
              gridTemplateColumns:
                size === 4
                  ? 'repeat(4, minmax(0, 1fr))'
                  : size === 6
                    ? 'repeat(6, minmax(0, 1fr))'
                    : 'repeat(5, minmax(0, 1fr))',
            }}
          >
            {digits.map((d) => {
              const isLocked = lockedDigit === d;
              return (
                <button
                  key={d}
                  type="button"
                  aria-pressed={isLocked}
                  aria-label={`${d}${isLocked ? ` (${t(locale, 'sudoku.lock_mode')})` : ''}`}
                  onClick={() => handlePadPress(d)}
                  className={`touch-btn rounded-2xl border-2 text-2xl font-extrabold ${
                    isLocked
                      ? 'border-ts-cyan bg-ts-lime text-void shadow-[0_0_16px_rgba(170,255,0,0.4)]'
                      : 'border-ts-purple/80 bg-purple-surface text-ts-lime hover:border-ts-lime'
                  }`}
                >
                  {d}
                </button>
              );
            })}
            {size === 9 && (
              <button
                type="button"
                onClick={handleRestart}
                className="touch-btn rounded-2xl border border-[#2D2740] bg-graphite-raised px-1 text-[11px] font-bold leading-tight text-ts-lime-muted hover:border-ts-purple"
              >
                ↻ {t(locale, 'common.restart')}
              </button>
            )}
          </div>

          {/* Cross-mode Synergy: Purr-fect Auto-Fill Hint */}
          {savedPurrHints > 0 && (
            <button
              type="button"
              onClick={handleUsePurrHint}
              className="touch-btn w-full rounded-2xl border-2 border-void bg-ts-cyan px-4 text-sm font-extrabold text-void hover:brightness-110"
            >
              ✦ {t(locale, 'sudoku.purr_fill', { count: savedPurrHints })}
            </button>
          )}

          {size !== 9 && (
            <button
              type="button"
              onClick={handleRestart}
              className="touch-btn w-full rounded-2xl border border-[#2D2740] bg-graphite-raised px-4 text-sm font-bold text-ts-lime-muted hover:border-ts-purple"
            >
              ↻ {t(locale, 'common.restart')}
            </button>
          )}
        </aside>
      </main>
    </div>
  );
};

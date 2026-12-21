import { describe, expect, it } from 'vitest';
import { getLevelConfig } from '../levels';
import type { SudokuLevelConfig } from '../../types/game';
import {
  clearConflictingNotes,
  computeConflicts,
  countSolutions,
  generateSudoku,
  getSmartHint,
  isSudokuSolved,
} from './index';

describe('Sudoku Engine', () => {
  it('generates 4x4 mini-Sudoku with exactly 1 unique solution in < 150ms', () => {
    const t0 = performance.now();
    const g = generateSudoku({ size: 4, clues: 8, seed: 202601 });
    const dt = performance.now() - t0;

    expect(dt).toBeLessThan(150);
    expect(countSolutions(g.puzzle, 4, 2)).toBe(1);
    expect(g.cluesCount).toBeLessThanOrEqual(10);
  });

  it('generates 6x6 warm-up Sudoku with exactly 1 unique solution in < 150ms', () => {
    const t0 = performance.now();
    const g = generateSudoku({ size: 6, clues: 18, seed: 202604 });
    const dt = performance.now() - t0;

    expect(dt).toBeLessThan(150);
    expect(countSolutions(g.puzzle, 6, 2)).toBe(1);
  });

  it('generates 9x9 Easy, Medium, and Hard Sudoku with unique solutions in < 150ms', () => {
    for (const [label, clues, seed] of [
      ['easy', 42, 202606],
      ['medium', 34, 202610],
      ['hard', 28, 202616],
    ] as const) {
      const t0 = performance.now();
      const g = generateSudoku({ size: 9, clues, seed });
      const dt = performance.now() - t0;

      expect(dt, `9x9 ${label} took ${dt.toFixed(1)}ms`).toBeLessThan(150);
      expect(countSolutions(g.puzzle, 9, 2), `9x9 ${label} unique`).toBe(1);
    }
  });

  it('detects gentle conflicts and auto-clears peer pencil notes', () => {
    const g = generateSudoku({ size: 4, clues: 8, seed: 1234 });
    const cells = g.cells.map((row) => row.map((c) => ({ ...c })));

    // Find an empty cell
    const empty = cells.flat().find((c) => !c.isGiven)!;
    // Find a given digit in the same row
    const sameRowGiven = cells[empty.row].find((c) => c.isGiven)!;

    // Place conflicting digit
    cells[empty.row][empty.col].value = sameRowGiven.value;
    const withConflicts = computeConflicts(cells, 4);
    expect(withConflicts[empty.row][empty.col].hasConflict).toBe(true);
    expect(withConflicts[sameRowGiven.row][sameRowGiven.col].hasConflict).toBe(true);

    // Put a note matching empty.solution in another empty cell of same row/col/box
    const peer = cells.flat().find(
      (c) =>
        (c.row !== empty.row || c.col !== empty.col) &&
        !c.isGiven &&
        c.row === empty.row
    );
    if (peer) {
      cells[peer.row][peer.col].notes = [empty.solution, ((empty.solution) % 4) + 1];
      const cleared = clearConflictingNotes(cells, empty.row, empty.col, empty.solution, 4);
      expect(cleared[peer.row][peer.col].notes).not.toContain(empty.solution);
    }
  });

  it('returns logical smart hints and validates solved grid', () => {
    const g = generateSudoku({ size: 4, clues: 8, seed: 999 });
    const hint = getSmartHint(g.cells, 4);
    expect(hint).not.toBeNull();
    expect(hint!.value).toBe(g.cells[hint!.row][hint!.col].solution);

    const solvedCells = g.cells.map((row) =>
      row.map((c) => ({ ...c, value: c.solution, hasConflict: false }))
    );
    expect(isSudokuSolved(solvedCells)).toBe(true);
  });

  it('generates sampled Sudoku levels up to Level 1000 uniquely in < 150ms', () => {
    const sampleLevels = [6, 80, 150, 300, 500, 650, 800, 950, 1000];
    for (const lvl of sampleLevels) {
      const cfg = getLevelConfig(lvl) as SudokuLevelConfig;
      const t0 = performance.now();
      const g = generateSudoku({
        size: cfg.size,
        clues: cfg.clues,
        seed: cfg.seed,
        difficulty: cfg.difficulty,
      });
      const dt = performance.now() - t0;

      expect(dt, `Level ${lvl} (${cfg.difficulty}) took ${dt.toFixed(1)}ms`).toBeLessThan(150);
      expect(countSolutions(g.puzzle, cfg.size, 2), `Level ${lvl} unique`).toBe(1);
    }
  });
});

import type { SudokuCell, SudokuDifficulty } from '../../types/game';
import { createSeededRng } from '../match3/board';
import { countInitialNakedSingles, countSolutions, solveSudoku } from './solver';

export interface GenerateSudokuOptions {
  size: 4 | 6 | 9;
  clues: number;
  seed: number;
  difficulty?: SudokuDifficulty;
}

export interface GeneratedSudoku {
  size: 4 | 6 | 9;
  cells: SudokuCell[][];
  puzzle: number[];
  solution: number[];
  cluesCount: number;
}

const CARVE_MAX_NODES = 2500;

function shuffleArray<T>(arr: T[], next: () => number): T[] {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

/**
 * Builds a clue-removal order that balances remaining digit counts by peeling off
 * higher-frequency digits across interleaved shuffled rounds, reducing trivial singles.
 */
function buildBalancedOrder(solution: number[], size: number, next: () => number): number[] {
  const buckets = new Map<number, number[]>();
  for (let d = 1; d <= size; d++) {
    buckets.set(d, []);
  }
  for (let i = 0; i < solution.length; i++) {
    buckets.get(solution[i])?.push(i);
  }
  const shuffledDigits = shuffleArray(
    Array.from({ length: size }, (_, i) => i + 1),
    next
  );
  for (const d of shuffledDigits) {
    buckets.set(d, shuffleArray(buckets.get(d) ?? [], next));
  }

  const order: number[] = [];
  for (let round = 0; round < size; round++) {
    for (const d of shuffledDigits) {
      const bucket = buckets.get(d);
      if (bucket && round < bucket.length) {
        order.push(bucket[round]);
      }
    }
  }
  return order;
}

interface CarveResult {
  puzzle: number[];
  solution: number[];
  cluesCount: number;
}

function carveOnce(
  size: 4 | 6 | 9,
  targetClues: number,
  seed: number,
  balancedOrder: boolean
): CarveResult {
  const totalCells = size * size;
  const rng = createSeededRng(seed);

  const empty = new Array<number>(totalCells).fill(0);
  const solution = solveSudoku(empty, size, rng.next);
  if (!solution) {
    throw new Error(`Failed to generate base Sudoku solution for size ${size}`);
  }

  const puzzle = solution.slice();
  let currentClues = totalCells;
  const order = balancedOrder
    ? buildBalancedOrder(solution, size, rng.next)
    : shuffleArray(
        Array.from({ length: totalCells }, (_, i) => i),
        rng.next
      );

  for (const idx of order) {
    if (currentClues <= targetClues) break;
    if (puzzle[idx] === 0) continue;

    const saved = puzzle[idx];
    puzzle[idx] = 0;

    if (countSolutions(puzzle, size, 2, CARVE_MAX_NODES) !== 1) {
      puzzle[idx] = saved;
    } else {
      currentClues -= 1;
    }
  }

  // Second shuffled pass if carving stalled above targetClues
  if (currentClues > targetClues) {
    const secondOrder = shuffleArray(
      Array.from({ length: totalCells }, (_, i) => i).filter((i) => puzzle[i] !== 0),
      rng.next
    );
    for (const idx of secondOrder) {
      if (currentClues <= targetClues) break;
      const saved = puzzle[idx];
      puzzle[idx] = 0;
      if (countSolutions(puzzle, size, 2, CARVE_MAX_NODES) !== 1) {
        puzzle[idx] = saved;
      } else {
        currentClues -= 1;
      }
    }
  }

  return { puzzle, solution, cluesCount: currentClues };
}

/**
 * Generates a deterministic Sudoku puzzle with EXACTLY 1 unique solution
 * for 4x4, 6x6, or 9x9 grids, well under 150ms using bitmask MRV checks.
 */
export function generateSudoku(options: GenerateSudokuOptions): GeneratedSudoku {
  const { size, clues, seed, difficulty } = options;
  const totalCells = size * size;
  const targetClues = Math.min(totalCells - 1, Math.max(size, clues));

  let chosen: CarveResult;
  if (difficulty === 'master' && size === 9) {
    const a = carveOnce(size, targetClues, seed, true);
    const b = carveOnce(size, targetClues, seed + 31337, true);
    const scoreA = a.cluesCount * 100 + countInitialNakedSingles(a.puzzle, size);
    const scoreB = b.cluesCount * 100 + countInitialNakedSingles(b.puzzle, size);
    chosen = scoreA <= scoreB ? a : b;
  } else if (difficulty === 'expert' && size === 9) {
    chosen = carveOnce(size, targetClues, seed, true);
  } else {
    chosen = carveOnce(size, targetClues, seed, false);
  }

  const { puzzle, solution, cluesCount } = chosen;
  const cells: SudokuCell[][] = [];
  for (let r = 0; r < size; r++) {
    const row: SudokuCell[] = [];
    for (let c = 0; c < size; c++) {
      const idx = r * size + c;
      const val = puzzle[idx];
      row.push({
        row: r,
        col: c,
        value: val === 0 ? null : val,
        solution: solution[idx],
        isGiven: val !== 0,
        notes: [],
        hasConflict: false,
      });
    }
    cells.push(row);
  }

  return {
    size,
    cells,
    puzzle,
    solution,
    cluesCount,
  };
}

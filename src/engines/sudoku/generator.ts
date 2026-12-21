import type { SudokuCell } from '../../types/game';
import { createSeededRng } from '../match3/board';
import { countSolutions, solveSudoku } from './solver';

export interface GenerateSudokuOptions {
  size: 4 | 6 | 9;
  clues: number;
  seed: number;
}

export interface GeneratedSudoku {
  size: 4 | 6 | 9;
  cells: SudokuCell[][];
  puzzle: number[];
  solution: number[];
  cluesCount: number;
}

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
 * Generates a deterministic Sudoku puzzle with EXACTLY 1 unique solution
 * for 4x4, 6x6, or 9x9 grids, well under 150ms using bitmask MRV checks.
 */
export function generateSudoku(options: GenerateSudokuOptions): GeneratedSudoku {
  const { size, clues, seed } = options;
  const totalCells = size * size;
  const targetClues = Math.min(totalCells - 1, Math.max(size, clues));
  const rng = createSeededRng(seed);

  // Build full valid solution using seeded randomized backtracking
  const empty = new Array<number>(totalCells).fill(0);
  const solution = solveSudoku(empty, size, rng.next);
  if (!solution) {
    throw new Error(`Failed to generate base Sudoku solution for size ${size}`);
  }

  const puzzle = solution.slice();
  let currentClues = totalCells;
  const order = shuffleArray(
    Array.from({ length: totalCells }, (_, i) => i),
    rng.next
  );

  // Fast symmetrical-friendly carving with uniqueness enforcement
  for (const idx of order) {
    if (currentClues <= targetClues) break;
    if (puzzle[idx] === 0) continue;

    const saved = puzzle[idx];
    puzzle[idx] = 0;

    if (countSolutions(puzzle, size, 2) !== 1) {
      puzzle[idx] = saved;
    } else {
      currentClues -= 1;
    }
  }

  // If carving stalled above targetClues (rare on hard 9x9), try a second shuffled pass
  if (currentClues > targetClues) {
    const secondOrder = shuffleArray(
      Array.from({ length: totalCells }, (_, i) => i).filter((i) => puzzle[i] !== 0),
      rng.next
    );
    for (const idx of secondOrder) {
      if (currentClues <= targetClues) break;
      const saved = puzzle[idx];
      puzzle[idx] = 0;
      if (countSolutions(puzzle, size, 2) !== 1) {
        puzzle[idx] = saved;
      } else {
        currentClues -= 1;
      }
    }
  }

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
    cluesCount: currentClues,
  };
}

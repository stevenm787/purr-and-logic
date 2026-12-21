import type { SudokuCell, SudokuHint } from '../../types/game';
import { getSudokuBoxDims } from '../levels';

function popcount(x: number): number {
  let c = 0;
  let v = x;
  while (v !== 0) {
    v &= v - 1;
    c += 1;
  }
  return c;
}

export function gridIndex(r: number, c: number, size: number): number {
  return r * size + c;
}

export function boxIndex(
  r: number,
  c: number,
  size: number,
  boxRows: number,
  boxCols: number
): number {
  const boxesPerRow = size / boxCols;
  return Math.floor(r / boxRows) * boxesPerRow + Math.floor(c / boxCols);
}

interface BitState {
  rows: Int32Array;
  cols: Int32Array;
  boxes: Int32Array;
  allMask: number;
}

function initBitState(grid: number[], size: 4 | 6 | 9): BitState | null {
  const { boxRows, boxCols } = getSudokuBoxDims(size);
  const rows = new Int32Array(size);
  const cols = new Int32Array(size);
  const boxes = new Int32Array(size);
  const allMask = (1 << size) - 1;

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const val = grid[r * size + c];
      if (val === 0) continue;
      if (val < 1 || val > size) return null;
      const bit = 1 << (val - 1);
      const b = boxIndex(r, c, size, boxRows, boxCols);
      if ((rows[r] & bit) || (cols[c] & bit) || (boxes[b] & bit)) {
        return null;
      }
      rows[r] |= bit;
      cols[c] |= bit;
      boxes[b] |= bit;
    }
  }
  return { rows, cols, boxes, allMask };
}

function pickMRVCell(
  grid: number[],
  size: 4 | 6 | 9,
  boxRows: number,
  boxCols: number,
  state: BitState
): { idx: number; candidates: number } | null {
  let bestIdx = -1;
  let bestCount = size + 1;
  let bestCandidates = 0;

  for (let r = 0; r < size; r++) {
    const rMask = state.rows[r];
    for (let c = 0; c < size; c++) {
      const idx = r * size + c;
      if (grid[idx] !== 0) continue;
      const b = boxIndex(r, c, size, boxRows, boxCols);
      const used = rMask | state.cols[c] | state.boxes[b];
      const cand = state.allMask & ~used;
      if (cand === 0) return { idx, candidates: 0 };
      const count = popcount(cand);
      if (count < bestCount) {
        bestCount = count;
        bestIdx = idx;
        bestCandidates = cand;
        if (count === 1) return { idx: bestIdx, candidates: bestCandidates };
      }
    }
  }

  if (bestIdx === -1) return null; // Solved
  return { idx: bestIdx, candidates: bestCandidates };
}

/**
 * Counts solutions up to `limit` using bitmask MRV backtracking.
 * When `maxNodes` is supplied and exceeded, returns `limit` conservatively
 * so carving never compromises uniqueness or stalls on hard boards.
 */
export function countSolutions(
  inputGrid: number[],
  size: 4 | 6 | 9,
  limit = 2,
  maxNodes?: number
): number {
  const { boxRows, boxCols } = getSudokuBoxDims(size);
  const grid = inputGrid.slice();
  const state = initBitState(grid, size);
  if (!state) return 0;

  let found = 0;
  let nodes = 0;

  const dfs = () => {
    if (found >= limit) return;
    if (maxNodes !== undefined) {
      nodes += 1;
      if (nodes > maxNodes) {
        found = limit;
        return;
      }
    }
    const next = pickMRVCell(grid, size, boxRows, boxCols, state);
    if (!next) {
      found += 1;
      return;
    }
    if (next.candidates === 0) return;

    const r = Math.floor(next.idx / size);
    const c = next.idx % size;
    const b = boxIndex(r, c, size, boxRows, boxCols);
    let cand = next.candidates;

    while (cand !== 0 && found < limit) {
      const bit = cand & -cand;
      cand ^= bit;
      const val = 31 - Math.clz32(bit) + 1;

      grid[next.idx] = val;
      state.rows[r] |= bit;
      state.cols[c] |= bit;
      state.boxes[b] |= bit;

      dfs();

      grid[next.idx] = 0;
      state.rows[r] ^= bit;
      state.cols[c] ^= bit;
      state.boxes[b] ^= bit;
    }
  };

  dfs();
  return found;
}

/**
 * Counts how many empty cells have exactly 1 legal candidate (naked singles).
 */
export function countInitialNakedSingles(grid: number[], size: 4 | 6 | 9): number {
  const { boxRows, boxCols } = getSudokuBoxDims(size);
  const state = initBitState(grid, size);
  if (!state) return 0;

  let singles = 0;
  for (let r = 0; r < size; r++) {
    const rMask = state.rows[r];
    for (let c = 0; c < size; c++) {
      if (grid[r * size + c] !== 0) continue;
      const b = boxIndex(r, c, size, boxRows, boxCols);
      const used = rMask | state.cols[c] | state.boxes[b];
      const cand = state.allMask & ~used;
      if (popcount(cand) === 1) singles += 1;
    }
  }
  return singles;
}

export function solveSudoku(
  inputGrid: number[],
  size: 4 | 6 | 9,
  rng?: () => number
): number[] | null {
  const { boxRows, boxCols } = getSudokuBoxDims(size);
  const grid = inputGrid.slice();
  const state = initBitState(grid, size);
  if (!state) return null;

  const digits = Array.from({ length: size }, (_, i) => i + 1);

  const dfs = (): boolean => {
    const next = pickMRVCell(grid, size, boxRows, boxCols, state);
    if (!next) return true;
    if (next.candidates === 0) return false;

    const r = Math.floor(next.idx / size);
    const c = next.idx % size;
    const b = boxIndex(r, c, size, boxRows, boxCols);

    const options: number[] = [];
    for (const d of digits) {
      if (next.candidates & (1 << (d - 1))) options.push(d);
    }

    if (rng && options.length > 1) {
      for (let i = options.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        const tmp = options[i];
        options[i] = options[j];
        options[j] = tmp;
      }
    }

    for (const val of options) {
      const bit = 1 << (val - 1);
      grid[next.idx] = val;
      state.rows[r] |= bit;
      state.cols[c] |= bit;
      state.boxes[b] |= bit;

      if (dfs()) return true;

      grid[next.idx] = 0;
      state.rows[r] ^= bit;
      state.cols[c] ^= bit;
      state.boxes[b] ^= bit;
    }
    return false;
  };

  return dfs() ? grid : null;
}

export function computeConflicts(cells: SudokuCell[][], size: 4 | 6 | 9): SudokuCell[][] {
  const { boxRows, boxCols } = getSudokuBoxDims(size);
  const conflicts = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));

  // Mark peer duplicates
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const val = cells[r][c].value;
      if (val === null) continue;

      // Row check
      for (let cc = 0; cc < size; cc++) {
        if (cc !== c && cells[r][cc].value === val) {
          conflicts[r][c] = true;
          conflicts[r][cc] = true;
        }
      }
      // Col check
      for (let rr = 0; rr < size; rr++) {
        if (rr !== r && cells[rr][c].value === val) {
          conflicts[r][c] = true;
          conflicts[rr][c] = true;
        }
      }
      // Box check
      const br = Math.floor(r / boxRows) * boxRows;
      const bc = Math.floor(c / boxCols) * boxCols;
      for (let rr = br; rr < br + boxRows; rr++) {
        for (let cc = bc; cc < bc + boxCols; cc++) {
          if ((rr !== r || cc !== c) && cells[rr][cc].value === val) {
            conflicts[r][c] = true;
            conflicts[rr][cc] = true;
          }
        }
      }
    }
  }

  return cells.map((row, r) =>
    row.map((cell, c) => ({
      ...cell,
      hasConflict: conflicts[r][c],
    }))
  );
}

/**
 * Removes pencil notes for `digit` from all peers in the same row, column, and box.
 */
export function clearConflictingNotes(
  cells: SudokuCell[][],
  row: number,
  col: number,
  digit: number,
  size: 4 | 6 | 9
): SudokuCell[][] {
  const { boxRows, boxCols } = getSudokuBoxDims(size);
  const br = Math.floor(row / boxRows) * boxRows;
  const bc = Math.floor(col / boxCols) * boxCols;

  return cells.map((rArr, r) =>
    rArr.map((cell, c) => {
      if (r === row && c === col) return cell;
      const inSameBox = r >= br && r < br + boxRows && c >= bc && c < bc + boxCols;
      if (r === row || c === col || inSameBox) {
        if (cell.notes.includes(digit)) {
          return { ...cell, notes: cell.notes.filter((n) => n !== digit) };
        }
      }
      return cell;
    })
  );
}

export function isSudokuSolved(cells: SudokuCell[][]): boolean {
  for (const row of cells) {
    for (const cell of row) {
      if (cell.value === null || cell.value !== cell.solution || cell.hasConflict) {
        return false;
      }
    }
  }
  return true;
}

/**
 * Logical Smart Hint engine: finds Naked Singles, Hidden Singles (row/col/box),
 * or falls back to the most constrained empty cell's logical solution.
 */
export function getSmartHint(cells: SudokuCell[][], size: 4 | 6 | 9): SudokuHint | null {
  const { boxRows, boxCols } = getSudokuBoxDims(size);
  const flat = new Array<number>(size * size).fill(0);

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const val = cells[r][c].value;
      // Only treat non-conflicting values as logical constraints
      if (val !== null && val === cells[r][c].solution) {
        flat[r * size + c] = val;
      }
    }
  }

  const state = initBitState(flat, size);
  if (!state) return null;

  const getCandidates = (r: number, c: number): number[] => {
    if (flat[r * size + c] !== 0) return [];
    const b = boxIndex(r, c, size, boxRows, boxCols);
    const used = state.rows[r] | state.cols[c] | state.boxes[b];
    const mask = state.allMask & ~used;
    const out: number[] = [];
    for (let d = 1; d <= size; d++) {
      if (mask & (1 << (d - 1))) out.push(d);
    }
    return out;
  };

  // 1. Naked Single
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (cells[r][c].value !== null) continue;
      const cands = getCandidates(r, c);
      if (cands.length === 1) {
        return { row: r, col: c, value: cands[0], reason: 'naked_single' };
      }
    }
  }

  // 2. Hidden Single in Row
  for (let r = 0; r < size; r++) {
    for (let d = 1; d <= size; d++) {
      if (state.rows[r] & (1 << (d - 1))) continue;
      const spots: number[] = [];
      for (let c = 0; c < size; c++) {
        if (cells[r][c].value === null && getCandidates(r, c).includes(d)) {
          spots.push(c);
        }
      }
      if (spots.length === 1) {
        return { row: r, col: spots[0], value: d, reason: 'hidden_single_row', unitIndex: r + 1 };
      }
    }
  }

  // 3. Hidden Single in Column
  for (let c = 0; c < size; c++) {
    for (let d = 1; d <= size; d++) {
      if (state.cols[c] & (1 << (d - 1))) continue;
      const spots: number[] = [];
      for (let r = 0; r < size; r++) {
        if (cells[r][c].value === null && getCandidates(r, c).includes(d)) {
          spots.push(r);
        }
      }
      if (spots.length === 1) {
        return { row: spots[0], col: c, value: d, reason: 'hidden_single_col', unitIndex: c + 1 };
      }
    }
  }

  // 4. Hidden Single in Box
  const numBoxes = size;
  const boxesPerRow = size / boxCols;
  for (let b = 0; b < numBoxes; b++) {
    const startR = Math.floor(b / boxesPerRow) * boxRows;
    const startC = (b % boxesPerRow) * boxCols;
    for (let d = 1; d <= size; d++) {
      if (state.boxes[b] & (1 << (d - 1))) continue;
      const spots: { r: number; c: number }[] = [];
      for (let r = startR; r < startR + boxRows; r++) {
        for (let c = startC; c < startC + boxCols; c++) {
          if (cells[r][c].value === null && getCandidates(r, c).includes(d)) {
            spots.push({ r, c });
          }
        }
      }
      if (spots.length === 1) {
        return {
          row: spots[0].r,
          col: spots[0].c,
          value: d,
          reason: 'hidden_single_box',
          unitIndex: b + 1,
        };
      }
    }
  }

  // 5. Fallback: most constrained empty cell (or first incorrect cell)
  let best: { r: number; c: number; len: number } | null = null;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const cell = cells[r][c];
      if (cell.value === null) {
        const len = getCandidates(r, c).length;
        if (!best || len < best.len) {
          best = { r, c, len };
        }
      }
    }
  }

  if (best) {
    return {
      row: best.r,
      col: best.c,
      value: cells[best.r][best.c].solution,
      reason: 'deduction',
    };
  }

  // If board is full but has a mistake, point to the first wrong cell
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const cell = cells[r][c];
      if (!cell.isGiven && cell.value !== cell.solution) {
        return { row: r, col: c, value: cell.solution, reason: 'deduction' };
      }
    }
  }

  return null;
}

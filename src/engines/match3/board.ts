import type { CatBreed, CatTile, Coord, PowerUpType } from '../../types/game';
import { hasValidMoves } from './gravity';

export interface Rng {
  next: () => number;
  int: (max: number) => number;
  pick: <T>(items: readonly T[]) => T;
}

export function createSeededRng(seed: number): Rng {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (max: number) => Math.floor(next() * max),
    pick: <T>(items: readonly T[]) => items[Math.floor(next() * items.length)],
  };
}

let tileCounter = 1;

export function resetTileIdCounter(start = 1): void {
  tileCounter = start;
}

export function nextTileId(prefix = 'cat'): string {
  const id = `${prefix}-${tileCounter}`;
  tileCounter += 1;
  return id;
}

export function cloneBoard(board: CatTile[][]): CatTile[][] {
  return board.map((row) => row.map((tile) => ({ ...tile })));
}

export function getCushionMask(board: CatTile[][]): boolean[][] {
  return board.map((row) => row.map((tile) => Boolean(tile.hasCushion)));
}

export function countRemainingCushions(board: CatTile[][]): number {
  let count = 0;
  for (const row of board) {
    for (const tile of row) {
      if (tile.hasCushion) count += 1;
    }
  }
  return count;
}

export function createTile(
  breed: CatBreed,
  row: number,
  col: number,
  powerUp: PowerUpType = 'none',
  hasCushion = false,
  id?: string
): CatTile {
  return {
    id: id ?? nextTileId(),
    breed,
    powerUp,
    row,
    col,
    hasCushion: hasCushion || undefined,
  };
}

export interface CreateBoardOptions {
  size: number;
  breeds: CatBreed[];
  seed: number;
  cushionCoords?: Coord[];
  zenStartBomb?: boolean;
}

function createsImmediateMatch(
  board: (CatTile | null)[][],
  row: number,
  col: number,
  breed: CatBreed
): boolean {
  // Check 2 left
  if (
    col >= 2 &&
    board[row][col - 1]?.breed === breed &&
    board[row][col - 2]?.breed === breed
  ) {
    return true;
  }
  // Check 2 up
  if (
    row >= 2 &&
    board[row - 1][col]?.breed === breed &&
    board[row - 2][col]?.breed === breed
  ) {
    return true;
  }
  return false;
}

export function createBoard(options: CreateBoardOptions): CatTile[][] {
  const { size, breeds, seed, cushionCoords = [], zenStartBomb = false } = options;
  const rng = createSeededRng(seed);
  const cushionSet = new Set(cushionCoords.map((c) => `${c.row},${c.col}`));

  let board: CatTile[][] = [];

  for (let attempt = 0; attempt < 25; attempt++) {
    const draft: (CatTile | null)[][] = Array.from({ length: size }, () =>
      Array.from({ length: size }, () => null)
    );

    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const candidates = breeds.filter((b) => !createsImmediateMatch(draft, r, c, b));
        const breed = candidates.length > 0 ? rng.pick(candidates) : rng.pick(breeds);
        const hasCushion = cushionSet.has(`${r},${c}`);
        draft[r][c] = createTile(breed, r, c, 'none', hasCushion);
      }
    }

    board = draft as CatTile[][];
    if (hasValidMoves(board)) {
      break;
    }
  }

  // Fallback guarantee: force a valid move if extremely unlucky
  if (!hasValidMoves(board) && size >= 4) {
    const targetBreed = breeds[0];
    board[0][0].breed = targetBreed;
    board[0][1].breed = targetBreed;
    board[1][2].breed = targetBreed;
  }

  // Cross-mode Synergy: Sudoku completion grants 1 free Yarn Bomb at center
  if (zenStartBomb) {
    const centerR = Math.floor(size / 2);
    const centerC = Math.floor(size / 2);
    board[centerR][centerC] = {
      ...board[centerR][centerC],
      powerUp: 'yarn_bomb',
    };
  }

  return board;
}

export function areAdjacent(a: Coord, b: Coord): boolean {
  const dr = Math.abs(a.row - b.row);
  const dc = Math.abs(a.col - b.col);
  return dr + dc === 1;
}

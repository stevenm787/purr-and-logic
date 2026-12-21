import type { CatBreed, CatTile, Coord } from '../../types/game';
import { cloneBoard, createTile, getCushionMask, type Rng } from './board';
import { findMatches } from './matcher';

export function applyGravityAndRefill(
  boardWithHoles: (CatTile | null)[][],
  cushionMask: boolean[][],
  breeds: CatBreed[],
  rng: Rng
): CatTile[][] {
  const size = boardWithHoles.length;
  const result: CatTile[][] = Array.from({ length: size }, () =>
    new Array<CatTile>(size)
  );

  for (let c = 0; c < size; c++) {
    let writeRow = size - 1;

    // Drop existing tiles downward, preserving tile id and power-up
    for (let r = size - 1; r >= 0; r--) {
      const tile = boardWithHoles[r][c];
      if (tile !== null) {
        result[writeRow][c] = {
          ...tile,
          row: writeRow,
          col: c,
          hasCushion: cushionMask[writeRow]?.[c] ? true : undefined,
        };
        writeRow -= 1;
      }
    }

    // Refill empty slots at top with fresh cat tiles
    for (let r = writeRow; r >= 0; r--) {
      const breed = rng.pick(breeds);
      result[r][c] = createTile(
        breed,
        r,
        c,
        'none',
        Boolean(cushionMask[r]?.[c])
      );
    }
  }

  return result;
}

export function findValidMove(board: CatTile[][]): [Coord, Coord] | null {
  const size = board.length;
  const dirs: [number, number][] = [
    [0, 1],
    [1, 0],
  ];

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      for (const [dr, dc] of dirs) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= size || nc >= size) continue;

        const a = board[r][c];
        const b = board[nr][nc];

        // Any rainbow swap or dual power-up swap is always valid
        if (
          a.powerUp === 'catnip_rainbow' ||
          b.powerUp === 'catnip_rainbow' ||
          (a.powerUp !== 'none' && b.powerUp !== 'none')
        ) {
          return [
            { row: r, col: c },
            { row: nr, col: nc },
          ];
        }

        if (a.breed === b.breed) continue;

        // Test virtual swap
        const test = cloneBoard(board);
        test[r][c] = { ...b, row: r, col: c };
        test[nr][nc] = { ...a, row: nr, col: nc };

        if (findMatches(test).length > 0) {
          return [
            { row: r, col: c },
            { row: nr, col: nc },
          ];
        }
      }
    }
  }

  return null;
}

export function hasValidMoves(board: CatTile[][]): boolean {
  return findValidMove(board) !== null;
}

/**
 * "Cat Nap Shuffle": reshuffles breeds/tiles with zero penalty, preserving
 * fixed cushions and existing power-ups, guaranteeing zero immediate matches
 * and at least 1 valid move.
 */
export function shuffleBoard(
  board: CatTile[][],
  breeds: CatBreed[],
  rng: Rng
): CatTile[][] {
  const size = board.length;
  const cushions = getCushionMask(board);
  const flatTiles = board.flat().map((t) => ({ ...t }));

  for (let attempt = 0; attempt < 30; attempt++) {
    // Fisher-Yates shuffle
    for (let i = flatTiles.length - 1; i > 0; i--) {
      const j = rng.int(i + 1);
      const tmp = flatTiles[i];
      flatTiles[i] = flatTiles[j];
      flatTiles[j] = tmp;
    }

    const candidate: CatTile[][] = [];
    for (let r = 0; r < size; r++) {
      const row: CatTile[] = [];
      for (let c = 0; c < size; c++) {
        const tile = flatTiles[r * size + c];
        row.push({
          ...tile,
          row: r,
          col: c,
          hasCushion: cushions[r][c] ? true : undefined,
        });
      }
      candidate.push(row);
    }

    if (findMatches(candidate).length === 0 && hasValidMoves(candidate)) {
      return candidate;
    }
  }

  // Deterministic fallback: rebuild clean non-matching board while keeping power-ups
  const result = cloneBoard(board);
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const forbidden = new Set<CatBreed>();
      if (c >= 2 && result[r][c - 1].breed === result[r][c - 2].breed) {
        forbidden.add(result[r][c - 1].breed);
      }
      if (r >= 2 && result[r - 1][c].breed === result[r - 2][c].breed) {
        forbidden.add(result[r - 1][c].breed);
      }
      const allowed = breeds.filter((b) => !forbidden.has(b));
      result[r][c].breed = rng.pick(allowed.length > 0 ? allowed : breeds);
      result[r][c].hasCushion = cushions[r][c] ? true : undefined;
    }
  }

  if (!hasValidMoves(result) && size >= 4) {
    const targetBreed = breeds[0];
    result[0][0].breed = targetBreed;
    result[0][1].breed = targetBreed;
    result[1][2].breed = targetBreed;
  }

  return result;
}

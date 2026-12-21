import { describe, expect, it } from 'vitest';
import { CORE_BREEDS, ALL_BREEDS } from '../levels';
import {
  createBoard,
  createSeededRng,
  createTile,
  findMatches,
  hasValidMoves,
  resolveSwap,
  shuffleBoard,
  countRemainingCushions,
} from './index';
import type { CatBreed, CatTile } from '../../types/game';

function buildGrid(breeds: CatBreed[][]): CatTile[][] {
  return breeds.map((row, r) =>
    row.map((breed, c) => createTile(breed, r, c, 'none', false, `t-${r}-${c}`))
  );
}

describe('Match-3 Engine', () => {
  it('generates 50 boards with zero pre-existing matches and >= 1 valid move', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const size = seed % 2 === 0 ? 8 : 7;
      const breeds = seed % 3 === 0 ? ALL_BREEDS : CORE_BREEDS;
      const board = createBoard({ size, breeds, seed: seed * 101 });
      expect(findMatches(board)).toHaveLength(0);
      expect(hasValidMoves(board)).toBe(true);
    }
  });

  it('places a free Yarn Bomb when Zen Start bonus is active', () => {
    const board = createBoard({
      size: 8,
      breeds: CORE_BREEDS,
      seed: 42,
      zenStartBomb: true,
    });
    expect(board[4][4].powerUp).toBe('yarn_bomb');
  });

  it('detects 4-in-line -> Zoomies, L/T -> Yarn Bomb, 5-in-line -> Catnip Rainbow', () => {
    // 4 horizontal
    const h4 = buildGrid([
      ['ginger', 'ginger', 'ginger', 'ginger', 'tuxedo'],
      ['siamese', 'calico', 'russian_blue', 'tuxedo', 'calico'],
      ['calico', 'siamese', 'tuxedo', 'russian_blue', 'siamese'],
      ['tuxedo', 'russian_blue', 'calico', 'siamese', 'tuxedo'],
      ['siamese', 'calico', 'russian_blue', 'tuxedo', 'calico'],
    ]);
    const g4 = findMatches(h4);
    expect(g4).toHaveLength(1);
    expect(g4[0].spawnPowerUp).toBe('zoomies_h');

    // 5 vertical
    const v5 = buildGrid([
      ['tuxedo', 'ginger', 'siamese', 'calico', 'russian_blue'],
      ['tuxedo', 'siamese', 'calico', 'russian_blue', 'ginger'],
      ['tuxedo', 'calico', 'russian_blue', 'ginger', 'siamese'],
      ['tuxedo', 'russian_blue', 'ginger', 'siamese', 'calico'],
      ['tuxedo', 'ginger', 'siamese', 'calico', 'russian_blue'],
    ]);
    const g5 = findMatches(v5);
    expect(g5).toHaveLength(1);
    expect(g5[0].spawnPowerUp).toBe('catnip_rainbow');

    // L shape
    const lShape = buildGrid([
      ['siamese', 'siamese', 'siamese', 'ginger', 'calico'],
      ['siamese', 'tuxedo', 'calico', 'russian_blue', 'ginger'],
      ['siamese', 'calico', 'russian_blue', 'tuxedo', 'calico'],
      ['ginger', 'russian_blue', 'tuxedo', 'calico', 'russian_blue'],
      ['calico', 'ginger', 'russian_blue', 'tuxedo', 'ginger'],
    ]);
    const gL = findMatches(lShape);
    expect(gL).toHaveLength(1);
    expect(gL[0].spawnPowerUp).toBe('yarn_bomb');
  });

  it('triggers Zoomies + Yarn Bomb mega combo clearing 3 rows and 3 columns', () => {
    const grid = buildGrid([
      ['ginger', 'tuxedo', 'siamese', 'calico', 'russian_blue', 'ginger'],
      ['tuxedo', 'siamese', 'calico', 'russian_blue', 'ginger', 'tuxedo'],
      ['siamese', 'calico', 'russian_blue', 'ginger', 'tuxedo', 'siamese'],
      ['calico', 'russian_blue', 'ginger', 'tuxedo', 'siamese', 'calico'],
      ['russian_blue', 'ginger', 'tuxedo', 'siamese', 'calico', 'russian_blue'],
      ['ginger', 'tuxedo', 'siamese', 'calico', 'russian_blue', 'ginger'],
    ]);
    grid[2][2].powerUp = 'zoomies_h';
    grid[2][3].powerUp = 'yarn_bomb';

    const result = resolveSwap(
      grid,
      { row: 2, col: 2 },
      { row: 2, col: 3 },
      CORE_BREEDS,
      createSeededRng(77)
    );
    expect(result.valid).toBe(true);
    expect(result.steps[0].triggeredCombo).toBe('zoomies_bomb');
    // 3 rows of 6 (18) + 3 cols of 6 (18) - 9 overlap = 27 unique cells
    expect(result.steps[0].clearedCoords).toHaveLength(27);
  });

  it('keeps cushions anchored to coordinates and clears them when matched on top', () => {
    const grid = buildGrid([
      ['tuxedo', 'calico', 'siamese', 'russian_blue'],
      ['ginger', 'ginger', 'calico', 'ginger'],
      ['siamese', 'tuxedo', 'ginger', 'calico'],
      ['calico', 'siamese', 'tuxedo', 'russian_blue'],
    ]);
    grid[1][0].hasCushion = true;
    grid[1][1].hasCushion = true;
    grid[1][2].hasCushion = true;
    grid[0][0].hasCushion = true; // Should stay anchored at (0,0)

    const result = resolveSwap(
      grid,
      { row: 2, col: 2 },
      { row: 1, col: 2 },
      CORE_BREEDS,
      createSeededRng(9)
    );
    expect(result.valid).toBe(true);
    expect(result.steps[0].cushionsCleared.length).toBeGreaterThanOrEqual(3);
    expect(countRemainingCushions(result.finalBoard)).toBeLessThanOrEqual(1);
  });

  it('auto-shuffles a deadlocked board into a playable state without matches', () => {
    // Alternating checkerboard with 5 breeds produces zero valid moves
    const dead: CatTile[][] = [];
    for (let r = 0; r < 6; r++) {
      const row: CatTile[] = [];
      for (let c = 0; c < 6; c++) {
        const breed = CORE_BREEDS[(r * 2 + c) % CORE_BREEDS.length];
        row.push(createTile(breed, r, c));
      }
      dead.push(row);
    }
    expect(hasValidMoves(dead)).toBe(false);

    const shuffled = shuffleBoard(dead, CORE_BREEDS, createSeededRng(555));
    expect(findMatches(shuffled)).toHaveLength(0);
    expect(hasValidMoves(shuffled)).toBe(true);
  });
});

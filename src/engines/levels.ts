import type {
  CatBreed,
  Coord,
  LevelConfig,
  LoungeItem,
  Match3LevelConfig,
  SudokuLevelConfig,
} from '../types/game';

export const CORE_BREEDS: CatBreed[] = [
  'ginger',
  'tuxedo',
  'siamese',
  'calico',
  'russian_blue',
];

export const ALL_BREEDS: CatBreed[] = [...CORE_BREEDS, 'lilac_fold'];

export const TOTAL_FEATURED_LEVELS = 16;

export const LOUNGE_ITEMS: LoungeItem[] = [
  { id: 'windowsill', unlockLevel: 1, kind: 'item', nameKey: 'lounge.item.windowsill' },
  { id: 'portrait_ginger', unlockLevel: 2, kind: 'portrait', nameKey: 'cat.ginger', breed: 'ginger' },
  { id: 'cozy_rug', unlockLevel: 3, kind: 'item', nameKey: 'lounge.item.cozy_rug' },
  { id: 'portrait_siamese', unlockLevel: 4, kind: 'portrait', nameKey: 'cat.siamese', breed: 'siamese' },
  { id: 'scratching_post', unlockLevel: 5, kind: 'item', nameKey: 'lounge.item.scratching_post' },
  { id: 'portrait_lilac_fold', unlockLevel: 6, kind: 'portrait', nameKey: 'cat.lilac_fold', breed: 'lilac_fold' },
  { id: 'yarn_basket', unlockLevel: 7, kind: 'item', nameKey: 'lounge.item.yarn_basket' },
  { id: 'portrait_tuxedo', unlockLevel: 8, kind: 'portrait', nameKey: 'cat.tuxedo', breed: 'tuxedo' },
  { id: 'fairy_lights', unlockLevel: 9, kind: 'item', nameKey: 'lounge.item.fairy_lights' },
  { id: 'portrait_calico', unlockLevel: 10, kind: 'portrait', nameKey: 'cat.calico', breed: 'calico' },
  { id: 'cat_tree', unlockLevel: 11, kind: 'item', nameKey: 'lounge.item.cat_tree' },
  { id: 'portrait_russian_blue', unlockLevel: 12, kind: 'portrait', nameKey: 'cat.russian_blue', breed: 'russian_blue' },
];

export function getUnlockedItemForLevel(level: number): LoungeItem | undefined {
  return LOUNGE_ITEMS.find((item) => item.unlockLevel === level);
}

export function getSudokuBoxDims(size: 4 | 6 | 9): { boxRows: number; boxCols: number } {
  if (size === 4) return { boxRows: 2, boxCols: 2 };
  if (size === 6) return { boxRows: 2, boxCols: 3 };
  return { boxRows: 3, boxCols: 3 };
}

function buildCushionCoords(gridSize: 7 | 8, patternIndex: number): Coord[] {
  const coords: Coord[] = [];
  if (patternIndex === 0) {
    // Center cozy diamond (10 cushions on 8x8)
    const pairs: [number, number][] = [
      [2, 3], [2, 4],
      [3, 2], [3, 3], [3, 4], [3, 5],
      [4, 2], [4, 3], [4, 4], [4, 5],
    ];
    for (const [r, c] of pairs) {
      if (r < gridSize && c < gridSize) coords.push({ row: r, col: c });
    }
  } else if (patternIndex === 1) {
    // Twin paw mats (12 cushions)
    const pairs: [number, number][] = [
      [1, 1], [1, 2], [2, 1], [2, 2],
      [5, 5], [5, 6], [6, 5], [6, 6],
      [3, 3], [3, 4], [4, 3], [4, 4],
    ];
    for (const [r, c] of pairs) {
      if (r < gridSize && c < gridSize) coords.push({ row: r, col: c });
    }
  } else {
    // Cozy border ring (14 cushions)
    for (let c = 2; c <= 5; c++) {
      coords.push({ row: 2, col: c }, { row: 5, col: c });
    }
    for (let r = 3; r <= 4; r++) {
      coords.push({ row: r, col: 1 }, { row: r, col: 3 }, { row: r, col: 4 }, { row: r, col: 6 });
    }
  }
  return coords;
}

export function getLevelConfig(level: number): LevelConfig {
  const safeLevel = Math.max(1, Math.floor(level));

  // Even levels: Sudoku
  if (safeLevel % 2 === 0) {
    if (safeLevel === 2) {
      return {
        level: 2,
        mode: 'sudoku',
        size: 4,
        boxRows: 2,
        boxCols: 2,
        clues: 8,
        difficulty: 'mini',
        seed: 202600 + safeLevel * 97,
      } satisfies SudokuLevelConfig;
    }
    if (safeLevel === 4) {
      return {
        level: 4,
        mode: 'sudoku',
        size: 6,
        boxRows: 2,
        boxCols: 3,
        clues: 18,
        difficulty: 'warm_up',
        seed: 202600 + safeLevel * 97,
      } satisfies SudokuLevelConfig;
    }

    // Level 6+: 9x9 Easy -> Medium -> Hard
    const nineIdx = Math.floor((safeLevel - 6) / 2);
    if (nineIdx < 2) {
      return {
        level: safeLevel,
        mode: 'sudoku',
        size: 9,
        boxRows: 3,
        boxCols: 3,
        clues: 44 - nineIdx * 2, // 44, 42
        difficulty: 'easy',
        seed: 202600 + safeLevel * 131,
      } satisfies SudokuLevelConfig;
    }
    if (nineIdx < 5) {
      return {
        level: safeLevel,
        mode: 'sudoku',
        size: 9,
        boxRows: 3,
        boxCols: 3,
        clues: 36 - (nineIdx - 2) * 2, // 36, 34, 32
        difficulty: 'medium',
        seed: 202600 + safeLevel * 131,
      } satisfies SudokuLevelConfig;
    }
    return {
      level: safeLevel,
      mode: 'sudoku',
      size: 9,
      boxRows: 3,
      boxCols: 3,
      clues: Math.max(26, 30 - ((nineIdx - 5) % 3) * 2), // 30, 28, 26
      difficulty: 'hard',
      seed: 202600 + safeLevel * 131,
    } satisfies SudokuLevelConfig;
  }

  // Odd levels: Cat Match-3
  if (safeLevel === 1) {
    return {
      level: 1,
      mode: 'match3',
      gridSize: 7,
      breeds: CORE_BREEDS,
      maxMoves: 22,
      objective: { type: 'score', target: 1200 },
      cushionCoords: [],
      starThresholds: [1200, 1900, 2600],
      seed: 101000 + safeLevel * 53,
    } satisfies Match3LevelConfig;
  }

  if (safeLevel === 3) {
    return {
      level: 3,
      mode: 'match3',
      gridSize: 8,
      breeds: CORE_BREEDS,
      maxMoves: 24,
      objective: { type: 'collect', targets: { ginger: 14, siamese: 14 } },
      cushionCoords: [],
      starThresholds: [1600, 2500, 3400],
      seed: 101000 + safeLevel * 53,
    } satisfies Match3LevelConfig;
  }

  if (safeLevel === 5) {
    const cushions = buildCushionCoords(8, 0);
    return {
      level: 5,
      mode: 'match3',
      gridSize: 8,
      breeds: ALL_BREEDS,
      maxMoves: 26,
      objective: { type: 'cushions', target: cushions.length },
      cushionCoords: cushions,
      starThresholds: [1800, 2800, 3900],
      seed: 101000 + safeLevel * 53,
      introducesLilacFold: true,
    } satisfies Match3LevelConfig;
  }

  // Level 7+: Rotating variety (score / collector / cushions) with all 6 breeds
  const rotation = Math.floor((safeLevel - 7) / 2) % 3;
  const tier = Math.floor((safeLevel - 7) / 6);

  if (rotation === 0) {
    const target = 2400 + tier * 500;
    return {
      level: safeLevel,
      mode: 'match3',
      gridSize: 8,
      breeds: ALL_BREEDS,
      maxMoves: 26,
      objective: { type: 'score', target },
      cushionCoords: [],
      starThresholds: [target, Math.round(target * 1.45), Math.round(target * 1.9)],
      seed: 101000 + safeLevel * 71,
    };
  }

  if (rotation === 1) {
    const count = 16 + tier * 3;
    const b1 = ALL_BREEDS[(safeLevel + 1) % ALL_BREEDS.length];
    const b2 = ALL_BREEDS[(safeLevel + 4) % ALL_BREEDS.length];
    return {
      level: safeLevel,
      mode: 'match3',
      gridSize: 8,
      breeds: ALL_BREEDS,
      maxMoves: 28,
      objective: { type: 'collect', targets: { [b1]: count, [b2]: count } },
      cushionCoords: [],
      starThresholds: [2200 + tier * 300, 3200 + tier * 450, 4300 + tier * 600],
      seed: 101000 + safeLevel * 71,
    };
  }

  const cushions = buildCushionCoords(8, (tier % 2) + 1);
  return {
    level: safeLevel,
    mode: 'match3',
    gridSize: 8,
    breeds: ALL_BREEDS,
    maxMoves: 28,
    objective: { type: 'cushions', target: cushions.length },
    cushionCoords: cushions,
    starThresholds: [2200 + tier * 300, 3200 + tier * 450, 4400 + tier * 600],
    seed: 101000 + safeLevel * 71,
  };
}

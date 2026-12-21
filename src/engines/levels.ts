import type {
  CatBreed,
  Coord,
  LevelConfig,
  LoungeItem,
  Match3Difficulty,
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

export const MAX_LEVEL = 1000;
export const TOTAL_FEATURED_LEVELS = MAX_LEVEL;
export const LEVELS_PER_CHAPTER = 50;
export const TOTAL_CHAPTERS = MAX_LEVEL / LEVELS_PER_CHAPTER;

export function getChapterForLevel(level: number): number {
  const clamped = Math.min(MAX_LEVEL, Math.max(1, Math.floor(level)));
  return Math.ceil(clamped / LEVELS_PER_CHAPTER);
}

export function getChapterBounds(chapter: number): { start: number; end: number } {
  const clamped = Math.min(TOTAL_CHAPTERS, Math.max(1, Math.floor(chapter)));
  const start = (clamped - 1) * LEVELS_PER_CHAPTER + 1;
  const end = Math.min(MAX_LEVEL, clamped * LEVELS_PER_CHAPTER);
  return { start, end };
}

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

function createQuickRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function shuffleWithRng<T>(items: T[], next: () => number): T[] {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

function buildOnboardingDiamondCushions(gridSize: 7 | 8): Coord[] {
  // Center cozy diamond (10 cushions on 8x8)
  const pairs: [number, number][] = [
    [2, 3], [2, 4],
    [3, 2], [3, 3], [3, 4], [3, 5],
    [4, 2], [4, 3], [4, 4], [4, 5],
  ];
  const coords: Coord[] = [];
  for (const [r, c] of pairs) {
    if (r < gridSize && c < gridSize) coords.push({ row: r, col: c });
  }
  return coords;
}

/**
 * Generates deterministic 4-way mirror-symmetric cushion layouts for 8x8 boards.
 * Progresses from easier inner clusters to edge and corner cushions as cycle grows.
 */
function buildProgressiveCushions(
  gridSize: 8,
  targetCount: number,
  cycle: number,
  seed: number
): Coord[] {
  const rng = createQuickRng(seed);
  const inner: Coord[][] = [];
  const middle: Coord[][] = [];
  const edge: Coord[][] = [];
  const corner: Coord[][] = [];

  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const orbit: Coord[] = [
        { row: r, col: c },
        { row: r, col: gridSize - 1 - c },
        { row: gridSize - 1 - r, col: c },
        { row: gridSize - 1 - r, col: gridSize - 1 - c },
      ];
      if (r >= 2 && c >= 2) {
        inner.push(orbit);
      } else if (r >= 1 && c >= 1) {
        middle.push(orbit);
      } else if (r === 0 && c === 0) {
        corner.push(orbit);
      } else {
        edge.push(orbit);
      }
    }
  }

  const sInner = shuffleWithRng(inner, rng);
  const sMiddle = shuffleWithRng(middle, rng);
  const sEdge = shuffleWithRng(edge, rng);
  const sCorner = shuffleWithRng(corner, rng);

  let orderedOrbits: Coord[][];
  if (cycle < 40) {
    orderedOrbits = [...sInner, ...sMiddle, ...sEdge, ...sCorner];
  } else if (cycle < 110) {
    const mixed: Coord[][] = [];
    const maxLen = Math.max(sInner.length, sMiddle.length);
    for (let i = 0; i < maxLen; i++) {
      if (i < sInner.length) mixed.push(sInner[i]);
      if (i < sMiddle.length) mixed.push(sMiddle[i]);
    }
    orderedOrbits = [...mixed, ...sEdge, ...sCorner];
  } else {
    const mixedEdgeCorner = shuffleWithRng([...sEdge, ...sCorner], rng);
    const mixedCenter = shuffleWithRng([...sMiddle, ...sInner], rng);
    orderedOrbits = [...mixedEdgeCorner, ...mixedCenter];
  }

  const coords: Coord[] = [];
  for (const orbit of orderedOrbits) {
    for (const cell of orbit) {
      if (coords.length >= targetCount) return coords;
      coords.push(cell);
    }
  }
  return coords;
}

function getMatch3Difficulty(level: number): Match3Difficulty {
  if (level <= 79) return 'cozy';
  if (level <= 249) return 'playful';
  if (level <= 499) return 'clever';
  if (level <= 749) return 'tricky';
  if (level <= 899) return 'expert';
  return 'master';
}

export function getLevelConfig(level: number): LevelConfig {
  const safeLevel = Math.min(MAX_LEVEL, Math.max(1, Math.floor(level)));

  // Even levels: Sudoku (500 levels: 2..1000)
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

    // Level 6..1000: 9x9 Easy -> Medium -> Hard -> Expert -> Master
    const seed = 202600 + safeLevel * 131;
    if (safeLevel <= 80) {
      return {
        level: safeLevel,
        mode: 'sudoku',
        size: 9,
        boxRows: 3,
        boxCols: 3,
        clues: 44 - Math.floor(((safeLevel - 6) / 74) * 6), // 44 -> 38
        difficulty: 'easy',
        seed,
      } satisfies SudokuLevelConfig;
    }
    if (safeLevel <= 250) {
      return {
        level: safeLevel,
        mode: 'sudoku',
        size: 9,
        boxRows: 3,
        boxCols: 3,
        clues: 37 - Math.floor(((safeLevel - 82) / 168) * 5), // 37 -> 32
        difficulty: 'medium',
        seed,
      } satisfies SudokuLevelConfig;
    }
    if (safeLevel <= 500) {
      return {
        level: safeLevel,
        mode: 'sudoku',
        size: 9,
        boxRows: 3,
        boxCols: 3,
        clues: 31 - Math.floor(((safeLevel - 252) / 248) * 4), // 31 -> 27
        difficulty: 'hard',
        seed,
      } satisfies SudokuLevelConfig;
    }
    if (safeLevel <= 750) {
      return {
        level: safeLevel,
        mode: 'sudoku',
        size: 9,
        boxRows: 3,
        boxCols: 3,
        clues: 27 - Math.floor(((safeLevel - 502) / 248) * 2), // 27 -> 25
        difficulty: 'expert',
        seed,
      } satisfies SudokuLevelConfig;
    }
    return {
      level: safeLevel,
      mode: 'sudoku',
      size: 9,
      boxRows: 3,
      boxCols: 3,
      clues: 25 - Math.floor(((safeLevel - 752) / 248) * 2), // 25 -> 23
      difficulty: 'master',
      seed,
    } satisfies SudokuLevelConfig;
  }

  // Odd levels: Cat Match-3 (500 levels: 1..999)
  if (safeLevel === 1) {
    return {
      level: 1,
      mode: 'match3',
      gridSize: 7,
      breeds: CORE_BREEDS,
      maxMoves: 22,
      difficulty: 'cozy',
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
      difficulty: 'cozy',
      objective: { type: 'collect', targets: { ginger: 14, siamese: 14 } },
      cushionCoords: [],
      starThresholds: [1600, 2500, 3400],
      seed: 101000 + safeLevel * 53,
    } satisfies Match3LevelConfig;
  }

  if (safeLevel === 5) {
    const cushions = buildOnboardingDiamondCushions(8);
    return {
      level: 5,
      mode: 'match3',
      gridSize: 8,
      breeds: ALL_BREEDS,
      maxMoves: 26,
      difficulty: 'cozy',
      objective: { type: 'cushions', target: cushions.length },
      cushionCoords: cushions,
      starThresholds: [1800, 2800, 3900],
      seed: 101000 + safeLevel * 53,
      introducesLilacFold: true,
    } satisfies Match3LevelConfig;
  }

  // Level 7..999: Rotating variety (score / collector / cushions) with progressive difficulty
  const rotation = Math.floor((safeLevel - 7) / 2) % 3;
  const cycle = Math.floor((safeLevel - 7) / 6);
  const difficulty = getMatch3Difficulty(safeLevel);
  const seed = 101000 + safeLevel * 71;

  if (rotation === 0) {
    // Score levels: L7, L13, ..., L997 (cycle 0..165)
    const maxMoves = 26 - Math.floor((cycle * 8) / 165); // 26 -> 18
    const target = 2200 + cycle * 30; // 2200 -> 7150
    return {
      level: safeLevel,
      mode: 'match3',
      gridSize: 8,
      breeds: ALL_BREEDS,
      maxMoves,
      difficulty,
      objective: { type: 'score', target },
      cushionCoords: [],
      starThresholds: [target, Math.round(target * 1.35), Math.round(target * 1.75)],
      seed,
    } satisfies Match3LevelConfig;
  }

  if (rotation === 1) {
    // Collector levels: L9, L15, ..., L999 (cycle 0..165)
    const maxMoves = 28 - Math.floor((cycle * 8) / 165); // 28 -> 20
    const breedCount = cycle < 32 ? 2 : cycle < 99 ? 3 : 4;
    const totalCats = 32 + Math.floor((cycle * 64) / 165); // 32 -> 96
    const startIdx = (safeLevel + cycle) % ALL_BREEDS.length;
    const base = Math.floor(totalCats / breedCount);
    const rem = totalCats % breedCount;
    const targets: Partial<Record<CatBreed, number>> = {};

    for (let i = 0; i < breedCount; i++) {
      const breed = ALL_BREEDS[(startIdx + i) % ALL_BREEDS.length];
      targets[breed] = base + (i < rem ? 1 : 0);
    }

    const baseStar = 2200 + cycle * 26;
    return {
      level: safeLevel,
      mode: 'match3',
      gridSize: 8,
      breeds: ALL_BREEDS,
      maxMoves,
      difficulty,
      objective: { type: 'collect', targets },
      cushionCoords: [],
      starThresholds: [baseStar, Math.round(baseStar * 1.4), Math.round(baseStar * 1.85)],
      seed,
    } satisfies Match3LevelConfig;
  }

  // Cushion levels: L11, L17, ..., L995 (cycle 0..164)
  const maxMoves = 28 - Math.floor((cycle * 4) / 164); // 28 -> 24
  const cushionCount = 12 + Math.floor((cycle * 32) / 164); // 12 -> 44
  const cushions = buildProgressiveCushions(8, cushionCount, cycle, seed);
  const baseStar = 2200 + cycle * 28;
  return {
    level: safeLevel,
    mode: 'match3',
    gridSize: 8,
    breeds: ALL_BREEDS,
    maxMoves,
    difficulty,
    objective: { type: 'cushions', target: cushions.length },
    cushionCoords: cushions,
    starThresholds: [baseStar, Math.round(baseStar * 1.4), Math.round(baseStar * 1.85)],
    seed,
  } satisfies Match3LevelConfig;
}

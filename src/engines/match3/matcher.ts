import type {
  CascadeStep,
  CatBreed,
  CatTile,
  Coord,
  PowerUpType,
  SpawnedPowerUp,
} from '../../types/game';
import { areAdjacent, cloneBoard, type Rng } from './board';
import { applyGravityAndRefill } from './gravity';

export interface MatchRun {
  coords: Coord[];
  breed: CatBreed;
  orientation: 'h' | 'v';
}

export interface MatchGroup {
  coords: Coord[];
  breed: CatBreed;
  spawnPowerUp: PowerUpType;
  spawnCoord: Coord;
}

const key = (r: number, c: number) => `${r},${c}`;
const parseKey = (k: string): Coord => {
  const [r, c] = k.split(',').map(Number);
  return { row: r, col: c };
};

export function findRuns(board: CatTile[][]): MatchRun[] {
  const size = board.length;
  const runs: MatchRun[] = [];

  // Horizontal runs
  for (let r = 0; r < size; r++) {
    let start = 0;
    while (start < size) {
      const tile = board[r][start];
      if (!tile || tile.powerUp === 'catnip_rainbow') {
        start += 1;
        continue;
      }
      let end = start + 1;
      while (
        end < size &&
        board[r][end] &&
        board[r][end].powerUp !== 'catnip_rainbow' &&
        board[r][end].breed === tile.breed
      ) {
        end += 1;
      }
      if (end - start >= 3) {
        const coords: Coord[] = [];
        for (let c = start; c < end; c++) coords.push({ row: r, col: c });
        runs.push({ coords, breed: tile.breed, orientation: 'h' });
      }
      start = end;
    }
  }

  // Vertical runs
  for (let c = 0; c < size; c++) {
    let start = 0;
    while (start < size) {
      const tile = board[start][c];
      if (!tile || tile.powerUp === 'catnip_rainbow') {
        start += 1;
        continue;
      }
      let end = start + 1;
      while (
        end < size &&
        board[end][c] &&
        board[end][c].powerUp !== 'catnip_rainbow' &&
        board[end][c].breed === tile.breed
      ) {
        end += 1;
      }
      if (end - start >= 3) {
        const coords: Coord[] = [];
        for (let r = start; r < end; r++) coords.push({ row: r, col: c });
        runs.push({ coords, breed: tile.breed, orientation: 'v' });
      }
      start = end;
    }
  }

  return runs;
}

export function findMatches(
  board: CatTile[][],
  preferredCoords: Coord[] = []
): MatchGroup[] {
  const runs = findRuns(board);
  if (runs.length === 0) return [];

  // Merge intersecting runs of the same breed (L/T/cross shapes)
  const visited = new Array<boolean>(runs.length).fill(false);
  const groups: MatchGroup[] = [];

  for (let i = 0; i < runs.length; i++) {
    if (visited[i]) continue;
    visited[i] = true;
    const component: MatchRun[] = [runs[i]];
    const queue: MatchRun[] = [runs[i]];
    const cellSet = new Set(runs[i].coords.map((c) => key(c.row, c.col)));

    while (queue.length > 0) {
      const current = queue.shift()!;
      for (let j = 0; j < runs.length; j++) {
        if (visited[j] || runs[j].breed !== current.breed) continue;
        const intersects = runs[j].coords.some((c) => cellSet.has(key(c.row, c.col)));
        if (intersects) {
          visited[j] = true;
          component.push(runs[j]);
          queue.push(runs[j]);
          for (const c of runs[j].coords) cellSet.add(key(c.row, c.col));
        }
      }
    }

    const coords = Array.from(cellSet, parseKey);
    const hasH = component.some((r) => r.orientation === 'h');
    const hasV = component.some((r) => r.orientation === 'v');
    const longest = component.reduce((m, r) => Math.max(m, r.coords.length), 0);

    let spawnPowerUp: PowerUpType = 'none';
    if (longest >= 5) {
      spawnPowerUp = 'catnip_rainbow';
    } else if (hasH && hasV) {
      spawnPowerUp = 'yarn_bomb';
    } else if (longest === 4) {
      const fourRun = component.find((r) => r.coords.length === 4)!;
      // Horizontal match creates horizontal dash zoomies_h; vertical creates zoomies_v
      spawnPowerUp = fourRun.orientation === 'h' ? 'zoomies_h' : 'zoomies_v';
    }

    // Choose spawn anchor: prefer the player's swapped tile if inside this match group
    let spawnCoord = coords[Math.floor(coords.length / 2)];
    const preferred = preferredCoords.find((p) => cellSet.has(key(p.row, p.col)));
    if (preferred) {
      spawnCoord = preferred;
    } else if (hasH && hasV) {
      // Intersection coord for L/T shapes
      const counts = new Map<string, number>();
      for (const r of component) {
        for (const c of r.coords) {
          const k = key(c.row, c.col);
          counts.set(k, (counts.get(k) ?? 0) + 1);
        }
      }
      for (const [k, count] of counts.entries()) {
        if (count >= 2) {
          spawnCoord = parseKey(k);
          break;
        }
      }
    }

    groups.push({
      coords,
      breed: runs[i].breed,
      spawnPowerUp,
      spawnCoord,
    });
  }

  return groups;
}

function addPowerUpBlast(
  board: CatTile[][],
  origin: Coord,
  type: PowerUpType,
  toClear: Set<string>,
  rng: Rng,
  rainbowBreed?: CatBreed
): void {
  const size = board.length;
  const { row, col } = origin;

  if (type === 'zoomies_h') {
    for (let c = 0; c < size; c++) toClear.add(key(row, c));
  } else if (type === 'zoomies_v') {
    for (let r = 0; r < size; r++) toClear.add(key(r, col));
  } else if (type === 'yarn_bomb') {
    for (let r = Math.max(0, row - 1); r <= Math.min(size - 1, row + 1); r++) {
      for (let c = Math.max(0, col - 1); c <= Math.min(size - 1, col + 1); c++) {
        toClear.add(key(r, c));
      }
    }
  } else if (type === 'catnip_rainbow') {
    const targetBreed =
      rainbowBreed ??
      board[row][col]?.breed ??
      rng.pick(board.flat().map((t) => t.breed));
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (board[r][c].breed === targetBreed) {
          toClear.add(key(r, c));
        }
      }
    }
  }
}

function expandPowerUpChains(
  board: CatTile[][],
  initialClear: Set<string>,
  rng: Rng,
  rainbowTargetBreed?: CatBreed
): Set<string> {
  const cleared = new Set(initialClear);
  const detonated = new Set<string>();
  let changed = true;

  while (changed) {
    changed = false;
    for (const k of Array.from(cleared)) {
      if (detonated.has(k)) continue;
      const { row, col } = parseKey(k);
      const tile = board[row]?.[col];
      if (!tile || tile.powerUp === 'none') continue;
      detonated.add(k);
      const beforeSize = cleared.size;
      addPowerUpBlast(board, { row, col }, tile.powerUp, cleared, rng, rainbowTargetBreed);
      if (cleared.size > beforeSize) changed = true;
    }
  }

  return cleared;
}

function isZoomies(p: PowerUpType): boolean {
  return p === 'zoomies_h' || p === 'zoomies_v';
}

function applyClearAndBuildStep(
  boardBefore: CatTile[][],
  clearedCoordsSet: Set<string>,
  spawnedPowerUps: SpawnedPowerUp[],
  comboIndex: number,
  breeds: CatBreed[],
  rng: Rng,
  triggeredCombo?: string
): CascadeStep {
  const size = boardBefore.length;
  const boardWithHoles: (CatTile | null)[][] = boardBefore.map((row) =>
    row.map((t) => ({ ...t }))
  );

  const clearedCoords: Coord[] = [];
  const clearedBreeds: Partial<Record<CatBreed, number>> = {};
  const cushionsCleared: Coord[] = [];

  for (const k of clearedCoordsSet) {
    const { row, col } = parseKey(k);
    const tile = boardBefore[row][col];
    clearedCoords.push({ row, col });
    if (tile) {
      clearedBreeds[tile.breed] = (clearedBreeds[tile.breed] ?? 0) + 1;
      if (tile.hasCushion) {
        cushionsCleared.push({ row, col });
      }
    }
    boardWithHoles[row][col] = null;
  }

  // Track which cushion cells remain after this clear
  const cushionMask: boolean[][] = boardBefore.map((row, r) =>
    row.map((t, c) => Boolean(t.hasCushion) && !clearedCoordsSet.has(key(r, c)))
  );

  // Place newly synthesized power-ups onto the board before gravity runs
  for (const sp of spawnedPowerUps) {
    boardWithHoles[sp.row][sp.col] = {
      id: `pu-${sp.row}-${sp.col}-${comboIndex}-${rng.int(99999)}`,
      breed: sp.breed,
      powerUp: sp.powerUp,
      row: sp.row,
      col: sp.col,
      hasCushion: cushionMask[sp.row][sp.col] || undefined,
    };
  }

  const baseScore =
    clearedCoords.length * 40 +
    cushionsCleared.length * 60 +
    spawnedPowerUps.length * 90 +
    (triggeredCombo ? 220 : 0);
  const comboMultiplier = 1 + (comboIndex - 1) * 0.5;
  const scoreGained = Math.round(baseScore * comboMultiplier);

  const boardAfterRefill = applyGravityAndRefill(
    boardWithHoles,
    cushionMask,
    breeds,
    rng
  );

  // Sanity guard: keep board dimensions
  if (boardAfterRefill.length !== size) {
    throw new Error('Gravity returned inconsistent board dimensions');
  }

  return {
    boardBeforeClear: boardBefore.map((row) => row.map((t) => ({ ...t }))),
    clearedCoords,
    spawnedPowerUps,
    clearedBreeds,
    cushionsCleared,
    scoreGained,
    comboIndex,
    triggeredCombo,
    boardAfterRefill,
  };
}

export interface SwapResult {
  valid: boolean;
  steps: CascadeStep[];
  finalBoard: CatTile[][];
  totalScore: number;
  maxCombo: number;
}

export function resolveSwap(
  board: CatTile[][],
  a: Coord,
  b: Coord,
  breeds: CatBreed[],
  rng: Rng
): SwapResult {
  const size = board.length;
  if (
    !areAdjacent(a, b) ||
    a.row < 0 || a.row >= size || a.col < 0 || a.col >= size ||
    b.row < 0 || b.row >= size || b.col < 0 || b.col >= size
  ) {
    return { valid: false, steps: [], finalBoard: board, totalScore: 0, maxCombo: 0 };
  }

  const working = cloneBoard(board);
  const tileA = { ...working[a.row][a.col] };
  const tileB = { ...working[b.row][b.col] };

  // Swap tiles while keeping cushions anchored to their fixed board coordinates
  const cushionA = tileA.hasCushion;
  const cushionB = tileB.hasCushion;

  working[a.row][a.col] = { ...tileB, row: a.row, col: a.col, hasCushion: cushionA };
  working[b.row][b.col] = { ...tileA, row: b.row, col: b.col, hasCushion: cushionB };

  const pA = working[a.row][a.col].powerUp;
  const pB = working[b.row][b.col].powerUp;

  const steps: CascadeStep[] = [];
  let currentBoard = working;
  let totalScore = 0;
  let comboIndex = 0;

  // --- Special Swap Combos (Power-up + Power-up OR Catnip Rainbow + any cat) ---
  if (pA === 'catnip_rainbow' && pB === 'catnip_rainbow') {
    comboIndex = 1;
    const all = new Set<string>();
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) all.add(key(r, c));
    }
    const step = applyClearAndBuildStep(
      currentBoard,
      all,
      [],
      comboIndex,
      breeds,
      rng,
      'double_rainbow'
    );
    steps.push(step);
    totalScore += step.scoreGained;
    currentBoard = step.boardAfterRefill;
  } else if (pA === 'catnip_rainbow' || pB === 'catnip_rainbow') {
    comboIndex = 1;
    const rainbowCoord = pA === 'catnip_rainbow' ? a : b;
    const otherCoord = pA === 'catnip_rainbow' ? b : a;
    const otherTile = currentBoard[otherCoord.row][otherCoord.col];
    const targetBreed = otherTile.breed;
    const cleared = new Set<string>([key(rainbowCoord.row, rainbowCoord.col)]);

    const upgradedBoard = cloneBoard(currentBoard);
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (upgradedBoard[r][c].breed === targetBreed) {
          if (otherTile.powerUp !== 'none') {
            upgradedBoard[r][c].powerUp =
              otherTile.powerUp === 'yarn_bomb'
                ? 'yarn_bomb'
                : rng.next() < 0.5
                  ? 'zoomies_h'
                  : 'zoomies_v';
          }
          cleared.add(key(r, c));
        }
      }
    }

    const expanded = expandPowerUpChains(upgradedBoard, cleared, rng, targetBreed);
    const label = otherTile.powerUp !== 'none' ? 'rainbow_power' : 'rainbow';
    const step = applyClearAndBuildStep(
      currentBoard,
      expanded,
      [],
      comboIndex,
      breeds,
      rng,
      label
    );
    steps.push(step);
    totalScore += step.scoreGained;
    currentBoard = step.boardAfterRefill;
  } else if (pA !== 'none' && pB !== 'none') {
    comboIndex = 1;
    const cleared = new Set<string>([key(a.row, a.col), key(b.row, b.col)]);
    let comboName = 'power_combo';

    if (isZoomies(pA) && isZoomies(pB)) {
      // Cross clear (full row + full col at destination b)
      comboName = 'zoomies_cross';
      for (let i = 0; i < size; i++) {
        cleared.add(key(b.row, i));
        cleared.add(key(i, b.col));
      }
    } else if ((isZoomies(pA) && pB === 'yarn_bomb') || (pA === 'yarn_bomb' && isZoomies(pB))) {
      // Mega 3 rows + 3 columns
      comboName = 'zoomies_bomb';
      for (let d = -1; d <= 1; d++) {
        const rr = b.row + d;
        const cc = b.col + d;
        if (rr >= 0 && rr < size) {
          for (let c = 0; c < size; c++) cleared.add(key(rr, c));
        }
        if (cc >= 0 && cc < size) {
          for (let r = 0; r < size; r++) cleared.add(key(r, cc));
        }
      }
    } else if (pA === 'yarn_bomb' && pB === 'yarn_bomb') {
      // Super 5x5 explosion
      comboName = 'double_bomb';
      for (let r = Math.max(0, b.row - 2); r <= Math.min(size - 1, b.row + 2); r++) {
        for (let c = Math.max(0, b.col - 2); c <= Math.min(size - 1, b.col + 2); c++) {
          cleared.add(key(r, c));
        }
      }
    }

    const expanded = expandPowerUpChains(currentBoard, cleared, rng);
    const step = applyClearAndBuildStep(
      currentBoard,
      expanded,
      [],
      comboIndex,
      breeds,
      rng,
      comboName
    );
    steps.push(step);
    totalScore += step.scoreGained;
    currentBoard = step.boardAfterRefill;
  } else {
    // Normal swap — must create at least one match
    const initialMatches = findMatches(currentBoard, [b, a]);
    if (initialMatches.length === 0) {
      return { valid: false, steps: [], finalBoard: board, totalScore: 0, maxCombo: 0 };
    }
  }

  // --- Resolve all cascades deterministically ---
  let preferred = [b, a];
  for (let safety = 0; safety < 24; safety++) {
    const groups = findMatches(currentBoard, preferred);
    preferred = [];
    if (groups.length === 0) break;

    comboIndex += 1;
    const rawClear = new Set<string>();
    const spawned: SpawnedPowerUp[] = [];

    for (const g of groups) {
      for (const c of g.coords) rawClear.add(key(c.row, c.col));
      if (g.spawnPowerUp !== 'none') {
        spawned.push({
          row: g.spawnCoord.row,
          col: g.spawnCoord.col,
          breed: g.breed,
          powerUp: g.spawnPowerUp,
        });
      }
    }

    const expanded = expandPowerUpChains(currentBoard, rawClear, rng);
    const step = applyClearAndBuildStep(
      currentBoard,
      expanded,
      spawned,
      comboIndex,
      breeds,
      rng
    );
    steps.push(step);
    totalScore += step.scoreGained;
    currentBoard = step.boardAfterRefill;
  }

  return {
    valid: true,
    steps,
    finalBoard: currentBoard,
    totalScore,
    maxCombo: comboIndex,
  };
}

import type { CatTile, Coord } from '../../types/game';

export interface MatchBeam {
  id: string;
  orientation: 'h' | 'v';
  startRow: number;
  startCol: number;
  length: number;
}

export interface MatchParticle {
  id: string;
  xPct: number;
  yPct: number;
  dxPx: number;
  dyPx: number;
  sizePx: number;
  delayMs: number;
  rotDeg: number;
  color: string;
  shape: 'diamond' | 'star' | 'dot';
}

// Strict Tourmaline Studios neon palette — ZERO white/near-whites
const PARTICLE_COLORS = ['#AAFF00', '#00F5FF', '#9B5CFF', '#BA8CFF'] as const;
const POWERUP_PARTICLE_COLORS = ['#00F5FF', '#AAFF00', '#BA8CFF', '#9B5CFF'] as const;
const MAX_PARTICLES = 64;

/**
 * Computes exact per-tile drop distances (in grid rows) between a pre-clear
 * board and its post-gravity refill board. Stationary tiles are omitted so they
 * never jitter during cascades.
 */
export function computeDropDistances(
  boardBefore: (CatTile | null)[][],
  boardAfter: CatTile[][]
): Record<string, number> {
  const prevRowById = new Map<string, number>();
  for (let r = 0; r < boardBefore.length; r++) {
    for (let c = 0; c < boardBefore[r].length; c++) {
      const tile = boardBefore[r][c];
      if (tile) {
        prevRowById.set(tile.id, r);
      }
    }
  }

  const rows = boardAfter.length;
  const cols = boardAfter[0]?.length ?? 0;
  const distances: Record<string, number> = {};

  for (let c = 0; c < cols; c++) {
    let newCountInCol = 0;
    const newIds: string[] = [];

    for (let r = 0; r < rows; r++) {
      const tile = boardAfter[r][c];
      const prevRow = prevRowById.get(tile.id);
      if (prevRow === undefined) {
        newCountInCol += 1;
        newIds.push(tile.id);
      } else if (tile.row > prevRow) {
        distances[tile.id] = tile.row - prevRow;
      }
    }

    // Newly spawned tiles drop cohesively from above the top edge
    if (newCountInCol > 0) {
      for (const id of newIds) {
        distances[id] = newCountInCol;
      }
    }
  }

  return distances;
}

/**
 * Groups cleared coordinates into contiguous horizontal and vertical runs of
 * length >= 3 so glowing energy beams sweep cleanly through every match line.
 */
export function computeMatchBeams(clearedCoords: Coord[]): MatchBeam[] {
  const beams: MatchBeam[] = [];
  const byRow = new Map<number, number[]>();
  const byCol = new Map<number, number[]>();

  for (const { row, col } of clearedCoords) {
    const rList = byRow.get(row) ?? [];
    if (!rList.includes(col)) rList.push(col);
    byRow.set(row, rList);

    const cList = byCol.get(col) ?? [];
    if (!cList.includes(row)) cList.push(row);
    byCol.set(col, cList);
  }

  // Horizontal contiguous runs
  for (const [row, cols] of byRow.entries()) {
    cols.sort((a, b) => a - b);
    let start = 0;
    while (start < cols.length) {
      let end = start;
      while (end + 1 < cols.length && cols[end + 1] === cols[end] + 1) {
        end += 1;
      }
      const len = end - start + 1;
      if (len >= 3) {
        beams.push({
          id: `beam-h-${row}-${cols[start]}-${len}`,
          orientation: 'h',
          startRow: row,
          startCol: cols[start],
          length: len,
        });
      }
      start = end + 1;
    }
  }

  // Vertical contiguous runs
  for (const [col, rows] of byCol.entries()) {
    rows.sort((a, b) => a - b);
    let start = 0;
    while (start < rows.length) {
      let end = start;
      while (end + 1 < rows.length && rows[end + 1] === rows[end] + 1) {
        end += 1;
      }
      const len = end - start + 1;
      if (len >= 3) {
        beams.push({
          id: `beam-v-${col}-${rows[start]}-${len}`,
          orientation: 'v',
          startRow: rows[start],
          startCol: col,
          length: len,
        });
      }
      start = end + 1;
    }
  }

  return beams;
}

/**
 * Computes the visual centroid percentage for floating `+score` callouts,
 * clamped to [16, 84] so badges stay comfortably inside the board frame.
 */
export function computeMatchCentroid(
  clearedCoords: Coord[],
  gridSize: number
): { xPct: number; yPct: number } {
  if (clearedCoords.length === 0 || gridSize <= 0) {
    return { xPct: 50, yPct: 50 };
  }

  let sumR = 0;
  let sumC = 0;
  for (const c of clearedCoords) {
    sumR += c.row + 0.5;
    sumC += c.col + 0.5;
  }

  const rawX = (sumC / clearedCoords.length / gridSize) * 100;
  const rawY = (sumR / clearedCoords.length / gridSize) * 100;

  return {
    xPct: Math.min(84, Math.max(16, rawX)),
    yPct: Math.min(84, Math.max(16, rawY)),
  };
}

/**
 * Deterministic hash-based PRNG helper so particle bursts look lively yet remain
 * 100% reproducible for tests and React renders.
 */
function seededFraction(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Generates radial sparkle, diamond, and dot particles around cleared match
 * tiles using only Tourmaline Studios brand palette colors (capped at 64 total
 * for locked 120Hz performance on iPad Pro).
 */
export function buildMatchParticles(
  clearedCoords: Coord[],
  gridSize: number,
  comboIndex: number,
  isPowerUp: boolean
): MatchParticle[] {
  if (clearedCoords.length === 0 || gridSize <= 0) return [];

  const count = clearedCoords.length;
  const perTile = count <= 6 ? 6 : count <= 12 ? 4 : 3;
  const palette = isPowerUp || comboIndex >= 2 ? POWERUP_PARTICLE_COLORS : PARTICLE_COLORS;
  const shapes: readonly MatchParticle['shape'][] = ['diamond', 'star', 'dot'];
  const particles: MatchParticle[] = [];

  for (let i = 0; i < count; i++) {
    const coord = clearedCoords[i];
    const xPct = ((coord.col + 0.5) / gridSize) * 100;
    const yPct = ((coord.row + 0.5) / gridSize) * 100;

    for (let p = 0; p < perTile; p++) {
      if (particles.length >= MAX_PARTICLES) return particles;

      const s = i * 31 + p * 17 + comboIndex * 97 + (isPowerUp ? 503 : 0);
      const baseAngle = (Math.PI * 2 * p) / perTile;
      const jitter = (seededFraction(s + 1) - 0.5) * 0.65;
      const angle = baseAngle + jitter;
      const radius = (isPowerUp ? 42 : 30) + seededFraction(s + 2) * (isPowerUp ? 36 : 28);
      const dxPx = Math.round(Math.cos(angle) * radius * 10) / 10;
      const dyPx = Math.round(Math.sin(angle) * radius * 10) / 10;
      const sizePx = Math.round((7 + seededFraction(s + 3) * 7) * 10) / 10;
      const delayMs = Math.round(seededFraction(s + 4) * 55 + (i % 4) * 12);
      const rotDeg = Math.round((seededFraction(s + 5) * 240 - 120));
      const color = palette[(i + p + comboIndex) % palette.length];
      const shape = shapes[(i + p) % shapes.length];

      particles.push({
        id: `p-${coord.row}-${coord.col}-${p}-${comboIndex}`,
        xPct,
        yPct,
        dxPx,
        dyPx,
        sizePx,
        delayMs,
        rotDeg,
        color,
        shape,
      });
    }
  }

  return particles;
}

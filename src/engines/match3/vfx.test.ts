import { describe, expect, it } from 'vitest';
import { createTile } from './board';
import {
  buildMatchParticles,
  computeDropDistances,
  computeMatchBeams,
  computeMatchCentroid,
} from './vfx';
import type { CatTile, Coord } from '../../types/game';

function isNearWhite(hex: string): boolean {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return r > 230 && g > 230 && b > 230;
}

describe('Match-3 VFX helpers', () => {
  it('computes exact drop distances while omitting stationary tiles', () => {
    const before: (CatTile | null)[][] = [
      [createTile('ginger', 0, 0, 'none', false, 'a'), createTile('calico', 0, 1, 'none', false, 's1')],
      [createTile('tuxedo', 1, 0, 'none', false, 'b'), createTile('calico', 1, 1, 'none', false, 's2')],
      [createTile('siamese', 2, 0, 'none', false, 'c'), createTile('calico', 2, 1, 'none', false, 's3')],
    ];

    // Simulate clearing (1,0) and (2,0); 'a' drops 2 rows to (2,0), 2 new tiles enter col 0
    const after: CatTile[][] = [
      [createTile('calico', 0, 0, 'none', false, 'n1'), before[0][1]!],
      [createTile('ginger', 1, 0, 'none', false, 'n2'), before[1][1]!],
      [{ ...before[0][0]!, row: 2, col: 0 }, before[2][1]!],
    ];

    const drops = computeDropDistances(before, after);
    expect(drops['a']).toBe(2);
    expect(drops['n1']).toBe(2);
    expect(drops['n2']).toBe(2);
    expect(drops['s1']).toBeUndefined();
    expect(drops['s2']).toBeUndefined();
    expect(drops['s3']).toBeUndefined();
  });

  it('detects horizontal, vertical, and intersecting L/T match beams', () => {
    const hCoords: Coord[] = [
      { row: 2, col: 1 },
      { row: 2, col: 2 },
      { row: 2, col: 3 },
    ];
    expect(computeMatchBeams(hCoords)).toEqual([
      { id: 'beam-h-2-1-3', orientation: 'h', startRow: 2, startCol: 1, length: 3 },
    ]);

    const lCoords: Coord[] = [
      { row: 0, col: 0 },
      { row: 0, col: 1 },
      { row: 0, col: 2 },
      { row: 1, col: 0 },
      { row: 2, col: 0 },
    ];
    const lBeams = computeMatchBeams(lCoords);
    expect(lBeams).toHaveLength(2);
    expect(lBeams.some((b) => b.orientation === 'h' && b.length === 3)).toBe(true);
    expect(lBeams.some((b) => b.orientation === 'v' && b.length === 3)).toBe(true);
  });

  it('computes centered and clamped match centroids', () => {
    const topLeft = computeMatchCentroid(
      [
        { row: 0, col: 0 },
        { row: 0, col: 1 },
        { row: 0, col: 2 },
      ],
      8
    );
    expect(topLeft.xPct).toBeCloseTo(18.75, 1);
    expect(topLeft.yPct).toBe(16); // clamped away from top edge

    const bottomRight = computeMatchCentroid(
      [
        { row: 7, col: 7 },
        { row: 7, col: 6 },
        { row: 7, col: 5 },
      ],
      8
    );
    expect(bottomRight.xPct).toBeCloseTo(81.25, 1);
    expect(bottomRight.yPct).toBe(84); // clamped away from bottom edge
  });

  it('generates capped, deterministic, zero-white sparkle particles', () => {
    const small = buildMatchParticles(
      [
        { row: 1, col: 1 },
        { row: 1, col: 2 },
        { row: 1, col: 3 },
      ],
      7,
      1,
      false
    );
    expect(small.length).toBe(18);
    expect(small.every((p) => !isNearWhite(p.color))).toBe(true);

    // Huge board clear must respect the 64-particle cap for 120Hz smoothness
    const hugeCoords: Coord[] = [];
    for (let r = 0; r < 6; r++) {
      for (let c = 0; c < 6; c++) hugeCoords.push({ row: r, col: c });
    }
    const huge = buildMatchParticles(hugeCoords, 8, 3, true);
    expect(huge.length).toBe(64);
    expect(huge.every((p) => !isNearWhite(p.color))).toBe(true);
  });
});

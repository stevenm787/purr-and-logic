import { describe, expect, it } from 'vitest';
import {
  ALL_BREEDS,
  LEVELS_PER_CHAPTER,
  MAX_LEVEL,
  TOTAL_CHAPTERS,
  TOTAL_FEATURED_LEVELS,
  getChapterBounds,
  getChapterForLevel,
  getLevelConfig,
} from './levels';
import { createBoard, findMatches, hasValidMoves } from './match3';
import type { CatBreed, Match3LevelConfig, SudokuDifficulty, SudokuLevelConfig } from '../types/game';

describe('1,000-Level Progressive Curve', () => {
  it('defines MAX_LEVEL = 1000 and clamps out-of-range level numbers', () => {
    expect(MAX_LEVEL).toBe(1000);
    expect(TOTAL_FEATURED_LEVELS).toBe(1000);
    expect(getLevelConfig(0).level).toBe(1);
    expect(getLevelConfig(-42).level).toBe(1);
    expect(getLevelConfig(1001).level).toBe(1000);
    expect(getLevelConfig(9999).level).toBe(1000);
    expect(getLevelConfig(5.9).level).toBe(5);
  });

  it('alternates Match-3 (odd) and Sudoku (even) across all 1,000 levels with unique seeds per mode', () => {
    const match3Seeds = new Set<number>();
    const sudokuSeeds = new Set<number>();

    for (let lvl = 1; lvl <= MAX_LEVEL; lvl++) {
      const cfg = getLevelConfig(lvl);
      expect(cfg.level).toBe(lvl);
      if (lvl % 2 === 1) {
        expect(cfg.mode).toBe('match3');
        expect(match3Seeds.has(cfg.seed)).toBe(false);
        match3Seeds.add(cfg.seed);
      } else {
        expect(cfg.mode).toBe('sudoku');
        expect(sudokuSeeds.has(cfg.seed)).toBe(false);
        sudokuSeeds.add(cfg.seed);
      }
    }

    expect(match3Seeds.size).toBe(500);
    expect(sudokuSeeds.size).toBe(500);
  });

  it('scales Match-3 score, collector, and cushion levels progressively through Level 999', () => {
    const scoreLevels: Match3LevelConfig[] = [];
    const collectLevels: Match3LevelConfig[] = [];
    const cushionLevels: Match3LevelConfig[] = [];

    for (let lvl = 1; lvl <= MAX_LEVEL; lvl += 2) {
      const cfg = getLevelConfig(lvl) as Match3LevelConfig;
      expect(cfg.starThresholds[0]).toBeLessThan(cfg.starThresholds[1]);
      expect(cfg.starThresholds[1]).toBeLessThan(cfg.starThresholds[2]);

      if (lvl >= 7) {
        if (cfg.objective.type === 'score') scoreLevels.push(cfg);
        else if (cfg.objective.type === 'collect') collectLevels.push(cfg);
        else cushionLevels.push(cfg);
      }
    }

    // Score levels (7, 13, ..., 997)
    expect(scoreLevels.length).toBe(166);
    for (let i = 1; i < scoreLevels.length; i++) {
      const prev = scoreLevels[i - 1];
      const cur = scoreLevels[i];
      if (prev.objective.type !== 'score' || cur.objective.type !== 'score') {
        throw new Error('Expected score objective');
      }
      expect(cur.objective.target).toBeGreaterThan(prev.objective.target);
      expect(cur.maxMoves).toBeLessThanOrEqual(prev.maxMoves);
      expect(cur.objective.target / cur.maxMoves).toBeGreaterThan(
        prev.objective.target / prev.maxMoves
      );
    }
    expect(scoreLevels[0].maxMoves).toBe(26);
    expect(scoreLevels[scoreLevels.length - 1].maxMoves).toBe(18);

    // Collect levels (9, 15, ..., 999)
    expect(collectLevels.length).toBe(166);
    const seenBreedCounts = new Set<number>();
    for (let i = 0; i < collectLevels.length; i++) {
      const cur = collectLevels[i];
      if (cur.objective.type !== 'collect') throw new Error('Expected collect objective');
      const entries = Object.entries(cur.objective.targets);
      seenBreedCounts.add(entries.length);
      for (const [breed, count] of entries) {
        expect(ALL_BREEDS).toContain(breed as CatBreed);
        expect(count).toBeGreaterThan(0);
      }
      const total = entries.reduce((sum, [, count]) => sum + (count ?? 0), 0);

      if (i > 0) {
        const prev = collectLevels[i - 1];
        if (prev.objective.type !== 'collect') throw new Error('Expected collect objective');
        const prevTotal = Object.values(prev.objective.targets).reduce(
          (sum, count) => sum + (count ?? 0),
          0
        );
        expect(total).toBeGreaterThanOrEqual(prevTotal);
        expect(cur.maxMoves).toBeLessThanOrEqual(prev.maxMoves);
        expect(total / cur.maxMoves).toBeGreaterThanOrEqual(prevTotal / prev.maxMoves);
      }
    }
    const firstCollect = collectLevels[0];
    const lastCollect = collectLevels[collectLevels.length - 1];
    if (firstCollect.objective.type === 'collect' && lastCollect.objective.type === 'collect') {
      const firstTotal = Object.values(firstCollect.objective.targets).reduce((s, n) => s + (n ?? 0), 0);
      const lastTotal = Object.values(lastCollect.objective.targets).reduce((s, n) => s + (n ?? 0), 0);
      expect(lastTotal / lastCollect.maxMoves).toBeGreaterThan(firstTotal / firstCollect.maxMoves);
    }
    expect(seenBreedCounts).toEqual(new Set([2, 3, 4]));
    expect(collectLevels[0].maxMoves).toBe(28);
    expect(collectLevels[collectLevels.length - 1].maxMoves).toBe(20);

    // Cushion levels (11, 17, ..., 995)
    expect(cushionLevels.length).toBe(165);
    for (let i = 0; i < cushionLevels.length; i++) {
      const cur = cushionLevels[i];
      if (cur.objective.type !== 'cushions') throw new Error('Expected cushions objective');
      expect(cur.cushionCoords.length).toBe(cur.objective.target);

      const coordSet = new Set<string>();
      for (const c of cur.cushionCoords) {
        expect(c.row).toBeGreaterThanOrEqual(0);
        expect(c.row).toBeLessThan(cur.gridSize);
        expect(c.col).toBeGreaterThanOrEqual(0);
        expect(c.col).toBeLessThan(cur.gridSize);
        const k = `${c.row},${c.col}`;
        expect(coordSet.has(k)).toBe(false);
        coordSet.add(k);
      }

      if (i > 0) {
        const prev = cushionLevels[i - 1];
        if (prev.objective.type !== 'cushions') throw new Error('Expected cushions objective');
        expect(cur.objective.target).toBeGreaterThanOrEqual(prev.objective.target);
        expect(cur.maxMoves).toBeLessThanOrEqual(prev.maxMoves);
      }
    }
    expect(cushionLevels[0].objective.type === 'cushions' && cushionLevels[0].objective.target).toBe(12);
    const lastCushion = cushionLevels[cushionLevels.length - 1];
    expect(lastCushion.objective.type === 'cushions' && lastCushion.objective.target).toBe(44);
    expect(lastCushion.maxMoves).toBe(24);

    // Ensure Level 995 board builds cleanly with 44 cushions, zero initial matches, >=1 valid move
    const lvl995 = getLevelConfig(995) as Match3LevelConfig;
    const board995 = createBoard({
      size: lvl995.gridSize,
      breeds: lvl995.breeds,
      seed: lvl995.seed,
      cushionCoords: lvl995.cushionCoords,
    });
    expect(findMatches(board995)).toHaveLength(0);
    expect(hasValidMoves(board995)).toBe(true);
  });

  it('scales Sudoku clues monotonically down through Easy -> Medium -> Hard -> Expert -> Master', () => {
    const l2 = getLevelConfig(2) as SudokuLevelConfig;
    const l4 = getLevelConfig(4) as SudokuLevelConfig;
    expect(l2.size).toBe(4);
    expect(l2.difficulty).toBe('mini');
    expect(l4.size).toBe(6);
    expect(l4.difficulty).toBe('warm_up');

    const diffOrder: SudokuDifficulty[] = ['easy', 'medium', 'hard', 'expert', 'master'];
    let prevClues = Infinity;
    let prevDiffIdx = 0;

    for (let lvl = 6; lvl <= MAX_LEVEL; lvl += 2) {
      const cfg = getLevelConfig(lvl) as SudokuLevelConfig;
      expect(cfg.size).toBe(9);
      expect(cfg.clues).toBeLessThanOrEqual(prevClues);
      prevClues = cfg.clues;

      const idx = diffOrder.indexOf(cfg.difficulty);
      expect(idx).toBeGreaterThanOrEqual(prevDiffIdx);
      prevDiffIdx = idx;
    }

    expect((getLevelConfig(6) as SudokuLevelConfig).clues).toBe(44);
    expect((getLevelConfig(1000) as SudokuLevelConfig).clues).toBe(23);
    expect((getLevelConfig(1000) as SudokuLevelConfig).difficulty).toBe('master');
    expect(prevDiffIdx).toBe(diffOrder.length - 1);
  });

  it('maps chapters cleanly across 20 chapters of 50 levels', () => {
    expect(LEVELS_PER_CHAPTER).toBe(50);
    expect(TOTAL_CHAPTERS).toBe(20);
    expect(getChapterForLevel(0)).toBe(1);
    expect(getChapterForLevel(1)).toBe(1);
    expect(getChapterForLevel(50)).toBe(1);
    expect(getChapterForLevel(51)).toBe(2);
    expect(getChapterForLevel(1000)).toBe(20);
    expect(getChapterForLevel(1200)).toBe(20);

    let covered = 0;
    for (let ch = 1; ch <= TOTAL_CHAPTERS; ch++) {
      const { start, end } = getChapterBounds(ch);
      expect(start).toBe((ch - 1) * 50 + 1);
      expect(end).toBe(ch * 50);
      covered += end - start + 1;
    }
    expect(covered).toBe(MAX_LEVEL);
  });
});

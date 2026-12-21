// ============================================================
// Section 6 Shared Data Contracts (EXACT interfaces from SDD)
// ============================================================

export type Locale = 'pl' | 'en';
export type LevelMode = 'match3' | 'sudoku';

export type CatBreed =
  | 'ginger'
  | 'tuxedo'
  | 'siamese'
  | 'calico'
  | 'russian_blue'
  | 'lilac_fold';

export type PowerUpType =
  | 'none'
  | 'zoomies_h'
  | 'zoomies_v'
  | 'yarn_bomb'
  | 'catnip_rainbow';

export interface CatTile {
  id: string;
  breed: CatBreed;
  powerUp: PowerUpType;
  row: number;
  col: number;
  hasCushion?: boolean;
}

export interface SudokuCell {
  row: number;
  col: number;
  value: number | null;
  solution: number;
  isGiven: boolean;
  notes: number[];
  hasConflict: boolean;
}

export interface PlayerProgress {
  currentLevel: number;
  starsByLevel: Record<number, 1 | 2 | 3>;
  savedPurrHints: number; // Earned in Match-3, spent in Sudoku
  hasZenStartBonus: boolean; // Earned in Sudoku, applied in next Match-3
  unlockedLoungeItems: string[];
  locale: Locale;
  soundEnabled: boolean;
  gentleErrorHighlight: boolean;
}

// ============================================================
// Supporting Engine & UI Types
// ============================================================

export interface Coord {
  row: number;
  col: number;
}

export type Match3Objective =
  | { type: 'score'; target: number }
  | { type: 'collect'; targets: Partial<Record<CatBreed, number>> }
  | { type: 'cushions'; target: number };

export type Match3Difficulty =
  | 'cozy'
  | 'playful'
  | 'clever'
  | 'tricky'
  | 'expert'
  | 'master';

export interface Match3LevelConfig {
  level: number;
  mode: 'match3';
  gridSize: 7 | 8;
  breeds: CatBreed[];
  maxMoves: number;
  difficulty: Match3Difficulty;
  objective: Match3Objective;
  cushionCoords: Coord[];
  starThresholds: [number, number, number];
  seed: number;
  introducesLilacFold?: boolean;
}

export type SudokuDifficulty =
  | 'mini'
  | 'warm_up'
  | 'easy'
  | 'medium'
  | 'hard'
  | 'expert'
  | 'master';

export interface SudokuLevelConfig {
  level: number;
  mode: 'sudoku';
  size: 4 | 6 | 9;
  boxRows: number;
  boxCols: number;
  clues: number;
  difficulty: SudokuDifficulty;
  seed: number;
}

export type LevelConfig = Match3LevelConfig | SudokuLevelConfig;

export interface SpawnedPowerUp {
  row: number;
  col: number;
  breed: CatBreed;
  powerUp: PowerUpType;
}

export interface CascadeStep {
  boardBeforeClear: (CatTile | null)[][];
  clearedCoords: Coord[];
  spawnedPowerUps: SpawnedPowerUp[];
  clearedBreeds: Partial<Record<CatBreed, number>>;
  cushionsCleared: Coord[];
  scoreGained: number;
  comboIndex: number;
  triggeredCombo?: string;
  boardAfterRefill: CatTile[][];
}

export type SudokuHintReason =
  | 'naked_single'
  | 'hidden_single_row'
  | 'hidden_single_col'
  | 'hidden_single_box'
  | 'deduction';

export interface SudokuHint {
  row: number;
  col: number;
  value: number;
  reason: SudokuHintReason;
  unitIndex?: number; // 1-based for display
}

export interface LoungeItem {
  id: string;
  unlockLevel: number;
  kind: 'item' | 'portrait';
  nameKey: string;
  breed?: CatBreed;
}

export interface StreakState {
  count: number;
  lastPlayedDate: string | null; // YYYY-MM-DD
}

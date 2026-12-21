import type { PlayerProgress, StreakState } from '../types/game';
import { MAX_LEVEL } from '../engines/levels';

const DB_NAME = 'purr-and-logic-db';
const DB_VERSION = 1;
const STORE_NAME = 'state';
const PROGRESS_KEY = 'player-progress';
const STREAK_KEY = 'daily-streak';
const LS_PROGRESS_KEY = 'purr_and_logic_progress_v1';
const LS_STREAK_KEY = 'purr_and_logic_streak_v1';

export const DEFAULT_PROGRESS: PlayerProgress = {
  currentLevel: 1,
  starsByLevel: {},
  savedPurrHints: 1, // Welcome gift so players can feel cross-mode synergy early
  hasZenStartBonus: false,
  unlockedLoungeItems: ['windowsill'],
  locale: 'pl', // Default Polish (pl-PL) per iPad device diagnostics
  soundEnabled: true,
  gentleErrorHighlight: true,
};

export const DEFAULT_STREAK: StreakState = {
  count: 1,
  lastPlayedDate: null,
};

function todayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbGet<T>(key: string): Promise<T | null> {
  const db = await openDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(key);
      req.onsuccess = () => resolve((req.result as T | undefined) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbSet<T>(key: string, value: T): Promise<void> {
  const db = await openDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

function clampProgress(raw: Partial<PlayerProgress>): PlayerProgress {
  const merged = { ...DEFAULT_PROGRESS, ...raw };
  return {
    ...merged,
    currentLevel: Math.min(MAX_LEVEL, Math.max(1, Math.floor(merged.currentLevel || 1))),
  };
}

export async function loadProgress(): Promise<PlayerProgress> {
  const fromIdb = await idbGet<Partial<PlayerProgress>>(PROGRESS_KEY);
  if (fromIdb) {
    return clampProgress(fromIdb);
  }
  try {
    const raw = localStorage.getItem(LS_PROGRESS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
      return clampProgress(parsed);
    }
  } catch {
    // Ignore storage errors
  }
  return { ...DEFAULT_PROGRESS };
}

export async function saveProgress(progress: PlayerProgress): Promise<void> {
  try {
    localStorage.setItem(LS_PROGRESS_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors
  }
  await idbSet(PROGRESS_KEY, progress);
}

/**
 * Purely positive Daily Play Streak — never resets harshly or guilts the player.
 */
export async function loadAndTouchStreak(): Promise<StreakState> {
  const today = todayIso();
  let state = await idbGet<StreakState>(STREAK_KEY);
  if (!state) {
    try {
      const raw = localStorage.getItem(LS_STREAK_KEY);
      if (raw) state = JSON.parse(raw) as StreakState;
    } catch {
      state = null;
    }
  }

  let next: StreakState;
  if (!state || !state.lastPlayedDate) {
    next = { count: 1, lastPlayedDate: today };
  } else if (state.lastPlayedDate === today) {
    next = state;
  } else {
    // Always celebrate returning with +1 positive streak
    next = { count: Math.max(1, state.count + 1), lastPlayedDate: today };
  }

  try {
    localStorage.setItem(LS_STREAK_KEY, JSON.stringify(next));
  } catch {
    // Ignore
  }
  await idbSet(STREAK_KEY, next);
  return next;
}

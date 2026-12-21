import React, { useCallback, useEffect, useState } from 'react';
import { MAX_LEVEL, getLevelConfig, getUnlockedItemForLevel } from './engines/levels';
import {
  DEFAULT_PROGRESS,
  DEFAULT_STREAK,
  loadAndTouchStreak,
  loadProgress,
  saveProgress,
} from './store/persistence';
import { soundEngine } from './assets/audio/soundEngine';
import { t } from './i18n';
import type {
  LevelConfig,
  LoungeItem,
  PlayerProgress,
  StreakState,
} from './types/game';
import { TourmalineSplash } from './components/TourmalineSplash';
import { HomeLounge } from './components/HomeLounge';
import { Match3View } from './components/Match3View';
import { SudokuView } from './components/SudokuView';
import { VictoryModal } from './components/VictoryModal';

type Screen = 'splash' | 'home' | 'play';

interface VictoryState {
  level: number;
  mode: 'match3' | 'sudoku';
  stars: 1 | 2 | 3;
  score?: number;
  purrHintsEarned: number;
  unlockedItem?: LoungeItem;
}

export const App: React.FC = () => {
  const [screen, setScreen] = useState<Screen>('splash');
  const [progress, setProgress] = useState<PlayerProgress>(DEFAULT_PROGRESS);
  const [streak, setStreak] = useState<StreakState>(DEFAULT_STREAK);
  const [activeLevel, setActiveLevel] = useState<number>(1);
  const [playNonce, setPlayNonce] = useState<number>(0);
  const [victory, setVictory] = useState<VictoryState | null>(null);

  useEffect(() => {
    void (async () => {
      const [loaded, st] = await Promise.all([loadProgress(), loadAndTouchStreak()]);
      setProgress(loaded);
      setStreak(st);
      soundEngine.setEnabled(loaded.soundEnabled);
    })();
  }, []);

  // Sync <html lang> and <title> dynamically
  useEffect(() => {
    document.documentElement.lang = progress.locale;
    if (screen === 'play') {
      document.title = `${t(progress.locale, 'common.level', { level: activeLevel })} — ${t(
        progress.locale,
        'app.title'
      )}`;
    } else {
      document.title = `${t(progress.locale, 'app.title')} — ${t(
        progress.locale,
        'studio.name'
      )}`;
    }
  }, [progress.locale, screen, activeLevel]);

  const updateProgress = useCallback((updater: (prev: PlayerProgress) => PlayerProgress) => {
    setProgress((prev) => {
      const next = updater(prev);
      void saveProgress(next);
      return next;
    });
  }, []);

  const handleToggleLocale = useCallback(() => {
    soundEngine.unlock();
    soundEngine.tap();
    updateProgress((p) => ({ ...p, locale: p.locale === 'pl' ? 'en' : 'pl' }));
  }, [updateProgress]);

  const handleToggleSound = useCallback(() => {
    updateProgress((p) => {
      const nextEnabled = !p.soundEnabled;
      soundEngine.setEnabled(nextEnabled);
      if (nextEnabled) soundEngine.tap();
      return { ...p, soundEnabled: nextEnabled };
    });
  }, [updateProgress]);

  const handleToggleGentleErrors = useCallback(() => {
    soundEngine.unlock();
    soundEngine.tap();
    updateProgress((p) => ({
      ...p,
      gentleErrorHighlight: !p.gentleErrorHighlight,
    }));
  }, [updateProgress]);

  const handleSelectLevel = useCallback((level: number) => {
    soundEngine.unlock();
    soundEngine.tap();
    const safeLevel = Math.min(MAX_LEVEL, Math.max(1, Math.floor(level)));
    setVictory(null);
    setActiveLevel(safeLevel);
    setPlayNonce((n) => n + 1);
    setScreen('play');
  }, []);

  const handleMatch3Complete = useCallback(
    (stars: 1 | 2 | 3, score: number, purrHintsEarned: number) => {
      soundEngine.victory();
      const unlockCandidate = getUnlockedItemForLevel(activeLevel);
      const isNewUnlock =
        unlockCandidate && !progress.unlockedLoungeItems.includes(unlockCandidate.id);

      updateProgress((prev) => {
        const prevStars = prev.starsByLevel[activeLevel] ?? 0;
        const unlocked =
          unlockCandidate && !prev.unlockedLoungeItems.includes(unlockCandidate.id)
            ? [...prev.unlockedLoungeItems, unlockCandidate.id]
            : prev.unlockedLoungeItems;
        return {
          ...prev,
          currentLevel: Math.min(MAX_LEVEL, Math.max(prev.currentLevel, activeLevel + 1)),
          starsByLevel: {
            ...prev.starsByLevel,
            [activeLevel]: Math.max(prevStars, stars) as 1 | 2 | 3,
          },
          savedPurrHints: prev.savedPurrHints + purrHintsEarned,
          unlockedLoungeItems: unlocked,
        };
      });

      setVictory({
        level: activeLevel,
        mode: 'match3',
        stars,
        score,
        purrHintsEarned,
        unlockedItem: isNewUnlock ? unlockCandidate : undefined,
      });
    },
    [activeLevel, progress.unlockedLoungeItems, updateProgress]
  );

  const handleSudokuComplete = useCallback(
    (stars: 1 | 2 | 3) => {
      soundEngine.victory();
      const unlockCandidate = getUnlockedItemForLevel(activeLevel);
      const isNewUnlock =
        unlockCandidate && !progress.unlockedLoungeItems.includes(unlockCandidate.id);

      updateProgress((prev) => {
        const prevStars = prev.starsByLevel[activeLevel] ?? 0;
        const unlocked =
          unlockCandidate && !prev.unlockedLoungeItems.includes(unlockCandidate.id)
            ? [...prev.unlockedLoungeItems, unlockCandidate.id]
            : prev.unlockedLoungeItems;
        return {
          ...prev,
          currentLevel: Math.min(MAX_LEVEL, Math.max(prev.currentLevel, activeLevel + 1)),
          starsByLevel: {
            ...prev.starsByLevel,
            [activeLevel]: Math.max(prevStars, stars) as 1 | 2 | 3,
          },
          hasZenStartBonus: true, // Cross-mode Synergy for next Match-3!
          unlockedLoungeItems: unlocked,
        };
      });

      setVictory({
        level: activeLevel,
        mode: 'sudoku',
        stars,
        purrHintsEarned: 0,
        unlockedItem: isNewUnlock ? unlockCandidate : undefined,
      });
    },
    [activeLevel, progress.unlockedLoungeItems, updateProgress]
  );

  const handleConsumeZenBonus = useCallback(() => {
    updateProgress((prev) => ({ ...prev, hasZenStartBonus: false }));
  }, [updateProgress]);

  const handleSpendPurrHint = useCallback(() => {
    updateProgress((prev) => ({
      ...prev,
      savedPurrHints: Math.max(0, prev.savedPurrHints - 1),
    }));
  }, [updateProgress]);

  const activeConfig: LevelConfig = getLevelConfig(activeLevel);

  return (
    <div
      className="min-h-[100dvh] w-full bg-void text-ts-cyan"
      onPointerDown={() => soundEngine.unlock()}
    >
      {screen === 'splash' && (
        <TourmalineSplash
          locale={progress.locale}
          onDone={() => setScreen('home')}
        />
      )}

      {screen === 'home' && (
        <HomeLounge
          progress={progress}
          streak={streak}
          onSelectLevel={handleSelectLevel}
          onToggleLocale={handleToggleLocale}
          onToggleSound={handleToggleSound}
          onToggleGentleErrors={handleToggleGentleErrors}
        />
      )}

      {screen === 'play' && activeConfig.mode === 'match3' && (
        <Match3View
          key={`m3-${activeLevel}-${playNonce}`}
          config={activeConfig}
          locale={progress.locale}
          hasZenStartBonus={progress.hasZenStartBonus}
          soundEnabled={progress.soundEnabled}
          onConsumeZenBonus={handleConsumeZenBonus}
          onToggleSound={handleToggleSound}
          onToggleLocale={handleToggleLocale}
          onBackHome={() => {
            setVictory(null);
            setScreen('home');
          }}
          onComplete={handleMatch3Complete}
        />
      )}

      {screen === 'play' && activeConfig.mode === 'sudoku' && (
        <SudokuView
          key={`su-${activeLevel}-${playNonce}`}
          config={activeConfig}
          locale={progress.locale}
          savedPurrHints={progress.savedPurrHints}
          gentleErrorHighlight={progress.gentleErrorHighlight}
          soundEnabled={progress.soundEnabled}
          onSpendPurrHint={handleSpendPurrHint}
          onToggleGentleErrors={handleToggleGentleErrors}
          onToggleSound={handleToggleSound}
          onToggleLocale={handleToggleLocale}
          onBackHome={() => {
            setVictory(null);
            setScreen('home');
          }}
          onComplete={handleSudokuComplete}
        />
      )}

      {victory && (
        <VictoryModal
          open={Boolean(victory)}
          locale={progress.locale}
          mode={victory.mode}
          level={victory.level}
          stars={victory.stars}
          score={victory.score}
          purrHintsEarned={victory.purrHintsEarned}
          unlockedItem={victory.unlockedItem}
          hasNextLevel={victory.level < MAX_LEVEL}
          onNextLevel={() => handleSelectLevel(Math.min(MAX_LEVEL, victory.level + 1))}
          onReplay={() => handleSelectLevel(victory.level)}
          onHome={() => {
            setVictory(null);
            setScreen('home');
          }}
        />
      )}
    </div>
  );
};

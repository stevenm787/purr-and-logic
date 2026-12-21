import React, { useEffect, useState } from 'react';
import { t, type TranslationKey } from '../i18n';
import {
  LOUNGE_ITEMS,
  MAX_LEVEL,
  TOTAL_CHAPTERS,
  getChapterBounds,
  getChapterForLevel,
  getLevelConfig,
} from '../engines/levels';
import type { PlayerProgress, StreakState } from '../types/game';
import { LoungeIllustration } from '../assets/cats/LoungeIllustration';
import { CatAvatar } from '../assets/cats/CatAvatar';

interface HomeLoungeProps {
  progress: PlayerProgress;
  streak: StreakState;
  onSelectLevel: (level: number) => void;
  onToggleLocale: () => void;
  onToggleSound: () => void;
  onToggleGentleErrors: () => void;
}

/**
 * Responsive 4:3 iPad Pro Home screen: Cozy Cat Lounge + Alternating Level Path.
 * Landscape (1112x834): 2-column split. Portrait (834x1112): stacked cleanly.
 */
export const HomeLounge: React.FC<HomeLoungeProps> = ({
  progress,
  streak,
  onSelectLevel,
  onToggleLocale,
  onToggleSound,
  onToggleGentleErrors,
}) => {
  const { locale } = progress;
  const [selectedChapter, setSelectedChapter] = useState<number>(() =>
    getChapterForLevel(progress.currentLevel)
  );

  useEffect(() => {
    setSelectedChapter(getChapterForLevel(progress.currentLevel));
  }, [progress.currentLevel]);

  const { start, end } = getChapterBounds(selectedChapter);
  const levels = Array.from({ length: end - start + 1 }, (_, i) => start + i);
  const streakUnit =
    streak.count === 1
      ? t(locale, 'home.streak_day_one')
      : t(locale, 'home.streak_day_many');
  const unlockedCount = LOUNGE_ITEMS.filter((it) =>
    progress.unlockedLoungeItems.includes(it.id)
  ).length;

  return (
    <div className="flex min-h-[100dvh] w-full flex-col bg-void text-ts-cyan">
      {/* Top Bar */}
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2D2740] bg-graphite px-4 py-2.5">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-ts-purple bg-purple-surface">
            <CatAvatar breed="lilac_fold" size={38} />
          </div>
          <div>
            <h1 className="text-xl font-extrabold leading-tight text-ts-cyan">
              {t(locale, 'app.title')}
            </h1>
            <p className="text-xs font-semibold text-ts-lavender">
              {t(locale, 'studio.name')} • {t(locale, 'app.subtitle')}
            </p>
          </div>
        </div>

        <nav aria-label="Settings" className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleSound}
            aria-pressed={progress.soundEnabled}
            className="touch-btn rounded-xl border border-ts-purple/70 bg-graphite-raised px-3.5 text-sm font-bold text-ts-cyan hover:bg-purple-surface"
          >
            {t(locale, progress.soundEnabled ? 'common.sound_on' : 'common.sound_off')}
          </button>
          <button
            type="button"
            onClick={onToggleGentleErrors}
            aria-pressed={progress.gentleErrorHighlight}
            className="touch-btn rounded-xl border border-ts-purple/70 bg-graphite-raised px-3.5 text-sm font-bold text-ts-cyan-muted hover:bg-purple-surface"
          >
            {t(
              locale,
              progress.gentleErrorHighlight ? 'common.errors_on' : 'common.errors_off'
            )}
          </button>
          <button
            type="button"
            onClick={onToggleLocale}
            className="touch-btn rounded-xl border-2 border-ts-cyan bg-cyan-surface px-4 text-sm font-extrabold text-ts-cyan hover:bg-ts-cyan hover:text-void"
          >
            {t(locale, 'common.lang_toggle')}
          </button>
        </nav>
      </header>

      {/* Main Content: 2-column in landscape, stacked in portrait */}
      <main className="grid flex-1 grid-cols-1 gap-4 p-4 landscape:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
        {/* Left: Cozy Cat Lounge & Synergy Status */}
        <section className="flex flex-col gap-3 rounded-3xl border border-[#2D2740] bg-graphite p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-extrabold text-ts-lavender">
              {t(locale, 'home.lounge_title')}
            </h2>
            <span className="rounded-full border border-ts-purple/60 bg-purple-surface px-3 py-1 text-sm font-bold text-ts-cyan">
              {t(locale, 'home.streak', { count: streak.count, unit: streakUnit })}
            </span>
          </div>

          <div className="overflow-hidden rounded-2xl border border-[#2D2740] bg-void">
            <LoungeIllustration
              unlockedIds={progress.unlockedLoungeItems}
              className="h-auto w-full"
              ariaLabel={t(locale, 'home.lounge_title')}
            />
          </div>

          {/* Synergy Status Pills */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div className="flex items-center gap-2 rounded-2xl border border-ts-cyan/40 bg-cyan-surface px-3 py-2.5 text-sm font-bold text-ts-cyan">
              <span aria-hidden="true" className="text-lg text-ts-lime">✦</span>
              <span>{t(locale, 'home.purr_hints', { count: progress.savedPurrHints })}</span>
            </div>
            <div
              className={`flex items-center gap-2 rounded-2xl border px-3 py-2.5 text-sm font-bold ${
                progress.hasZenStartBonus
                  ? 'border-ts-lime bg-purple-surface text-ts-lime'
                  : 'border-[#2D2740] bg-graphite-raised text-ts-cyan-muted'
              }`}
            >
              <span aria-hidden="true" className="text-lg">
                {progress.hasZenStartBonus ? '◉' : '○'}
              </span>
              <span>
                {t(
                  locale,
                  progress.hasZenStartBonus ? 'home.zen_ready' : 'home.zen_locked'
                )}
              </span>
            </div>
          </div>

          {/* Collection Strip */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-ts-cyan-muted">
              <span>{t(locale, 'home.collection_title')}</span>
              <span>
                {t(locale, 'home.unlocked_count', {
                  count: unlockedCount,
                  total: LOUNGE_ITEMS.length,
                })}
              </span>
            </div>
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
              {LOUNGE_ITEMS.map((item) => {
                const unlocked = progress.unlockedLoungeItems.includes(item.id);
                return (
                  <div
                    key={item.id}
                    title={t(locale, item.nameKey as TranslationKey)}
                    className={`flex flex-col items-center justify-center gap-1 rounded-xl border p-2 text-center ${
                      unlocked
                        ? 'border-ts-purple/80 bg-purple-surface text-ts-cyan'
                        : 'border-[#2D2740] bg-void/80 text-[#595273]'
                    }`}
                  >
                    {unlocked && item.breed ? (
                      <CatAvatar breed={item.breed} size={32} />
                    ) : unlocked ? (
                      <span aria-hidden="true" className="text-xl text-ts-lime">◆</span>
                    ) : (
                      <span aria-hidden="true" className="text-lg">?</span>
                    )}
                    <span className="line-clamp-1 text-[10px] font-bold leading-tight">
                      {unlocked
                        ? t(locale, item.nameKey as TranslationKey)
                        : t(locale, 'common.level', { level: item.unlockLevel })}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <p className="mt-auto text-center text-xs font-semibold text-ts-cyan-muted">
            {t(locale, 'home.free_play_badge')}
          </p>
        </section>

        {/* Right: Play CTA & Alternating Level Grid */}
        <section className="flex flex-col gap-3 rounded-3xl border border-[#2D2740] bg-graphite p-4">
          <button
            type="button"
            onClick={() => onSelectLevel(progress.currentLevel)}
            className="touch-btn w-full gap-3 rounded-2xl border-2 border-void bg-ts-cyan px-6 py-4 text-xl font-extrabold text-void shadow-[0_0_28px_rgba(0,245,255,0.28)] hover:brightness-110"
          >
            <span>{t(locale, 'home.play_level', { level: progress.currentLevel })}</span>
            <span className="rounded-lg bg-void px-2.5 py-0.5 text-sm font-bold text-ts-cyan">
              {t(
                locale,
                progress.currentLevel % 2 === 1
                  ? 'common.mode_match3'
                  : 'common.mode_sudoku'
              )}
            </span>
          </button>

          <div className="mt-1 flex items-center justify-between gap-2">
            <h2 className="text-lg font-extrabold text-ts-lavender">
              {t(locale, 'home.levels_title')}
            </h2>
            <span className="rounded-full border border-ts-purple/60 bg-purple-surface px-3 py-1 text-xs font-extrabold text-ts-cyan">
              {t(locale, 'home.level_progress', {
                current: progress.currentLevel,
                max: MAX_LEVEL,
              })}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#2D2740] bg-graphite-raised p-1.5">
            <button
              type="button"
              onClick={() => setSelectedChapter((c) => Math.max(1, c - 1))}
              disabled={selectedChapter <= 1}
              aria-label={t(locale, 'home.chapter_prev')}
              className="touch-btn rounded-xl border border-ts-purple/70 bg-graphite px-3 text-xl font-extrabold text-ts-cyan hover:bg-purple-surface disabled:opacity-35"
            >
              ‹
            </button>
            <div className="flex-1 text-center text-sm font-extrabold text-ts-cyan">
              {t(locale, 'home.chapter_label', {
                chapter: selectedChapter,
                total: TOTAL_CHAPTERS,
                start,
                end,
              })}
            </div>
            <button
              type="button"
              onClick={() => setSelectedChapter((c) => Math.min(TOTAL_CHAPTERS, c + 1))}
              disabled={selectedChapter >= TOTAL_CHAPTERS}
              aria-label={t(locale, 'home.chapter_next')}
              className="touch-btn rounded-xl border border-ts-purple/70 bg-graphite px-3 text-xl font-extrabold text-ts-cyan hover:bg-purple-surface disabled:opacity-35"
            >
              ›
            </button>
          </div>

          <div className="ts-scroll grid flex-1 grid-cols-3 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-4 landscape:max-h-[420px] portrait:max-h-[300px]">
            {levels.map((lvl) => {
              const cfg = getLevelConfig(lvl);
              const stars = progress.starsByLevel[lvl] ?? 0;
              const isCurrent = lvl === progress.currentLevel;
              const isUnlocked = lvl <= progress.currentLevel;
              const isMatch3 = cfg.mode === 'match3';

              return (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => onSelectLevel(lvl)}
                  aria-label={`${t(locale, 'common.level', { level: lvl })} — ${t(
                    locale,
                    isMatch3 ? 'common.mode_match3' : 'common.mode_sudoku'
                  )}`}
                  className={`touch-btn flex-col gap-1 rounded-2xl border-2 px-2 py-2.5 ${
                    isCurrent
                      ? 'border-ts-lime bg-purple-surface text-ts-cyan shadow-[0_0_16px_rgba(170,255,0,0.25)]'
                      : isUnlocked
                        ? isMatch3
                          ? 'border-ts-purple/80 bg-graphite-raised text-ts-cyan hover:bg-purple-surface'
                          : 'border-ts-cyan/60 bg-cyan-surface text-ts-cyan hover:bg-purple-surface'
                        : 'border-[#2D2740] bg-void text-ts-cyan-muted/75 hover:border-ts-purple/60'
                  }`}
                >
                  <span className="text-lg font-extrabold leading-none">{lvl}</span>
                  <span className="text-[11px] font-bold text-ts-lavender">
                    {isMatch3 ? '◈ 3' : `⊞ ${cfg.size}`}
                  </span>
                  <span className="text-xs leading-none tracking-wider" aria-hidden="true">
                    {[1, 2, 3].map((s) => (
                      <span
                        key={s}
                        className={s <= stars ? 'text-ts-lime' : 'text-[#2D2740]'}
                      >
                        ★
                      </span>
                    ))}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
};

import React, { useEffect, useRef } from 'react';
import { t, type TranslationKey } from '../i18n';
import type { LevelMode, Locale, LoungeItem } from '../types/game';
import { CatAvatar } from '../assets/cats/CatAvatar';

interface VictoryModalProps {
  open: boolean;
  locale: Locale;
  mode: LevelMode;
  level: number;
  stars: 1 | 2 | 3;
  score?: number;
  purrHintsEarned?: number;
  unlockedItem?: LoungeItem;
  hasNextLevel?: boolean;
  onNextLevel: () => void;
  onReplay: () => void;
  onHome: () => void;
}

/**
 * Native <dialog> victory celebration modal (per modern-web-guidance: no role="dialog" / aria-modal).
 */
export const VictoryModal: React.FC<VictoryModalProps> = ({
  open,
  locale,
  mode,
  level,
  stars,
  score,
  purrHintsEarned = 0,
  unlockedItem,
  hasNextLevel = true,
  onNextLevel,
  onReplay,
  onHome,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const nextBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
      nextBtnRef.current?.focus();
    } else if (!open && dialog.open) {
      dialog.close();
      dialog.returnValue = '';
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="victory-modal-title"
      onCancel={(e) => {
        e.preventDefault();
        onHome();
      }}
      className="bg-graphite text-ts-cyan"
    >
      <div className="flex flex-col items-center gap-5 p-7 text-center">
        <span className="rounded-full border border-ts-purple bg-purple-surface px-4 py-1 text-sm font-bold text-ts-lavender">
          {t(locale, 'common.level', { level })} •{' '}
          {t(locale, mode === 'match3' ? 'common.mode_match3' : 'common.mode_sudoku')}
        </span>

        <h1
          id="victory-modal-title"
          className="text-3xl font-extrabold tracking-tight text-ts-cyan"
        >
          {t(locale, 'victory.title')}
        </h1>

        {/* 1-3 Neon Lime Yarn Stars */}
        <div
          className="flex items-center justify-center gap-3"
          role="img"
          aria-label={t(locale, 'victory.stars_aria', { stars })}
        >
          {[1, 2, 3].map((idx) => {
            const active = idx <= stars;
            return (
              <svg
                key={idx}
                viewBox="0 0 64 64"
                className={`h-14 w-14 ${active ? 'scale-105' : 'opacity-35'}`}
                aria-hidden="true"
              >
                <polygon
                  points="32,4 40,22 60,24 45,38 49,58 32,47 15,58 19,38 4,24 24,22"
                  fill={active ? '#AAFF00' : '#1E1C28'}
                  stroke={active ? '#080808' : '#6941B5'}
                  strokeWidth="3"
                  strokeLinejoin="round"
                />
                {active && (
                  <path
                    d="M23 30 Q32 38 41 28 M24 38 Q32 43 39 36"
                    stroke="#080808"
                    strokeWidth="2.2"
                    fill="none"
                    strokeLinecap="round"
                  />
                )}
              </svg>
            );
          })}
        </div>

        {score !== undefined && (
          <div className="text-xl font-bold text-ts-cyan-muted">
            {t(locale, 'victory.score_label', { score })}
          </div>
        )}

        {/* Cross-Mode Synergy Reward */}
        <div className="w-full rounded-2xl border border-ts-purple bg-purple-surface p-4 text-base font-bold text-ts-lime">
          {mode === 'sudoku'
            ? t(locale, 'victory.synergy_match3')
            : t(locale, 'victory.synergy_sudoku', { count: Math.max(1, purrHintsEarned) })}
        </div>

        {/* Newly unlocked Cat Portrait or Lounge Item */}
        {unlockedItem && (
          <div className="flex w-full items-center justify-center gap-4 rounded-2xl border border-ts-cyan/40 bg-cyan-surface p-3">
            {unlockedItem.breed ? (
              <CatAvatar breed={unlockedItem.breed} size={52} />
            ) : (
              <svg viewBox="0 0 48 48" className="h-12 w-12" aria-hidden="true">
                <rect x="6" y="10" width="36" height="28" rx="8" fill="#251A3D" stroke="#00F5FF" strokeWidth="2.5" />
                <polygon points="24,16 28,23 35,24 30,29 31,36 24,32 17,36 18,29 13,24 20,23" fill="#AAFF00" />
              </svg>
            )}
            <div className="text-left">
              <div className="text-xs font-bold uppercase tracking-wider text-ts-cyan-muted">
                {t(locale, 'victory.unlock_title')}
              </div>
              <div className="text-lg font-extrabold text-ts-cyan">
                {t(locale, unlockedItem.nameKey as TranslationKey)}
              </div>
            </div>
          </div>
        )}

        {!hasNextLevel && (
          <div className="w-full rounded-2xl border-2 border-ts-lime bg-purple-surface p-4 text-base font-extrabold text-ts-lime">
            {t(locale, 'victory.all_complete')}
          </div>
        )}

        <div className="mt-2 flex w-full flex-col gap-3">
          {hasNextLevel ? (
            <>
              <button
                ref={nextBtnRef}
                type="button"
                autoFocus
                onClick={onNextLevel}
                className="touch-btn w-full rounded-2xl border-2 border-void bg-ts-lime px-6 py-3 text-lg font-extrabold text-void shadow-[0_0_24px_rgba(170,255,0,0.28)] hover:brightness-110"
              >
                {t(locale, 'victory.next_level')}
              </button>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={onReplay}
                  className="touch-btn rounded-2xl border border-ts-purple bg-graphite-raised px-4 py-3 text-base font-bold text-ts-cyan hover:bg-purple-surface"
                >
                  {t(locale, 'victory.replay')}
                </button>
                <button
                  type="button"
                  onClick={onHome}
                  className="touch-btn rounded-2xl border border-ts-purple bg-graphite-raised px-4 py-3 text-base font-bold text-ts-lavender hover:bg-purple-surface"
                >
                  {t(locale, 'victory.home')}
                </button>
              </div>
            </>
          ) : (
            <>
              <button
                ref={nextBtnRef}
                type="button"
                autoFocus
                onClick={onHome}
                className="touch-btn w-full rounded-2xl border-2 border-void bg-ts-lime px-6 py-3 text-lg font-extrabold text-void shadow-[0_0_24px_rgba(170,255,0,0.28)] hover:brightness-110"
              >
                {t(locale, 'victory.home')}
              </button>
              <button
                type="button"
                onClick={onReplay}
                className="touch-btn w-full rounded-2xl border border-ts-purple bg-graphite-raised px-4 py-3 text-base font-bold text-ts-cyan hover:bg-purple-surface"
              >
                {t(locale, 'victory.replay')}
              </button>
            </>
          )}
        </div>
      </div>
    </dialog>
  );
};

import React, { useEffect, useState } from 'react';
import { t } from '../i18n';
import type { Locale } from '../types/game';

interface TourmalineSplashProps {
  locale: Locale;
  onDone: () => void;
}

/**
 * 1.5s Tourmaline Studios cold-launch splash screen on Void (#080808).
 * Displays Tourmaline crystal-cat emblem and wordmark in bundled Tourmaline.ttf.
 */
export const TourmalineSplash: React.FC<TourmalineSplashProps> = ({ locale, onDone }) => {
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const fadeTimer = window.setTimeout(() => setFading(true), 1250);
    const doneTimer = window.setTimeout(() => onDone(), 1550);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, [onDone]);

  return (
    <button
      type="button"
      onClick={onDone}
      aria-label={t(locale, 'splash.tap_skip')}
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-void text-ts-cyan transition-opacity duration-300 ${
        fading ? 'opacity-0' : 'opacity-100'
      }`}
    >
      <div className="flex flex-col items-center gap-6 px-8">
        <div className="anim-glow-pulse flex h-32 w-32 items-center justify-center rounded-3xl border-2 border-ts-purple bg-graphite shadow-[0_0_48px_rgba(155,92,255,0.45)]">
          <svg viewBox="0 0 100 100" className="h-24 w-24" aria-hidden="true">
            {/* Faceted Tourmaline crystal cat silhouette */}
            <polygon points="22,52 26,16 44,36" fill="#9B5CFF" stroke="#00F5FF" strokeWidth="2.5" strokeLinejoin="round" />
            <polygon points="78,52 74,16 56,36" fill="#9B5CFF" stroke="#00F5FF" strokeWidth="2.5" strokeLinejoin="round" />
            <polygon points="50,28 80,50 70,82 30,82 20,50" fill="#251A3D" stroke="#9B5CFF" strokeWidth="3" strokeLinejoin="round" />
            <polygon points="50,36 56,45 50,53 44,45" fill="#AAFF00" stroke="#080808" strokeWidth="1.5" />
            <ellipse cx="38" cy="58" rx="5.5" ry="6" fill="#00F5FF" />
            <ellipse cx="62" cy="58" rx="5.5" ry="6" fill="#00F5FF" />
            <ellipse cx="38" cy="58" rx="2" ry="4.2" fill="#080808" />
            <ellipse cx="62" cy="58" rx="2" ry="4.2" fill="#080808" />
            <polygon points="46,68 54,68 50,73" fill="#00F5FF" />
          </svg>
        </div>

        <div className="flex flex-col items-center gap-2 text-center">
          <span
            className="font-brand text-5xl tracking-[0.08em] text-ts-cyan md:text-6xl"
            style={{ WebkitTextStroke: '0.9px #00F5FF' }}
          >
            {t(locale, 'studio.name').toUpperCase()}
          </span>
          <span className="text-lg font-semibold tracking-wide text-ts-lavender">
            {t(locale, 'app.title')}
          </span>
          <span className="mt-2 rounded-full border border-ts-purple/60 bg-graphite px-4 py-1 text-sm font-medium text-ts-cyan-muted">
            {t(locale, 'splash.tagline')}
          </span>
        </div>
      </div>
    </button>
  );
};

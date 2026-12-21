import React from 'react';
import { CatAvatar } from './CatAvatar';

interface LoungeIllustrationProps {
  unlockedIds: string[];
  className?: string;
  ariaLabel: string;
}

/**
 * Cozy neon-lit dark Cat Lounge SVG for the Home Screen.
 * Progressively displays unlocked furniture items & Tourmaline mood lighting.
 * Strictly zero white/near-whites.
 */
export const LoungeIllustration: React.FC<LoungeIllustrationProps> = ({
  unlockedIds,
  className = '',
  ariaLabel,
}) => {
  const has = (id: string) => unlockedIds.includes(id);

  return (
    <svg
      viewBox="0 0 420 230"
      className={className}
      role="img"
      aria-label={ariaLabel}
    >
      {/* Wall & Floor in Void / Dark Graphite */}
      <rect x="0" y="0" width="420" height="162" fill="#141414" rx="16" />
      <rect x="0" y="160" width="420" height="70" fill="#0B0A10" rx="16" />
      <line x1="0" y1="160" x2="420" y2="160" stroke="#2D2740" strokeWidth="3" />

      {/* Floor plank lines */}
      <line x1="0" y1="184" x2="420" y2="184" stroke="#1E1C28" strokeWidth="2" />
      <line x1="0" y1="208" x2="420" y2="208" stroke="#1E1C28" strokeWidth="2" />

      {/* Window — upgraded to Moonlit Windowsill when unlocked */}
      <g>
        <rect x="148" y="24" width="124" height="92" rx="12" fill="#080808" stroke={has('windowsill') ? '#9B5CFF' : '#2D2740'} strokeWidth="4" />
        {/* Moon & stars */}
        <circle cx="232" cy="54" r="14" fill="#AAFF00" opacity="0.24" />
        <path d="M236 42 A12 12 0 1 0 236 66 A9 9 0 1 1 236 42 Z" fill="#AAFF00" />
        <circle cx="174" cy="48" r="2.2" fill="#00F5FF" />
        <circle cx="195" cy="62" r="1.8" fill="#9B5CFF" />
        <circle cx="208" cy="40" r="1.6" fill="#8EC83E" />
        {/* Crossbars */}
        <line x1="210" y1="24" x2="210" y2="116" stroke="#2D2740" strokeWidth="3" />
        <line x1="148" y1="74" x2="272" y2="74" stroke="#2D2740" strokeWidth="3" />
        {has('windowsill') && (
          <rect x="136" y="114" width="148" height="10" rx="5" fill="#251A3D" stroke="#9B5CFF" strokeWidth="2" />
        )}
      </g>

      {/* Fairy lights across top */}
      {has('fairy_lights') && (
        <g>
          <path d="M12 18 Q105 44 210 18 Q315 44 408 18" fill="none" stroke="#3B2B5E" strokeWidth="2" />
          {[42, 88, 134, 286, 332, 378].map((x, idx) => (
            <circle
              key={x}
              cx={x}
              cy={idx % 2 === 0 ? 28 : 31}
              r="5"
              fill={idx % 3 === 0 ? '#00F5FF' : idx % 3 === 1 ? '#AAFF00' : '#9B5CFF'}
            />
          ))}
        </g>
      )}

      {/* Cozy Rug */}
      {has('cozy_rug') && (
        <g>
          <ellipse cx="210" cy="196" rx="112" ry="22" fill="#251A3D" stroke="#9B5CFF" strokeWidth="2.5" />
          <ellipse cx="210" cy="196" rx="84" ry="14" fill="none" stroke="#AAFF00" strokeWidth="1.8" strokeDasharray="6 6" />
        </g>
      )}

      {/* Scratching Post */}
      {has('scratching_post') && (
        <g>
          <rect x="52" y="168" width="56" height="12" rx="6" fill="#251A3D" stroke="#9B5CFF" strokeWidth="2" />
          <rect x="72" y="102" width="16" height="68" rx="4" fill="#A8794C" stroke="#5A3316" strokeWidth="2" />
          <line x1="72" y1="114" x2="88" y2="114" stroke="#5A3316" strokeWidth="2" />
          <line x1="72" y1="128" x2="88" y2="128" stroke="#5A3316" strokeWidth="2" />
          <line x1="72" y1="142" x2="88" y2="142" stroke="#5A3316" strokeWidth="2" />
          <line x1="72" y1="156" x2="88" y2="156" stroke="#5A3316" strokeWidth="2" />
          <circle cx="80" cy="96" r="10" fill="#AAFF00" stroke="#080808" strokeWidth="2" />
        </g>
      )}

      {/* Cat Tree on Right */}
      {has('cat_tree') && (
        <g>
          <rect x="318" y="168" width="76" height="14" rx="7" fill="#251A3D" stroke="#9B5CFF" strokeWidth="2" />
          <rect x="348" y="88" width="16" height="82" rx="4" fill="#546E94" />
          <rect x="320" y="78" width="72" height="14" rx="7" fill="#9B5CFF" />
          <rect x="330" y="122" width="52" height="12" rx="6" fill="#1B2A08" stroke="#AAFF00" strokeWidth="2" />
        </g>
      )}

      {/* Yarn Basket */}
      {has('yarn_basket') && (
        <g>
          <path d="M124 180 L132 204 L172 204 L180 180 Z" fill="#6E442B" stroke="#080808" strokeWidth="2" />
          <circle cx="144" cy="176" r="11" fill="#00F5FF" stroke="#080808" strokeWidth="1.8" />
          <circle cx="161" cy="176" r="10" fill="#9B5CFF" stroke="#080808" strokeWidth="1.8" />
          <path d="M138 173 Q145 180 151 172" stroke="#080808" strokeWidth="1.6" fill="none" />
        </g>
      )}

      {/* Lounging Cats in the center */}
      <g transform="translate(178, 130)">
        <CatAvatar breed="lilac_fold" size={64} />
      </g>
      {has('portrait_ginger') && (
        <g transform="translate(238, 140)">
          <CatAvatar breed="ginger" size={50} />
        </g>
      )}
      {has('windowsill') && (
        <g transform="translate(154, 74)">
          <CatAvatar breed="tuxedo" size={44} />
        </g>
      )}
    </svg>
  );
};

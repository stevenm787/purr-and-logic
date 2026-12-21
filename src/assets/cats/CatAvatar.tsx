import React from 'react';
import type { CatBreed, PowerUpType } from '../../types/game';

interface CatAvatarProps {
  breed: CatBreed;
  powerUp?: PowerUpType;
  size?: number | string;
  className?: string;
  ariaLabel?: string;
}

/**
 * Parametric inline SVG cat avatars for all 6 breeds.
 * Strictly adheres to @tourmaline-studios-brand — ZERO white or near-whites.
 */
export const CatAvatar: React.FC<CatAvatarProps> = ({
  breed,
  powerUp = 'none',
  size = '100%',
  className = '',
  ariaLabel,
}) => {
  const isDecorative = !ariaLabel;

  const renderFace = () => {
    switch (breed) {
      case 'ginger':
        return (
          <g>
            {/* Pointy ears */}
            <polygon points="18,44 21,13 43,31" fill="#D97218" stroke="#7A3200" strokeWidth="2.5" strokeLinejoin="round" />
            <polygon points="82,44 79,13 57,31" fill="#D97218" stroke="#7A3200" strokeWidth="2.5" strokeLinejoin="round" />
            <polygon points="24,38 25,21 38,32" fill="#A64B0C" />
            <polygon points="76,38 75,21 62,32" fill="#A64B0C" />
            {/* Round head */}
            <ellipse cx="50" cy="56" rx="34" ry="29" fill="#D97218" stroke="#7A3200" strokeWidth="2.5" />
            {/* Forehead M stripes */}
            <path d="M39 33 L44 43 L50 35 L56 43 L61 33" fill="none" stroke="#7A3200" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            {/* Cheek stripes */}
            <path d="M18 55 L28 57 M19 63 L29 63 M82 55 L72 57 M81 63 L71 63" stroke="#994208" strokeWidth="2.5" strokeLinecap="round" />
            {/* Happy wink left eye, bright amber right eye */}
            <path d="M32 53 Q37 47 42 53" fill="none" stroke="#080808" strokeWidth="3.5" strokeLinecap="round" />
            <ellipse cx="63" cy="53" rx="5.2" ry="6" fill="#080808" />
            <circle cx="64.8" cy="51" r="2" fill="#FFB03A" />
            {/* Nose + smile */}
            <polygon points="46,61 54,61 50,66" fill="#7A3200" />
            <path d="M43 68 Q50 74 57 68" fill="none" stroke="#4D1E00" strokeWidth="2.6" strokeLinecap="round" />
          </g>
        );

      case 'tuxedo':
        return (
          <g>
            {/* Sleek ears */}
            <polygon points="19,45 20,12 42,32" fill="#1D1C26" stroke="#9B5CFF" strokeWidth="2.2" strokeLinejoin="round" />
            <polygon points="81,45 80,12 58,32" fill="#1D1C26" stroke="#9B5CFF" strokeWidth="2.2" strokeLinejoin="round" />
            <polygon points="24,39 24,20 38,32" fill="#3B2B5E" />
            <polygon points="76,39 76,20 62,32" fill="#3B2B5E" />
            {/* Head */}
            <ellipse cx="50" cy="56" rx="33" ry="28" fill="#1D1C26" stroke="#9B5CFF" strokeWidth="2.4" />
            {/* Cool cyan-steel muzzle & tuxedo bib (zero white!) */}
            <path d="M50 55 C38 55 31 64 31 76 C37 82 43 84 50 84 C57 84 63 82 69 76 C69 64 62 55 50 55 Z" fill="#46C7D6" />
            <polygon points="44,82 50,76 56,82 50,86" fill="#9B5CFF" />
            {/* Neon Cyan sharp eyes */}
            <ellipse cx="37" cy="50" rx="6" ry="5.5" fill="#00F5FF" />
            <ellipse cx="63" cy="50" rx="6" ry="5.5" fill="#00F5FF" />
            <ellipse cx="37" cy="50" rx="2.1" ry="4.4" fill="#080808" />
            <ellipse cx="63" cy="50" rx="2.1" ry="4.4" fill="#080808" />
            {/* Nose + smirk */}
            <polygon points="46,61 54,61 50,66" fill="#080808" />
            <path d="M44 69 Q50 73 56 69" fill="none" stroke="#080808" strokeWidth="2.5" strokeLinecap="round" />
          </g>
        );

      case 'siamese':
        return (
          <g>
            {/* Dark espresso tall ears */}
            <polygon points="17,45 18,10 43,31" fill="#3B2217" stroke="#6E442B" strokeWidth="2" strokeLinejoin="round" />
            <polygon points="83,45 82,10 57,31" fill="#3B2217" stroke="#6E442B" strokeWidth="2" strokeLinejoin="round" />
            {/* Toasted amber-caramel head */}
            <ellipse cx="50" cy="56" rx="32" ry="29" fill="#B87D4B" stroke="#6E442B" strokeWidth="2.4" />
            {/* Chocolate point mask */}
            <ellipse cx="50" cy="58" rx="22" ry="16" fill="#3B2217" opacity="0.92" />
            {/* Sapphire Neon Lime eyes */}
            <ellipse cx="38" cy="53" rx="6.2" ry="5.6" fill="#AAFF00" />
            <ellipse cx="62" cy="53" rx="6.2" ry="5.6" fill="#AAFF00" />
            <ellipse cx="38" cy="53" rx="2.1" ry="4.3" fill="#080808" />
            <ellipse cx="62" cy="53" rx="2.1" ry="4.3" fill="#080808" />
            <circle cx="39.8" cy="51.2" r="1.4" fill="#8EC83E" />
            <circle cx="63.8" cy="51.2" r="1.4" fill="#8EC83E" />
            {/* Nose + gentle mouth */}
            <polygon points="46,62 54,62 50,66" fill="#8C5432" />
            <path d="M44 68 Q50 72 56 68" fill="none" stroke="#B87D4B" strokeWidth="2.2" strokeLinecap="round" />
          </g>
        );

      case 'calico':
        return (
          <g>
            {/* Roundish calico ears */}
            <polygon points="18,46 22,16 43,32" fill="#D4621C" stroke="#5A3316" strokeWidth="2.3" strokeLinejoin="round" />
            <polygon points="82,46 78,16 57,32" fill="#1E1A24" stroke="#5A3316" strokeWidth="2.3" strokeLinejoin="round" />
            {/* Warm honey-tan base */}
            <ellipse cx="50" cy="57" rx="35" ry="28" fill="#A8794C" stroke="#5A3316" strokeWidth="2.4" />
            {/* Distinct calico patches */}
            <path d="M18 52 C20 35 37 28 45 36 C42 46 31 53 18 52 Z" fill="#D4621C" />
            <path d="M82 50 C80 35 66 28 57 35 C59 45 69 52 82 50 Z" fill="#1E1A24" />
            {/* Rosy neon cheeks */}
            <ellipse cx="29" cy="64" rx="6.5" ry="4" fill="#D44882" opacity="0.65" />
            <ellipse cx="71" cy="64" rx="6.5" ry="4" fill="#D44882" opacity="0.65" />
            {/* Cute wide dark eyes */}
            <circle cx="38" cy="54" r="5.5" fill="#080808" />
            <circle cx="62" cy="54" r="5.5" fill="#080808" />
            <circle cx="39.8" cy="52" r="2" fill="#8EC83E" />
            <circle cx="63.8" cy="52" r="2" fill="#8EC83E" />
            {/* Nose + w smile */}
            <polygon points="46,61 54,61 50,65.5" fill="#D44882" />
            <path d="M43 68 Q46.5 73 50 68 Q53.5 73 57 68" fill="none" stroke="#2D190C" strokeWidth="2.4" strokeLinecap="round" />
          </g>
        );

      case 'russian_blue':
        return (
          <g>
            {/* Extra tall sleek diamond-ish ears */}
            <polygon points="18,46 15,8 42,30" fill="#546E94" stroke="#22314A" strokeWidth="2.4" strokeLinejoin="round" />
            <polygon points="82,46 85,8 58,30" fill="#546E94" stroke="#22314A" strokeWidth="2.4" strokeLinejoin="round" />
            <polygon points="22,38 20,17 37,31" fill="#324766" />
            <polygon points="78,38 80,17 63,31" fill="#324766" />
            {/* Sleek tapered head */}
            <path d="M18 52 C18 34 32 27 50 27 C68 27 82 34 82 52 C82 71 67 84 50 84 C33 84 18 71 18 52 Z" fill="#546E94" stroke="#22314A" strokeWidth="2.4" />
            {/* Soft slate muzzle highlight */}
            <ellipse cx="50" cy="65" rx="14" ry="9" fill="#6F8CB5" opacity="0.55" />
            {/* Regal golden eyes */}
            <ellipse cx="37" cy="51" rx="6" ry="4.8" fill="#E0B22C" />
            <ellipse cx="63" cy="51" rx="6" ry="4.8" fill="#E0B22C" />
            <ellipse cx="37" cy="51" rx="2" ry="3.8" fill="#080808" />
            <ellipse cx="63" cy="51" rx="2" ry="3.8" fill="#080808" />
            {/* Nose + serene smile */}
            <polygon points="46,61 54,61 50,65" fill="#22314A" />
            <path d="M44 68 Q50 71.5 56 68" fill="none" stroke="#182233" strokeWidth="2.4" strokeLinecap="round" />
            {/* Whiskers */}
            <path d="M14 60 L29 62 M15 67 L29 66 M86 60 L71 62 M85 67 L71 66" stroke="#22314A" strokeWidth="1.8" strokeLinecap="round" />
          </g>
        );

      case 'lilac_fold':
        return (
          <g>
            {/* Brand-accent Tourmaline Fold — distinctive folded ears! */}
            <path d="M19 50 Q16 32 32 30 Q36 37 29 47 Z" fill="#5529A6" stroke="#AAFF00" strokeWidth="2" />
            <path d="M81 50 Q84 32 68 30 Q64 37 71 47 Z" fill="#5529A6" stroke="#AAFF00" strokeWidth="2" />
            {/* Plump Electric Purple head */}
            <ellipse cx="50" cy="57" rx="34" ry="27" fill="#9B5CFF" stroke="#AAFF00" strokeWidth="2.3" />
            {/* Tourmaline crystal forehead emblem */}
            <polygon points="50,35 55,42 50,49 45,42" fill="#00F5FF" stroke="#080808" strokeWidth="1.4" />
            {/* Bright Neon Lime eyes */}
            <circle cx="37" cy="55" r="5.8" fill="#080808" />
            <circle cx="63" cy="55" r="5.8" fill="#080808" />
            <circle cx="37" cy="55" r="3.4" fill="#AAFF00" />
            <circle cx="63" cy="55" r="3.4" fill="#AAFF00" />
            <circle cx="38.5" cy="53.4" r="1.2" fill="#080808" />
            <circle cx="64.5" cy="53.4" r="1.2" fill="#080808" />
            {/* Cute nose + joyful mouth */}
            <polygon points="46,63 54,63 50,67" fill="#5529A6" />
            <path d="M43 70 Q50 75 57 70" fill="none" stroke="#1E1038" strokeWidth="2.5" strokeLinecap="round" />
          </g>
        );
    }
  };

  const renderPowerUpOverlay = () => {
    if (powerUp === 'none') return null;

    if (powerUp === 'zoomies_h') {
      return (
        <g aria-hidden="true">
          <rect x="4" y="4" width="92" height="92" rx="22" fill="none" stroke="#AAFF00" strokeWidth="4" strokeDasharray="10 6" />
          <polygon points="6,50 18,40 18,60" fill="#AAFF00" stroke="#080808" strokeWidth="1.5" />
          <polygon points="94,50 82,40 82,60" fill="#AAFF00" stroke="#080808" strokeWidth="1.5" />
        </g>
      );
    }

    if (powerUp === 'zoomies_v') {
      return (
        <g aria-hidden="true">
          <rect x="4" y="4" width="92" height="92" rx="22" fill="none" stroke="#AAFF00" strokeWidth="4" strokeDasharray="10 6" />
          <polygon points="50,6 40,18 60,18" fill="#AAFF00" stroke="#080808" strokeWidth="1.5" />
          <polygon points="50,94 40,82 60,82" fill="#AAFF00" stroke="#080808" strokeWidth="1.5" />
        </g>
      );
    }

    if (powerUp === 'yarn_bomb') {
      return (
        <g aria-hidden="true">
          <circle cx="50" cy="50" r="45" fill="none" stroke="#00F5FF" strokeWidth="4.5" />
          <circle cx="78" cy="20" r="14" fill="#00F5FF" stroke="#080808" strokeWidth="2.5" />
          <path d="M70 16 Q78 24 86 16 M70 24 Q78 16 86 24" stroke="#080808" strokeWidth="2" fill="none" />
        </g>
      );
    }

    // catnip_rainbow — prismatic Tourmaline orb
    return (
      <g aria-hidden="true">
        <circle cx="50" cy="50" r="44" fill="#141414" stroke="#AAFF00" strokeWidth="4" />
        <circle cx="50" cy="50" r="36" fill="#251A3D" stroke="#9B5CFF" strokeWidth="3.5" strokeDasharray="8 5" />
        <polygon points="50,18 59,41 82,50 59,59 50,82 41,59 18,50 41,41" fill="#00F5FF" stroke="#080808" strokeWidth="2" />
        <polygon points="50,31 55,45 69,50 55,55 50,69 45,55 31,50 45,45" fill="#AAFF00" />
      </g>
    );
  };

  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      className={className}
      role={isDecorative ? undefined : 'img'}
      aria-label={ariaLabel}
      aria-hidden={isDecorative ? true : undefined}
    >
      {powerUp !== 'catnip_rainbow' && renderFace()}
      {renderPowerUpOverlay()}
    </svg>
  );
};

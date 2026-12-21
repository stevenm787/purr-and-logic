/**
 * Official Tourmaline Studios Brand Contract (`@tourmaline-studios-brand`)
 *
 * STRICT RULE: ZERO white (#FFFFFF) or near-white/cream/off-white variants anywhere.
 */
export const BRAND_TOKENS = {
  studio: 'Tourmaline Studios',
  colors: {
    void: '#080808',
    graphite: '#141414',
    graphiteRaised: '#1E1C28',
    purpleSurface: '#251A3D',
    cyanSurface: '#0B2A30',
    limeSurface: '#1B2A08',
    electricPurple: '#9B5CFF',
    lavenderBright: '#BA8CFF',
    neonCyan: '#00F5FF',
    calmCyan: '#52C8D4',
    neonLime: '#AAFF00',
    calmLime: '#8EC83E',
    conflictBg: '#2E1020',
    conflictFg: '#FF61A6',
    borderSubtle: '#2D2740',
    borderStrong: '#6941B5',
  },
  cats: {
    ginger: { primary: '#D97218', secondary: '#7A3200', accent: '#FFB03A' },
    tuxedo: { primary: '#1D1C26', secondary: '#46C7D6', accent: '#00F5FF' },
    siamese: { primary: '#B87D4B', secondary: '#3B2217', accent: '#AAFF00' },
    calico: { primary: '#A8794C', secondary: '#D4621C', accent: '#D44882' },
    russian_blue: { primary: '#546E94', secondary: '#2E405C', accent: '#E0B22C' },
    lilac_fold: { primary: '#9B5CFF', secondary: '#5529A6', accent: '#AAFF00' },
  },
  fonts: {
    brand: '"Tourmaline", system-ui, sans-serif',
    sans: '-apple-system, BlinkMacSystemFont, "SF Pro Rounded", "SF Pro Display", system-ui, sans-serif',
  },
  typography: {
    minTouchTargetPx: 52,
    minContrastRatio: 4.5,
  },
} as const;

export type BrandTokens = typeof BRAND_TOKENS;

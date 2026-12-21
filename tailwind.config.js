/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        void: '#080808',
        graphite: '#141414',
        'graphite-raised': '#1E1C28',
        'purple-surface': '#251A3D',
        'cyan-surface': '#0B2A30',
        'ts-purple': '#9B5CFF',
        'ts-lavender': '#BA8CFF',
        'ts-cyan': '#00F5FF',
        'ts-cyan-muted': '#52C8D4',
        'ts-lime': '#AAFF00',
        'ts-conflict-bg': '#2E1020',
        'ts-conflict-fg': '#FF61A6',
      },
      fontFamily: {
        brand: ['"Tourmaline"', 'system-ui', 'sans-serif'],
        sans: [
          '-apple-system',
          'BlinkMacSystemFont',
          '"SF Pro Rounded"',
          '"SF Pro Display"',
          'system-ui',
          'sans-serif',
        ],
      },
    },
  },
  plugins: [],
};

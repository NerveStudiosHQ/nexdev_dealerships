/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        ox: {
          bg: '#000000',
          surface: '#0a0a0a',
          card: '#111111',
          elevated: '#181818',
          hover: '#222222',
          active: '#2a2a2a',
          border: 'rgba(255,255,255,0.10)',
          'border-light': 'rgba(255,255,255,0.18)',
          // Greys are remapped much brighter so the UI reads as black/white
          // with high contrast, not dark grey on dark grey.
          dim: '#a1a1aa',
          muted: '#d4d4d8',
          subtle: '#e4e4e7',
          text: '#f4f4f5',
          bright: '#ffffff',
          accent: '#ffffff',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      borderRadius: {
        ox: '10px',
        'ox-lg': '14px',
        'ox-sm': '6px',
      },
      animation: {
        'fade-in':  'fade-in  0.18s ease-out forwards',
        'fade-out': 'fade-out 0.18s ease-in  forwards',
        'slide-up': 'slide-up 0.25s ease-out',
        'slide-in-left':  'slide-in-left  0.35s cubic-bezier(0.22, 1, 0.36, 1)',
        'slide-in-right': 'slide-in-right 0.35s cubic-bezier(0.22, 1, 0.36, 1)',
        'scale-in': 'scale-in 0.2s ease-out',
      },
      keyframes: {
        'fade-in':       { from: { opacity: 0 }, to: { opacity: 1 } },
        'fade-out':      { from: { opacity: 1 }, to: { opacity: 0 } },
        'slide-up':      { from: { opacity: 0, transform: 'translateY(6px)' }, to: { opacity: 1, transform: 'translateY(0)' } },
        'slide-in-left': { from: { opacity: 0, transform: 'translateX(-30px)' }, to: { opacity: 1, transform: 'translateX(0)' } },
        'slide-in-right':{ from: { opacity: 0, transform: 'translateX(30px)' },  to: { opacity: 1, transform: 'translateX(0)' } },
        'scale-in':      { from: { opacity: 0, transform: 'scale(0.97)' }, to: { opacity: 1, transform: 'scale(1)' } },
      },
    },
  },
  plugins: [],
};

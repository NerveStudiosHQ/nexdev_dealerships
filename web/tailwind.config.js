/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // ── Themeable accent ─────────────────────────────────────────────
        // The hard white accent is driven by a CSS variable so server owners
        // can recolor the entire UI from one value. Every text-white /
        // bg-white / border-white/[x] utility follows --nex-accent-rgb and
        // defaults to pure white, so the stock look is unchanged.
        white: 'rgb(var(--nex-accent-rgb, 255 255 255) / <alpha-value>)',
        // Readable foreground that sits ON an accent fill (primary buttons,
        // active chips). Black for light accents, white for dark — computed
        // at runtime from the accent's luminance.
        'accent-fg': 'rgb(var(--nex-accent-fg, 9 9 11) / <alpha-value>)',
        // ── Solid Mantine dark scale — no alpha washes anywhere ──────────
        ox: {
          bg: '#141517',
          surface: '#1a1b1e',
          card: '#25262b',
          elevated: '#2c2e33',
          hover: '#2c2e33',
          active: '#373a40',
          border: '#2c2e33',
          'border-light': '#373a40',
          'border-bright': '#5c5f66',
          dim: '#909296',
          muted: '#a6a7ab',
          subtle: '#c1c2c5',
          text: '#c1c2c5',
          bright: 'rgb(var(--nex-accent-rgb, 255 255 255) / <alpha-value>)',
          accent: 'rgb(var(--nex-accent-rgb, 255 255 255) / <alpha-value>)',
          'accent-dim': '#25262b',
          'accent-glow': '#373a40',
          danger: '#f87171',
          'danger-dim': '#2b1d1f',
          'danger-glow': '#6e3a3e',
          success: '#4ade80',
        },
        nex: {
          bg: '#141517',
          surface: '#1a1b1e',
          card: '#25262b',
          elevated: '#2c2e33',
          hover: '#2c2e33',
          active: '#373a40',
          border: '#2c2e33',
          'border-light': '#373a40',
          'border-bright': '#5c5f66',
          dim: '#5c5f66',
          muted: '#909296',
          subtle: '#c1c2c5',
          text: '#c1c2c5',
          bright: 'rgb(var(--nex-accent-rgb, 255 255 255) / <alpha-value>)',
          accent: 'rgb(var(--nex-accent-rgb, 255 255 255) / <alpha-value>)',
          'accent-dim': '#25262b',
          'accent-glow': '#373a40',
          danger: '#f87171',
          'danger-dim': '#2b1d1f',
          'danger-glow': '#6e3a3e',
          success: '#4ade80',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      borderRadius: {
        ox: '8px',
        'ox-lg': '12px',
        'ox-sm': '6px',
        nex: '8px',
        'nex-lg': '12px',
        'nex-sm': '6px',
      },
      boxShadow: {
        panel: '0 20px 60px rgba(0,0,0,0.65)',
        modal: '0 20px 60px rgba(0,0,0,0.65)',
        card: '0 1px 3px rgba(0,0,0,0.35)',
        'card-hover': '0 14px 30px -16px rgba(0,0,0,0.70)',
      },
      backgroundImage: {
        // Solid tokens kept under their legacy names so existing markup
        // resolves to flat Mantine surfaces instead of gradients.
        'gradient-panel': 'linear-gradient(180deg, #1a1b1e, #1a1b1e)',
        'gradient-accent': 'linear-gradient(180deg, rgb(var(--nex-accent-rgb,255 255 255)), rgb(var(--nex-accent-rgb,255 255 255)))',
        'gradient-active': 'linear-gradient(180deg, #2c2e33, #2c2e33)',
        'gradient-card-hover': 'linear-gradient(180deg, #2c2e33, #2c2e33)',
      },
      animation: {
        'fade-in':  'fade-in  0.18s ease-out forwards',
        'fade-out': 'fade-out 0.18s ease-in  forwards',
        'slide-up': 'slide-up 0.25s ease-out',
        'slide-in-left':  'slide-in-left  0.35s cubic-bezier(0.22, 1, 0.36, 1)',
        'slide-in-right': 'slide-in-right 0.35s cubic-bezier(0.22, 1, 0.36, 1)',
        'scale-in': 'scale-in 0.2s ease-out',
        'float':    'float 3s ease-in-out infinite',
      },
      keyframes: {
        'fade-in':       { from: { opacity: 0 }, to: { opacity: 1 } },
        'fade-out':      { from: { opacity: 1 }, to: { opacity: 0 } },
        'slide-up':      { from: { opacity: 0, transform: 'translateY(6px)' }, to: { opacity: 1, transform: 'translateY(0)' } },
        'slide-in-left': { from: { opacity: 0, transform: 'translateX(-30px)' }, to: { opacity: 1, transform: 'translateX(0)' } },
        'slide-in-right':{ from: { opacity: 0, transform: 'translateX(30px)' },  to: { opacity: 1, transform: 'translateX(0)' } },
        'scale-in':      { from: { opacity: 0, transform: 'scale(0.97)' }, to: { opacity: 1, transform: 'scale(1)' } },
        'float':         { '0%, 100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-4px)' } },
      },
      transitionTimingFunction: {
        'out-expo': 'cubic-bezier(0.16, 1, 0.3, 1)',
      },
    },
  },
  plugins: [],
};

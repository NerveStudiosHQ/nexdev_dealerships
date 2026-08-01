/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // ── Themeable accent ─────────────────────────────────────────────
        // The hard white accent is driven by a CSS variable so server owners
        // can recolor the entire UI from one value. Every text-white /
        // bg-white / border-white/[x] utility follows --nexdev-accent-rgb and
        // defaults to pure white, so the stock look is unchanged.
        white: 'rgb(var(--nexdev-accent-rgb, 255 255 255) / <alpha-value>)',
        // Readable foreground that sits ON an accent fill (primary buttons,
        // active chips). Black for light accents, white for dark — computed
        // at runtime from the accent's luminance.
        'accent-fg': 'rgb(var(--nexdev-accent-fg, 9 9 11) / <alpha-value>)',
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
          bright: 'rgb(var(--nexdev-accent-rgb, 255 255 255) / <alpha-value>)',
          accent: 'rgb(var(--nexdev-accent-rgb, 255 255 255) / <alpha-value>)',
          'accent-dim': '#25262b',
          'accent-glow': '#373a40',
          danger: '#f87171',
          'danger-dim': '#2b1d1f',
          'danger-glow': '#6e3a3e',
          success: '#4ade80',
        },
        nexdev: {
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
          bright: 'rgb(var(--nexdev-accent-rgb, 255 255 255) / <alpha-value>)',
          accent: 'rgb(var(--nexdev-accent-rgb, 255 255 255) / <alpha-value>)',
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
        ox: '9px',
        'ox-lg': '14px',
        'ox-sm': '7px',
        nexdev: '9px',
        'nexdev-lg': '14px',
        'nexdev-sm': '7px',
      },
      boxShadow: {
        panel: '0 0 0 1px rgba(0,0,0,0.55), 0 30px 70px -14px rgba(0,0,0,0.82), inset 0 1px 0 rgba(255,255,255,0.05)',
        modal: '0 0 0 1px rgba(0,0,0,0.55), 0 30px 70px -14px rgba(0,0,0,0.82), inset 0 1px 0 rgba(255,255,255,0.05)',
        card: '0 1px 2px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.035)',
        'card-hover': '0 14px 30px -16px rgba(0,0,0,0.70)',
        // Focus/emphasis rings driven by the themeable accent.
        'glow-accent': '0 0 0 3px rgb(var(--nexdev-accent-rgb) / 0.14)',
        'glow-danger': '0 0 0 3px rgba(239,68,68,0.16)',
        inset: 'inset 0 1px 3px rgba(0,0,0,0.45)',
      },
      backgroundImage: {
        // Solid tokens kept under their legacy names so existing markup
        // resolves to flat Mantine surfaces instead of gradients.
        'gradient-panel': 'linear-gradient(180deg, #1a1b1e, #1a1b1e)',
        'gradient-accent': 'linear-gradient(180deg, rgb(var(--nexdev-accent-rgb,255 255 255)), rgb(var(--nexdev-accent-rgb,255 255 255)))',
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
        // List-item entrance. `both` fill so a staggered item stays hidden
        // during its delay instead of flashing in at full opacity first.
        'rise':     'rise 0.28s cubic-bezier(0.16, 1, 0.3, 1) both',
        // Dialog entrance, replacing framer's dialogPop preset.
        'pop-in':   'pop-in 0.18s cubic-bezier(0.16, 1, 0.3, 1) both',
        // Slow opacity pulse for the placement crosshair. Opacity-only so CEF
        // never re-rasterizes the layer.
        'glow-pulse': 'glow-pulse 1.8s ease-in-out infinite',
      },
      keyframes: {
        'fade-in':       { from: { opacity: 0 }, to: { opacity: 1 } },
        'fade-out':      { from: { opacity: 1 }, to: { opacity: 0 } },
        'slide-up':      { from: { opacity: 0, transform: 'translateY(6px)' }, to: { opacity: 1, transform: 'translateY(0)' } },
        'slide-in-left': { from: { opacity: 0, transform: 'translateX(-30px)' }, to: { opacity: 1, transform: 'translateX(0)' } },
        'slide-in-right':{ from: { opacity: 0, transform: 'translateX(30px)' },  to: { opacity: 1, transform: 'translateX(0)' } },
        'scale-in':      { from: { opacity: 0, transform: 'scale(0.97)' }, to: { opacity: 1, transform: 'scale(1)' } },
        'float':         { '0%, 100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-4px)' } },
        'glow-pulse':    { '0%, 100%': { opacity: 1 }, '50%': { opacity: 0.45 } },
        'rise':          { from: { opacity: 0, transform: 'translateY(10px)' }, to: { opacity: 1, transform: 'none' } },
        'pop-in':        { from: { opacity: 0, transform: 'scale(0.97) translateY(6px)' }, to: { opacity: 1, transform: 'none' } },
      },
      transitionTimingFunction: {
        'out-expo': 'cubic-bezier(0.16, 1, 0.3, 1)',
      },
    },
  },
  plugins: [],
};

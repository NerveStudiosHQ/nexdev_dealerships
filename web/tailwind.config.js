/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // ── Themeable accent ─────────────────────────────────────────────
        // The hard white accent is now driven by a CSS variable so server
        // owners can recolor the entire UI from one value. Every text-white /
        // bg-white / border-white/[x] utility follows --nex-accent-rgb and
        // defaults to pure white, so the stock look is unchanged.
        white: 'rgb(var(--nex-accent-rgb, 255 255 255) / <alpha-value>)',
        // Readable foreground that sits ON an accent fill (primary buttons,
        // active chips). Black for light accents, white for dark — computed
        // at runtime from the accent's luminance.
        'accent-fg': 'rgb(var(--nex-accent-fg, 9 9 11) / <alpha-value>)',
        ox: {
          bg: '#000000',
          surface: '#0a0a0a',
          card: '#111111',
          elevated: '#181818',
          hover: '#222222',
          active: '#2a2a2a',
          // Borders are a faint wash of the (themeable) accent.
          border: 'rgb(var(--nex-accent-rgb, 255 255 255) / 0.10)',
          'border-light': 'rgb(var(--nex-accent-rgb, 255 255 255) / 0.18)',
          'border-bright': 'rgb(var(--nex-accent-rgb, 255 255 255) / 0.26)',
          // Greys are remapped much brighter so the UI reads as black/white
          // with high contrast, not dark grey on dark grey.
          dim: '#a1a1aa',
          muted: '#d4d4d8',
          subtle: '#e4e4e7',
          text: '#f4f4f5',
          // "bright"/"accent" follow the themeable accent so headings + active
          // states recolor with the configured accent color.
          bright: 'rgb(var(--nex-accent-rgb, 255 255 255) / <alpha-value>)',
          accent: 'rgb(var(--nex-accent-rgb, 255 255 255) / <alpha-value>)',
          'accent-dim': 'rgb(var(--nex-accent-rgb, 255 255 255) / 0.08)',
          'accent-glow': 'rgb(var(--nex-accent-rgb, 255 255 255) / 0.22)',
          danger: '#f87171',
          'danger-dim': 'rgba(248,113,113,0.14)',
          'danger-glow': 'rgba(248,113,113,0.30)',
          success: '#4ade80',
        },
        // Full hotel "nex" palette, available alongside the ox tokens so the
        // ported components/effects speak the same names as the source UI.
        nex: {
          bg: '#09090b',
          surface: '#0e0e11',
          card: '#141417',
          elevated: '#1a1a1e',
          hover: '#1f1f24',
          active: '#27272d',
          border: 'rgb(var(--nex-accent-rgb, 255 255 255) / 0.07)',
          'border-light': 'rgb(var(--nex-accent-rgb, 255 255 255) / 0.12)',
          'border-bright': 'rgb(var(--nex-accent-rgb, 255 255 255) / 0.18)',
          dim: '#85858f',
          muted: '#a9a9b3',
          subtle: '#cbcbd3',
          text: '#ececf0',
          bright: 'rgb(var(--nex-accent-rgb, 255 255 255) / <alpha-value>)',
          accent: 'rgb(var(--nex-accent-rgb, 255 255 255) / <alpha-value>)',
          'accent-dim': 'rgb(var(--nex-accent-rgb, 255 255 255) / 0.08)',
          'accent-glow': 'rgb(var(--nex-accent-rgb, 255 255 255) / 0.22)',
          danger: '#f87171',
          'danger-dim': 'rgba(248,113,113,0.14)',
          'danger-glow': 'rgba(248,113,113,0.30)',
          success: '#4ade80',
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
        nex: '10px',
        'nex-lg': '14px',
        'nex-sm': '6px',
      },
      boxShadow: {
        panel:        '0 40px 80px -20px rgba(0,0,0,0.90), 0 0 0 1px rgb(var(--nex-accent-rgb,255 255 255) / 0.07), inset 0 1px 0 rgb(var(--nex-accent-rgb,255 255 255) / 0.05)',
        modal:        '0 30px 60px -12px rgba(0,0,0,0.85), 0 0 0 1px rgb(var(--nex-accent-rgb,255 255 255) / 0.10), inset 0 1px 0 rgb(var(--nex-accent-rgb,255 255 255) / 0.05)',
        card:         '0 1px 0 rgba(255,255,255,0.03), inset 0 1px 0 rgba(255,255,255,0.025)',
        'card-hover': '0 14px 30px -16px rgba(0,0,0,0.70), 0 0 0 1px rgb(var(--nex-accent-rgb,255 255 255) / 0.16), inset 0 1px 0 rgba(255,255,255,0.05)',
        'glow-accent':'0 0 28px -2px rgb(var(--nex-accent-rgb,255 255 255) / 0.30), 0 0 0 1px rgb(var(--nex-accent-rgb,255 255 255) / 0.22)',
        'glow-danger':'0 0 32px -2px rgba(248,113,113,0.35)',
        'inset-light':'inset 0 1px 0 rgba(255,255,255,0.05)',
      },
      backgroundImage: {
        'gradient-panel': 'linear-gradient(135deg, #14141a 0%, #0d0d10 100%)',
        'gradient-accent': 'linear-gradient(135deg, rgb(var(--nex-accent-rgb,255 255 255)) 0%, rgb(var(--nex-accent-rgb,255 255 255) / 0.82) 100%)',
        'gradient-active': 'linear-gradient(90deg, rgb(var(--nex-accent-rgb,255 255 255) / 0.10) 0%, rgb(var(--nex-accent-rgb,255 255 255) / 0.02) 100%)',
        'gradient-card-hover': 'linear-gradient(135deg, #1c1c22 0%, #15151a 100%)',
      },
      animation: {
        'fade-in':  'fade-in  0.18s ease-out forwards',
        'fade-out': 'fade-out 0.18s ease-in  forwards',
        'slide-up': 'slide-up 0.25s ease-out',
        'slide-in-left':  'slide-in-left  0.35s cubic-bezier(0.22, 1, 0.36, 1)',
        'slide-in-right': 'slide-in-right 0.35s cubic-bezier(0.22, 1, 0.36, 1)',
        'scale-in': 'scale-in 0.2s ease-out',
        // Living-background + accent effects ported from the hotel UI.
        'glow-pulse': 'glow-pulse 2.4s ease-in-out infinite',
        'float':      'float 3s ease-in-out infinite',
        'sweep':      'sweep 2.4s ease-in-out infinite',
      },
      keyframes: {
        'fade-in':       { from: { opacity: 0 }, to: { opacity: 1 } },
        'fade-out':      { from: { opacity: 1 }, to: { opacity: 0 } },
        'slide-up':      { from: { opacity: 0, transform: 'translateY(6px)' }, to: { opacity: 1, transform: 'translateY(0)' } },
        'slide-in-left': { from: { opacity: 0, transform: 'translateX(-30px)' }, to: { opacity: 1, transform: 'translateX(0)' } },
        'slide-in-right':{ from: { opacity: 0, transform: 'translateX(30px)' },  to: { opacity: 1, transform: 'translateX(0)' } },
        'scale-in':      { from: { opacity: 0, transform: 'scale(0.97)' }, to: { opacity: 1, transform: 'scale(1)' } },
        'glow-pulse':    { '0%, 100%': { opacity: '0.45' }, '50%': { opacity: '0.9' } },
        'float':         { '0%, 100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-4px)' } },
        'sweep':         { '0%': { transform: 'translateX(-120%)', opacity: '0.0' }, '40%': { opacity: '0.30' }, '100%': { transform: 'translateX(120%)', opacity: '0.0' } },
      },
      transitionTimingFunction: {
        // exposes as `ease-out-expo` (Tailwind prepends `ease-`)
        'out-expo': 'cubic-bezier(0.16, 1, 0.3, 1)',
      },
    },
  },
  plugins: [],
};

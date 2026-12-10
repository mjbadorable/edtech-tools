import type { Config } from 'tailwindcss';
import plugin from 'tailwindcss/plugin';

const config: Config = {
  // Manual toggle: `.dark` on <html>, set before paint by the inline script in layout.tsx.
  darkMode: 'class',
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-geist-sans)', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['var(--font-geist-sans)', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['var(--font-geist-mono)', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        canvas: 'var(--canvas)',
        surface: 'var(--surface)',
        'surface-hover': 'var(--surface-hover)',
        panel: 'var(--panel)',
        thead: 'var(--thead)',
        rowhover: 'var(--rowhover)',
        hair: 'var(--hair)',
        'hair-soft': 'var(--hair-soft)',
        'hair-strong': 'var(--hair-strong)',
        'edge-focus': 'var(--edge-focus)',
        focusring: 'var(--focusring)',
        wash: 'var(--wash)',
        'wash-strong': 'var(--wash-strong)',
        scrim: 'var(--scrim)',
        accent: 'var(--accent)',
        brand: 'var(--brand)',
        capsule: 'var(--capsule)',
        'accent-soft': 'var(--accent-soft)',
        'accent-line': 'var(--accent-line)',
        ink: 'var(--ink)',
        'ink-2': 'var(--ink-2)',
        'ink-3': 'var(--ink-3)',
        'qa-bg': 'var(--qa-bg)',
        'qa-bar': 'var(--qa-bar)',
        'qa-s1': 'var(--qa-s1)',
        'qa-s2': 'var(--qa-s2)',
        'qa-s3': 'var(--qa-s3)',
        'qa-s3b': 'var(--qa-s3b)',
        'qa-hov': 'var(--qa-hov)',
        'qa-rowh': 'var(--qa-rowh)',
        'qa-track': 'var(--qa-track)',
        'qa-seg': 'var(--qa-seg)',
        'qa-menu': 'var(--qa-menu)',
        'qa-ink': 'var(--qa-ink)',
        'qa-ink2': 'var(--qa-ink2)',
        'qa-ink3': 'var(--qa-ink3)',
        'qa-ink4': 'var(--qa-ink4)',
        'qa-link': 'var(--qa-link)',
        'qa-blue-t': 'var(--qa-blue-t)',
        'qa-blue-b': 'var(--qa-blue-b)',
        'qa-green-t': 'var(--qa-green-t)',
        'qa-green-b': 'var(--qa-green-b)',
        'qa-red-t': 'var(--qa-red-t)',
        'qa-red-b': 'var(--qa-red-b)',
        'qa-violet-t': 'var(--qa-violet-t)',
        'qa-violet-b': 'var(--qa-violet-b)',
        'qa-amber-t': 'var(--qa-amber-t)',
        'qa-accent': 'var(--qa-accent)',
        'qa-accent-h': 'var(--qa-accent-h)',
        'qa-primary-fg': 'var(--qa-primary-fg)',
        'qa-brand': 'var(--qa-brand)',
        'qa-gold': 'var(--qa-gold)',
        'qa-gold-ink': 'var(--qa-gold-ink)',
        'qa-gold-soft': 'var(--qa-gold-soft)',
      },
    },
  },
  plugins: [
    plugin(({ addVariant }) => {
      addVariant('hover-fine', '@media (hover:hover) and (pointer:fine) { &:hover }');
    }),
  ],
};

export default config;

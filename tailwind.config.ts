/** @type {import('tailwindcss').Config} */
export default {
  // Manual toggle: `.dark` on <html>, set before paint by the inline script in layout.tsx.
  darkMode: 'class',
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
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
      },
    },
  },
  plugins: [],
};

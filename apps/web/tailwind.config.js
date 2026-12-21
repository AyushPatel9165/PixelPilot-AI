/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        canvas: 'var(--pp-canvas)',
        sidebar: 'var(--pp-sidebar)',
        surface: 'var(--pp-surface)',
        'surface-raised': 'var(--pp-surface-raised)',
        border: 'var(--pp-border)',
        foreground: 'var(--pp-foreground)',
        muted: 'var(--pp-muted)',
        primary: 'var(--pp-primary)',
        'primary-hover': 'var(--pp-primary-hover)',
        'primary-subtle': 'var(--pp-primary-subtle)',
        success: 'var(--pp-success)',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['Roboto Mono', 'Consolas', 'monospace'],
      },
      borderRadius: {
        card: '12px',
        control: '8px',
      },
      boxShadow: {
        card: '0 1px 2px rgb(16 19 27 / 0.06)',
      },
    },
  },
  plugins: [],
}

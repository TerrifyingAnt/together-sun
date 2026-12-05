/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        paper: 'rgb(var(--paper) / <alpha-value>)',
        ink: 'rgb(var(--ink) / <alpha-value>)',
        muted: 'rgb(var(--muted) / <alpha-value>)',
        card: 'rgb(var(--card) / <alpha-value>)',
        line: 'rgb(var(--line) / <alpha-value>)',
        sun: 'rgb(var(--sun) / <alpha-value>)',
        sunink: 'rgb(var(--sunink) / <alpha-value>)',
      },
      fontFamily: {
        sans: ['Manrope', 'Segoe UI', 'sans-serif'],
        display: ['Unbounded', 'Manrope', 'sans-serif'],
      },
      boxShadow: {
        card: '0 18px 50px -28px rgb(28 25 21 / 0.45)',
      },
    },
  },
  plugins: [],
}

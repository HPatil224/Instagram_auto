/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['"Instrument Serif"', 'Georgia', 'serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        studio: '0 1px 2px rgba(20, 20, 19, 0.04), 0 8px 24px -4px rgba(20, 20, 19, 0.06)',
        float: '0 12px 36px -8px rgba(20, 20, 19, 0.12), 0 2px 6px rgba(20, 20, 19, 0.04)',
      },
    },
  },
  plugins: [],
};

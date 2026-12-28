/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        studio: '0 10px 30px -10px rgba(74, 64, 150, 0.08), 0 2px 8px -2px rgba(24, 24, 51, 0.04)',
        float: '0 22px 44px -14px rgba(74, 64, 150, 0.16), 0 4px 12px -4px rgba(24, 24, 51, 0.05)',
      },
    },
  },
  plugins: [],
};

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
        studio: '0 8px 26px -8px rgba(131, 58, 180, 0.08), 0 2px 6px rgba(15, 23, 42, 0.04)',
        float: '0 20px 44px -14px rgba(193, 53, 132, 0.16), 0 4px 12px rgba(15, 23, 42, 0.05)',
      },
    },
  },
  plugins: [],
};

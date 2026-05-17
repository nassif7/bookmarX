/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: ['class'],
  content: ['./src/**/*.{ts,tsx,html}'],
  theme: {
    extend: {
      colors: {
        'bg-base':    '#000000',
        'bg-card':    '#0f0f0f',
        'bg-hover':   '#111111',
        'border-x':   '#2f3336',
        'text-primary': '#e7e9ea',
        'text-muted':   '#71767b',
        'x-blue':       '#1d9bf0',
      },
      fontFamily: {
        sans: ['-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};

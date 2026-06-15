/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: ['class'],
  content: ['./src/**/*.{ts,tsx,html}'],
  theme: {
    extend: {
      colors: {
        'bg-base':      'var(--bg-base)',
        'bg-card':      'var(--bg-card)',
        'bg-hover':     'var(--bg-hover)',
        'bg-input':     'var(--bg-input)',
        'border-x':     'var(--border-x)',
        'text-primary': 'var(--text-primary)',
        'text-muted':   'var(--text-muted)',
        'x-blue':       '#1d9bf0',
      },
      fontFamily: {
        sans: ['-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};

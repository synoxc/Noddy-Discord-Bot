module.exports = {
  darkMode: 'class',
  content: ['./public/index.html', './public/js/**/*.js'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      colors: {
        noddy: {
          primary: '#2563EB',
          sky: '#38BDF8',
          deep: '#070B19',
          surface: '#0D1326',
          gold: '#FACC15',
          red: '#EF4444',
          green: '#22C55E',
        },
      },
    },
  },
  plugins: [],
}

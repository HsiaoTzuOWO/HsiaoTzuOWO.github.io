/** Tailwind 設定（原本寫在 index.html 裡的 tailwind.config 搬到這裡） */
module.exports = {
  content: ['./index.html'],
  theme: {
    extend: {
      colors: {
        cyber: { black: '#050505', dark: '#0a0a12', cyan: '#00f3ff', pink: '#ff003c', yellow: '#fcee0a', purple: '#b026ff', gray: '#1a1a24' },
      },
      fontFamily: {
        orbitron: ['Orbitron', 'sans-serif'],
        mono: ['"Share Tech Mono"', 'monospace'],
      },
      animation: {
        'pulse-fast': 'pulse 1.5s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'grid-move': 'grid-move 1s linear infinite',
      },
      keyframes: {
        'grid-move': {
          '0%': { backgroundPosition: '0 0' },
          '100%': { backgroundPosition: '0 50px' },
        },
      },
    },
  },
};

/** Tailwind 設定（原本寫在 index.html 裡的 tailwind.config 搬到這裡） */
module.exports = {
  content: ['./index.html'],
  theme: {
    extend: {
      colors: {
        cyber: { black: '#08080a', dark: '#0e0e11', accent: 'rgb(var(--c) / <alpha-value>)', red: '#ff003c', gray: '#2a2a30' },
      },
      fontFamily: {
        display: ['Tektur', '"Noto Sans TC"', 'sans-serif'],
        mono: ['"Share Tech Mono"', 'monospace'],
      },
    },
  },
};

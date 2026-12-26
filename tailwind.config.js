/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        stage: '#09090B',
        panel: '#111114',
        field: '#18181B',
        wechat: { DEFAULT: '#07C160', hover: '#06AD56' },
      },
    },
  },
  plugins: [],
};

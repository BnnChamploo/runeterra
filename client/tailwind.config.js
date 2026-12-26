/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        runeterra: {
          gold: '#C8AA6E',
          goldHover: '#D8BE87',
          bronze: '#8A6829',
          dark: '#090E1A',
          surface: '#111A2E',
          elevated: '#17233B',
          teal: '#1F9D9B',
          parchment: '#F5F2EB',
        },
      },
      fontFamily: {
        display: ['"Georgia"', '"Songti SC"', '"Noto Serif SC"', 'serif'],
        sans: ['"Inter"', '-apple-system', 'BlinkMacSystemFont', '"PingFang SC"', '"Microsoft YaHei"', 'sans-serif'],
      },
    },
  },
  plugins: [],
};

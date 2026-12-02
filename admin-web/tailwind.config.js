/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-montserrat)', 'Montserrat', 'system-ui', 'sans-serif'],
        mono: ['var(--font-montserrat)', 'Montserrat', 'system-ui', 'sans-serif'],
      },
      colors: {
        canvas: '#F4F5F0',
        surface: '#EAEDE6',
        sage: {
          DEFAULT: '#668B83',
          dark: '#53746D',
          light: '#E3ECE9',
        },
        gold: {
          DEFAULT: '#C1A66B',
          dark: '#8C7440',
          light: '#F5EFE0',
        },
      },
      boxShadow: {
        card: '0 1px 2px 0 rgba(31, 39, 36, 0.04)',
        'card-hover': '0 4px 12px -2px rgba(31, 39, 36, 0.07), 0 1px 3px 0 rgba(31, 39, 36, 0.04)',
        dropdown: '0 12px 32px -4px rgba(31, 39, 36, 0.12), 0 4px 12px -2px rgba(31, 39, 36, 0.05)',
      },
    },
  },
  plugins: [],
};

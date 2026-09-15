/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        yale: {
          DEFAULT: '#00356B',
          50: '#e8eef5',
          100: '#c7d7e8',
          600: '#00356B',
          700: '#002a55',
          800: '#001f3f',
        },
        cream: {
          50: '#FDFBF7',
          100: '#F7F2E9',
          200: '#EFE7D9',
          300: '#E2D6C3',
        },
        clay: {
          400: '#A99884',
          500: '#8C7B68',
          600: '#6B5D4D',
          700: '#4A4038',
        },
      },
      fontFamily: {
        sans: ['Nunito', 'Quicksand', 'ui-rounded', 'Hiragino Maru Gothic ProN', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 1px 2px rgba(74, 64, 56, 0.04), 0 4px 14px rgba(74, 64, 56, 0.07)',
        lift: '0 2px 6px rgba(74, 64, 56, 0.06), 0 12px 32px rgba(74, 64, 56, 0.13)',
        inset: 'inset 0 1px 3px rgba(74, 64, 56, 0.08)',
      },
      borderRadius: {
        xl2: '1.25rem',
      },
      keyframes: {
        'sheet-up': {
          '0%': { transform: 'translateY(100%)' },
          '100%': { transform: 'translateY(0)' },
        },
        'fade-in': {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        'pop-in': {
          '0%': { opacity: '0', transform: 'scale(0.94) translateY(8px)' },
          '100%': { opacity: '1', transform: 'scale(1) translateY(0)' },
        },
        'toast-in': {
          '0%': { opacity: '0', transform: 'translateY(14px) scale(0.97)' },
          '100%': { opacity: '1', transform: 'translateY(0) scale(1)' },
        },
        'urgent-pulse': {
          '0%, 100%': { boxShadow: '0 0 0 0 rgba(180, 83, 9, 0.45)' },
          '50%': { boxShadow: '0 0 0 6px rgba(180, 83, 9, 0)' },
        },
        'scan-sweep': {
          '0%': { transform: 'translateY(-4%)' },
          '100%': { transform: 'translateY(104%)' },
        },
        'tumble': {
          '0%': { transform: 'rotate(0deg)' },
          '100%': { transform: 'rotate(360deg)' },
        },
      },
      animation: {
        'sheet-up': 'sheet-up 280ms cubic-bezier(0.22, 1, 0.36, 1)',
        'fade-in': 'fade-in 200ms ease-out',
        'pop-in': 'pop-in 220ms cubic-bezier(0.22, 1, 0.36, 1)',
        'toast-in': 'toast-in 260ms cubic-bezier(0.22, 1, 0.36, 1)',
        'urgent-pulse': 'urgent-pulse 1.8s ease-out infinite',
        'scan-sweep': 'scan-sweep 1.1s ease-in-out infinite alternate',
        tumble: 'tumble 2.4s linear infinite',
      },
    },
  },
  plugins: [],
}

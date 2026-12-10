/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './client/index.html',
    './client/src/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        vault: {
          bg: '#070B14',
          surface: '#0F172A',
          card: '#131D33',
          border: '#1E293B',
        },
      },
    },
  },
  plugins: [],
};

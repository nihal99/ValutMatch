/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', "Inter", "system-ui", "sans-serif"],
        mono: ['"JetBrains Mono"', "monospace"],
      },
      colors: {
        obsidian: "#070B14",
        slatevault: "#0F172A",
        indigoaccent: "#6366F1",
        cyanscan: "#06B6D4",
      },
      animation: {
        "scan-line": "scanLine 2.2s ease-in-out infinite",
        "pulse-glow": "pulseGlow 2.6s ease-in-out infinite",
      },
      keyframes: {
        scanLine: {
          "0%, 100%": { top: "6%" },
          "50%": { top: "92%" },
        },
        pulseGlow: {
          "0%, 100%": { opacity: "0.65" },
          "50%": { opacity: "1" },
        },
      },
    },
  },
  plugins: [],
};

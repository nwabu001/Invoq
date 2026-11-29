/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: "#0A0F1C", 800: "#111827", 700: "#1B2333", 600: "#2A3346" },
        canvas: "#F6F5F1",
        line: "#E5E2DA",
        muted: "#5D6575",
        brand: { DEFAULT: "#0E9F6E", deep: "#0A7D57", soft: "#E6F5EE", glow: "#34D399" },
        gold: "#B8975A",
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"],
        display: ['"Instrument Serif"', "Georgia", "serif"],
        mono: ['"JetBrains Mono"', "ui-monospace", "monospace"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(10,15,28,.04), 0 8px 24px -12px rgba(10,15,28,.12)",
        lift: "0 24px 60px -24px rgba(10,15,28,.35)",
      },
    },
  },
  plugins: [],
};

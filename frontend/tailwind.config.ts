import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        canvas: "#FAFAF9",
        canvasDark: "#0F1115",
        ink: "#191B1F",
        inkDark: "#E7E8EA",
        primary: {
          DEFAULT: "#4338CA", // indigo-700
          light: "#6366F1",
          dark: "#3730A3",
        },
        accent: "#F97316", // orange-500, used sparingly for warnings/skipped
        success: "#0F9D58",
        line: "#E4E4E7",
        lineDark: "#2A2D33",
      },
      fontFamily: {
        display: ["var(--font-display)"],
        body: ["var(--font-body)"],
        mono: ["var(--font-mono)"],
      },
      keyframes: {
        fillLine: {
          "0%": { transform: "scaleX(0)" },
          "100%": { transform: "scaleX(1)" },
        },
        pulseDot: {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.35" },
        },
      },
      animation: {
        fillLine: "fillLine 0.5s ease-out forwards",
        pulseDot: "pulseDot 1.4s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;

/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        surface: {
          0: "#0d0f14",
          1: "#13161e",
          2: "#1a1e29",
          3: "#222736",
        },
        accent: {
          DEFAULT: "#7c6af7",
          dim: "#4f3fd4",
          glow: "rgba(124,106,247,0.18)",
        },
        muted: "#6b7280",
        "text-primary": "#e8eaf0",
        "text-secondary": "#9ca3af",
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "monospace"],
      },
    },
  },
  plugins: [],
};

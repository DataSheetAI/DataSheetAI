import type { Config } from "tailwindcss";
import typography from "@tailwindcss/typography";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        surface: {
          DEFAULT: "#0d0d0f",
          raised: "#141418",
          overlay: "#1a1a1f",
          border: "#2a2a32",
        },
        accent: {
          DEFAULT: "#059669",
          muted: "#047857",
        },
      },
      fontFamily: {
        sans: ["var(--font-geist-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-geist-mono)", "ui-monospace", "monospace"],
        "landing-serif": [
          "var(--font-landing-serif)",
          "Georgia",
          "ui-serif",
          "serif",
        ],
      },
    },
  },
  plugins: [typography],
};

export default config;

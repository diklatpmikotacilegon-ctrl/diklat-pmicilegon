import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        pmi: {
          50: "#fdf3f3",
          100: "#fbe3e3",
          200: "#f8cccc",
          300: "#f2a8a8",
          400: "#e87575",
          500: "#dc4b4b",
          600: "#c73030",
          700: "#a72424",
          800: "#8b2222",
          900: "#742222",
          950: "#3f0d0d",
        },
        ink: {
          50: "#f6f7f9",
          100: "#eceef2",
          200: "#d5dae3",
          300: "#b1bac9",
          400: "#8794a9",
          500: "#68778e",
          600: "#536075",
          700: "#444e60",
          800: "#3b4351",
          900: "#353b46",
          950: "#23272f",
        },
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 2px 0 rgb(16 24 40 / 0.06), 0 1px 3px 0 rgb(16 24 40 / 0.1)",
      },
    },
  },
  plugins: [],
};
export default config;

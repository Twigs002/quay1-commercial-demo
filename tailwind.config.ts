import type { Config } from "tailwindcss";

/**
 * Quay 1 brand tokens, transcribed exactly from the brand guidelines.
 * Blue #3D5BA6, Yellow #FDC503, Light Blue #98C5ED, Red #D20A03.
 * Gotham is licensed and has no sanctioned web fallback, so a geometric
 * stack stands in until marketing approves one (see docs/OPEN-QUESTIONS.md).
 */
const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        quay: {
          blue: "#3D5BA6",
          "blue-dark": "#2C4788",
          navy: "#1B2A4A",
          yellow: "#FDC503",
          "light-blue": "#98C5ED",
          red: "#D20A03",
          green: "#2F8F63",
        },
        ink: "#172033",
        muted: "#6B7589",
        line: "#D8E0EC",
        surface: "#FFFFFF",
        "surface-2": "#F6F7FB",
      },
      fontFamily: {
        // Gotham stand-in: geometric grotesque. Swap for licensed Gotham when approved.
        sans: ['"Avenir Next"', '"Century Gothic"', "Futura", "system-ui", "Segoe UI", "Roboto", "Arial", "sans-serif"],
      },
      borderRadius: { xl2: "14px" },
    },
  },
  plugins: [],
};

export default config;

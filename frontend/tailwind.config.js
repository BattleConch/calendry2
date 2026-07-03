/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: ["class"],
  content: ["./src/**/*.{js,jsx,ts,tsx}", "./public/index.html"],
  theme: {
    extend: {
      fontFamily: {
        serif: ["Fraunces", "ui-serif", "Georgia", "serif"],
        sans: ["Outfit", "ui-sans-serif", "system-ui", "sans-serif"],
      },
      colors: {
        ivory: {
          50: "#FDFBF8",
          100: "#FAF8F5",
          200: "#F2EFEB",
          300: "#EADDD7",
          400: "#D4C7C1",
        },
        clay: {
          400: "#B5A89E",
          500: "#8A7D71",
          600: "#735E4F",
          700: "#4A3F35",
          800: "#322A23",
        },
        olive: {
          500: "#7A8B76",
          600: "#617A4D",
        },
        // shadcn tokens mapped to warm palette
        background: "#FAF8F5",
        foreground: "#4A3F35",
        card: { DEFAULT: "#FFFFFF", foreground: "#4A3F35" },
        popover: { DEFAULT: "#FFFFFF", foreground: "#4A3F35" },
        primary: { DEFAULT: "#4A3F35", foreground: "#FAF8F5" },
        secondary: { DEFAULT: "#F2EFEB", foreground: "#4A3F35" },
        muted: { DEFAULT: "#F2EFEB", foreground: "#8A7D71" },
        accent: { DEFAULT: "#F2EFEB", foreground: "#4A3F35" },
        destructive: { DEFAULT: "#A35C65", foreground: "#FAF8F5" },
        border: "#EADDD7",
        input: "#EADDD7",
        ring: "#4A3F35",
      },
      borderRadius: {
        lg: "1rem",
        md: "0.75rem",
        sm: "0.5rem",
      },
      keyframes: {
        "accordion-down": { from: { height: "0" }, to: { height: "var(--radix-accordion-content-height)" } },
        "accordion-up": { from: { height: "var(--radix-accordion-content-height)" }, to: { height: "0" } },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};

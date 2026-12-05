/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        acad: { green: "#1dbf73", dark: "#0f2b1f", navy: "#0b1f3a", gold: "#f5b301", bg: "#f7f8f7" },
      },
      fontFamily: { sans: ["Inter", "system-ui", "sans-serif"] },
    },
  },
  plugins: [],
};

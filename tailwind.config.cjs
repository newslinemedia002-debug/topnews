/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{js,jsx}", "./components/**/*.{js,jsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "sans-serif"]
      },
      colors: {
        brand: {
          red: "#DC2626",
          darkRed: "#B91C1C",
          navy: "#0F172A",
          slate: "#1E293B"
        }
      }
    }
  },
  plugins: []
};

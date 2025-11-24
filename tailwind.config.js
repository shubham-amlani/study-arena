/** @type {import('tailwindcss').Config} */
export default {
    content: [
      "./index.html",
      "./src/**/*.{js,jsx,ts,tsx}",
    ],
    theme: {
      extend: {
        fontFamily: {
          sans: ["system-ui", "ui-sans-serif", "Inter", "sans-serif"],
        },
      },
    },
    plugins: [],
  };
  
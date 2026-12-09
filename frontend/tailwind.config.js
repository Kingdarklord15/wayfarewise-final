export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Atkinson Hyperlegible"', "system-ui", "sans-serif"],
        display: ['"Bricolage Grotesque"', '"Atkinson Hyperlegible"', "sans-serif"]
      },
      colors: {
        paper: "#F5F7F4",
        ink: { DEFAULT: "#10292E", soft: "#4D6468", faint: "#7D9195" },
        line: "#D9E1DD",
        marigold: { DEFAULT: "#E89B0C", soft: "#FDF1D8", deep: "#B87700" },
        peacock: { DEFAULT: "#136F7F", soft: "#E1F0F2", deep: "#0C4F5B" },
        sindoor: { DEFAULT: "#C2413A", soft: "#FBE7E5" },
        leaf: { DEFAULT: "#2F8A4E", soft: "#E3F3E8" }
      },
      fontSize: {
        base: ["1rem", { lineHeight: "1.6" }],
        lg: ["1.125rem", { lineHeight: "1.55" }]
      },
      boxShadow: {
        card: "0 1px 2px rgba(16,41,46,.06), 0 4px 16px rgba(16,41,46,.05)",
        lift: "0 12px 32px rgba(16,41,46,.14)"
      }
    }
  },
  plugins: []
};

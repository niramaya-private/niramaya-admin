import type { Config } from "tailwindcss";

// Every design token lives in the Sorted brand kit preset (design/tailwind.preset.js)
// and in src/app/tokens.css. The few additions here are the soft card skin the app
// shell uses: a lighter surface, a darker rule for outline buttons, and the larger radii.
const sortedPreset = require("./design/tailwind.preset.js");

export default {
  presets: [sortedPreset],
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        surface: "var(--surface)",
        "rule-2": "var(--rule-2)",
        "on-ink": "var(--on-ink-prose)",
        "on-ink-micro": "var(--on-ink-micro)",
        "on-ink-hair": "var(--on-ink-hair)",
      },
      borderRadius: { panel: "28px", hero: "32px" },
    },
  },
  plugins: [],
} satisfies Config;

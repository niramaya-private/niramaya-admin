import type { Config } from "tailwindcss";

// The Sorted brand kit is the single source of truth for every design token.
// This app carries zero hardcoded hex values: everything resolves through the
// preset (design/brand-kit/tailwind.preset.js) to the custom properties in
// src/app/tokens.css, which is the brand kit's tokens.css copied unchanged.
const sortedPreset = require("./design/brand-kit/tailwind.preset.js");

export default {
  presets: [sortedPreset],
  content: ["./src/**/*.{ts,tsx}"],
  theme: { extend: {} },
  plugins: [],
} satisfies Config;

// The theme build may run from the package root or from a scaffolded project.
// Tailwind 4 loads the legacy JS config via the `@config` directive in
// src/theme.css, so no option is needed here.
export default {
  plugins: {
    '@tailwindcss/postcss': {},
    autoprefixer: {},
  },
};

import { fileURLToPath } from 'url';

// The theme build may run from the package root or from a scaffolded project,
// so resolve the config next to this file instead of relying on the cwd.
const config = fileURLToPath(new URL('./tailwind.config.js', import.meta.url));

export default {
  plugins: {
    tailwindcss: { config },
    autoprefixer: {},
  },
};

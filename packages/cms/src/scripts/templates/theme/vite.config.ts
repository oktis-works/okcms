import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { fileURLToPath } from 'url';
import { existsSync } from 'fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const themeSdkPath = path.resolve(__dirname, '../../src/theme-sdk');
const alias: Record<string, string> = {
  '@': path.resolve(__dirname, './src'),
};
if (existsSync(themeSdkPath)) {
  alias['@oktis-works/okcms/theme-sdk'] = themeSdkPath;
}

export default defineConfig({
  base: '/themes/{{themeName}}/',
  plugins: [react()],
  resolve: { alias },
  server: {
    port: 5173,
  },
});

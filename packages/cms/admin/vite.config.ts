import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// The admin SPA is always served under /admin in production. The same base is
// used by the Vite dev server, so the app and the API stay same-origin in dev
// (via the proxy below) and in production.
export default defineConfig({
  base: '/admin/',
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  esbuild: {
    jsx: 'automatic',
    include: /\.(tsx|ts|jsx)$/,
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: true,
    minify: 'esbuild',
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom', 'react-router-dom'],
          ui: ['@radix-ui/react-dialog', '@radix-ui/react-dropdown-menu', '@radix-ui/react-tooltip'],
          query: ['@tanstack/react-query'],
          forms: ['react-hook-form', '@hookform/resolvers', 'zod'],
        },
      },
    },
  },
  server: {
    port: 3001,
    strictPort: true,
    hmr: {
      port: 3001,
    },
    proxy: {
      '/api': {
        target: process.env.OKCMS_API_URL || 'http://localhost:3000',
        changeOrigin: true,
      },
      '/storage': {
        target: process.env.OKCMS_API_URL || 'http://localhost:3000',
        changeOrigin: true,
      },
    },
  },
});

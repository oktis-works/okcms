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
      react: path.resolve(__dirname, './node_modules/react'),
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
        manualChunks: (id) => {
          if (id.includes('node_modules')) {
            if (id.includes('react') || id.includes('react-dom') || id.includes('react-router-dom')) {
              return 'vendor';
            }
            if (id.includes('@radix-ui')) {
              return 'ui';
            }
            if (id.includes('@tanstack/react-query')) {
              return 'query';
            }
            if (id.includes('react-hook-form') || id.includes('@hookform/resolvers') || id.includes('zod')) {
              return 'forms';
            }
            return 'vendor';
          }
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
      '/plugins': {
        target: process.env.OKCMS_API_URL || 'http://localhost:3000',
        changeOrigin: true,
      },
    },
  },
});

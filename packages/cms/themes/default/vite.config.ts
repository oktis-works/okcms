import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      '@oktis-works/okcms/theme-sdk': path.resolve(__dirname, '../../../src/theme-sdk'),
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: true,
    lib: {
      entry: path.resolve(__dirname, 'src/entry-server.tsx'),
      name: 'Theme',
      formats: ['es'],
      fileName: () => 'server/entry.js',
    },
    rollupOptions: {
      external: ['react', 'react-dom', 'react-router-dom', '@oktis-works/okcms/theme-sdk'],
      output: {
        globals: {
          react: 'React',
          'react-dom': 'ReactDOM',
          'react-router-dom': 'ReactRouterDOM',
          '@oktis-works/okcms/theme-sdk': 'ThemeSDK',
        },
      },
    },
    ssr: true,
  },
  ssr: {
    noExternal: ['@oktis-works/okcms/theme-sdk'],
  },
});
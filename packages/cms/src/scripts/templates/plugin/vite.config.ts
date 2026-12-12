import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  root: '.',
  build: {
    outDir: '../dist/plugins/{{slug}}/admin',
    emptyOutDir: true,
    lib: {
      entry: path.resolve(__dirname, 'src/admin/index.ts'),
      name: '{{slugAdminName}}',
      formats: ['iife'],
      fileName: () => 'index.js',
    },
    rollupOptions: {
      external: [
        'react',
        'react-dom',
        'react-router-dom',
        '@tanstack/react-query',
        'lucide-react',
        '@oktis-works/okcms/admin-sdk',
      ],
      output: {
        globals: {
          react: 'React',
          'react-dom': 'ReactDOM',
          'react-router-dom': 'ReactRouterDOM',
          '@tanstack/react-query': 'ReactQuery',
          'lucide-react': 'LucideReact',
          '@oktis-works/okcms/admin-sdk': 'OkCMSAdminSDK',
        },
      },
    },
  },
});

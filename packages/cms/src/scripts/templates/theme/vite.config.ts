import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  root: '.',
  build: {
    outDir: '../dist/themes/{{themeName}}',
    emptyOutDir: true,
    ssr: true,
    lib: {
      entry: path.resolve(__dirname, 'src/entry-server.tsx'),
      formats: ['es'],
      fileName: () => 'entry-server.js',
    },
    rollupOptions: {
      output: { entryFileNames: 'server/entry.js' },
    },
  },
});

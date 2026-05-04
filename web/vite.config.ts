import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

// nex_dealerships - NEX Development | DONK
export default defineConfig({
  plugins: [react()],
  base: './',
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  build: {
    outDir: 'build',
    target: 'esnext',
    emptyOutDir: true,
  },
  server: {
    port: 3000,
  },
});

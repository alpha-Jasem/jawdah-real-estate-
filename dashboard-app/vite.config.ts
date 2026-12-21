import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': path.resolve(__dirname, 'src') } },
  base: '/panel-next/',
  build: { outDir: '../REAL ESTATE/panel-next', emptyOutDir: true, chunkSizeWarningLimit: 2000 },
  server: { port: 5174 },
});

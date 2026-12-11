import { defineConfig } from 'vite';
import { pwa } from './build/pwa-plugin';

// Asset paths are relative by default, so one build works at any address. BASE_PATH overrides it.
export default defineConfig({
  base: process.env.BASE_PATH || './',
  plugins: [pwa('maze-chase')],
  server: { host: '127.0.0.1', port: 5521, strictPort: true },
  preview: { host: '127.0.0.1', port: 5522, strictPort: true },
});

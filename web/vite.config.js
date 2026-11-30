import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// During development the Vite dev server proxies /api to the dashboard
// backend so the browser only ever talks to one origin.
export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    proxy: {
      '/api': {
        target: process.env.ZES_CONNECT_API || 'http://localhost:8787',
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});

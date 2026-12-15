import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { rmSync } from 'node:fs';

// Verified exam mode is desktop only, so its large detection files are left out of the Android app
const dropModelsOnAndroid = (mode: string) => ({
  name: 'drop-models-on-android',
  closeBundle() { if (mode === 'android') rmSync('dist/mediapipe', { recursive: true, force: true }); },
});

export default defineConfig(({ mode }) => ({
  plugins: [react(), dropModelsOnAndroid(mode)],
  server: {
    host: true,
    port: 5173,
    allowedHosts: true,
    watch: {
      ignored: ['**/android/**', '**/node_modules/**'],
    },
    proxy: {
      '/api': {
        target: process.env.VITE_API_PROXY_TARGET || 'http://127.0.0.1:8080',
        changeOrigin: true,
        secure: false,
        timeout: 600000,
        proxyTimeout: 600000,
      },
      '/uploads': {
        target: process.env.VITE_API_PROXY_TARGET || 'http://127.0.0.1:8080',
        changeOrigin: true,
        secure: false,
      },
      '/ws': {
        target: process.env.VITE_API_PROXY_TARGET || 'http://127.0.0.1:8080',
        ws: true,
        changeOrigin: true,
        secure: false,
      },
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/setupTests.ts',
  },
}));

import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const apiTarget = process.env.BB_API_URL ?? 'http://127.0.0.1:8082';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@hbads-busbox/api-client': resolve(import.meta.dirname, '../../packages/api-client/src/index.ts'),
    },
  },
  server: {
    port: 5177,
    proxy: {
      '/api/v2': {
        target: apiTarget,
        changeOrigin: false,
      },
      '/api/amap': {
        target: apiTarget,
        changeOrigin: false,
      },
      '/auth': {
        target: apiTarget,
        changeOrigin: false,
      },
    },
  },
  preview: {
    port: 4177,
    proxy: {
      '/api/v2': {
        target: apiTarget,
        changeOrigin: false,
      },
      '/api/amap': {
        target: apiTarget,
        changeOrigin: false,
      },
      '/auth': {
        target: apiTarget,
        changeOrigin: false,
      },
    },
  },
});

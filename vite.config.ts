import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('lucide-react')) return 'icons-vendor';
            return 'react-vendor';
          }
          if (
            id.includes('/lib/coverGenerator') ||
            id.includes('/lib/coverAbTest') ||
            id.includes('/lib/emotionCardGenerator') ||
            id.includes('/lib/videoStoryboard') ||
            id.includes('/lib/longImageExporter') ||
            id.includes('/lib/zipBuilder') ||
            id.includes('/lib/exporter') ||
            id.includes('/lib/douyinCard')
          ) {
            return 'studio-media';
          }
        },
      },
    },
  },
  server: {
    port: 5173,
    host: '127.0.0.1',
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:3001',
        changeOrigin: true,
      },
    },
  },
});

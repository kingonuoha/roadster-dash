import { defineConfig } from 'vite';

export default defineConfig({
  root: '.',
  publicDir: 'public',
  base: '/',
  server: {
    host: '0.0.0.0',
    port: 3001,
    strictPort: false,
    proxy: {
      '/api': 'http://127.0.0.1:3001'
    }
  },
  preview: {
    host: '0.0.0.0',
    port: 3001
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'es2022',
    chunkSizeWarningLimit: 2000,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('vendor/authClient')) {
            return 'auth-client';
          }
          if (id.includes('vehicles/models/')) {
            return 'vehicle-models';
          }
        }
      }
    }
  }
});

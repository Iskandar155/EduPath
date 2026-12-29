import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// An isolated rehearsal can run alongside the normal Laragon site.
const isolated = process.env.EDUPATH_ISOLATED_PORTS === 'true';
const target = isolated ? 'http://127.0.0.1:4105' : 'http://127.0.0.1:4000';

export default defineConfig({
  plugins: [react()],
  // Test runs share the repository with private HTML research captures.
  // The SPA has one entry; do not crawl those captures as Vite applications.
  optimizeDeps: { entries: ['index.html'] },

  server: {
    fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/server/uploads/**', '**/tmp/**', '**/docs/ui-mockups/**'] },
    host: '127.0.0.1',
    port: isolated ? 5275 : 5173,
    strictPort: true,
    allowedHosts: ['edupath.test'],
    hmr: {
      overlay: true
    },
    proxy: {
      '/api': {
        target,
        changeOrigin: true
      },
      '/uploads': {
        target,
        changeOrigin: true
      }
    }
  },

  build: {
    outDir: 'dist',
    sourcemap: true
  }
});

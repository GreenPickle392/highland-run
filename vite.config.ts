import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// base './' keeps all asset paths relative, so the built site also works on GitHub Pages sub-paths.
export default defineConfig({
  base: './',
  plugins: [react()],
  // /api goes to the Worker (npm run dev:api starts it on port 8787), so the shared plan also works in development.
  server: { port: 5173, open: true, proxy: { '/api': { target: 'http://127.0.0.1:8787', ws: true } } },
  // MapLibre alone is about 1 MB; that is expected for a map app.
  build: { chunkSizeWarningLimit: 2500 },
  test: { environment: 'node' },
});

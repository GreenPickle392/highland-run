import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// base './' keeps all asset paths relative, so the built site also works on GitHub Pages sub-paths.
export default defineConfig({
  base: './',
  plugins: [react()],
  server: { port: 5173, open: true },
  // MapLibre alone is about 1 MB; that is expected for a map app.
  build: { chunkSizeWarningLimit: 2500 },
  test: { environment: 'node' },
});

import path from 'path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/**
 * Serves the component-test story gallery (playwright/gallery/). The app's own
 * dev server runs React Router in framework mode, which renders every URL
 * through the app's routes, so the gallery needs a plain Vite server of its own.
 * API calls are left unproxied: component tests mock them with page.route().
 */
export default defineConfig({
  // Not the default node_modules/.vite: sharing it with the app's dev server
  // makes a component test run delete the bundles a running dev server serves.
  cacheDir: 'node_modules/.vite-gallery',
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  server: {
    port: 3100,
    strictPort: true,
  },
});

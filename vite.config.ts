import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// Relative base lets the same build work on GitHub Pages project sites
// (https://<user>.github.io/<repo>/) as well as on Vercel/Netlify/localhost.
export default defineConfig({
  base: './',
  plugins: [react()],
  server: {
    host: true,
    port: 5173,
  },
  build: {
    target: 'es2020',
    outDir: 'dist',
    sourcemap: false,
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});

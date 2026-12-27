import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './', // works from any folder, so the same build runs here and on claude.ai
  plugins: [react()],
  build: { assetsDir: 'app', chunkSizeWarningLimit: 1500 }, // public/assets holds the 3D models
  test: { include: ['tests/**/*.test.ts'] },
});

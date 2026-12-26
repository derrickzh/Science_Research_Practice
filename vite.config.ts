import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: { assetsDir: 'app', chunkSizeWarningLimit: 1500 }, // public/assets holds the 3D models
  test: { include: ['tests/**/*.test.ts'] },
});

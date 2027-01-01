import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';

/** three's model loader carries a tiny WebP and a tiny AVIF picture, only to ask the browser whether it knows those formats. My models have no pictures, and claude.ai will not share a page with an AVIF inside. */
const noTestImages: Plugin = {
  name: 'no-test-images',
  transform(code, id) {
    if (!id.includes('GLTFLoader')) return null; let n = 0;
    const out = code.replace(/detectSupport\(\)\s*\{[\s\S]*?return this\.isSupported;\s*\}/g, () => { n++; return 'detectSupport() { return Promise.resolve( false ); }'; });
    if (n !== 2 || /data:image[^'"]*;base64/.test(out)) this.error('three has changed how it tests image formats: see noTestImages in vite.config.ts');
    return { code: out, map: null };
  },
};

export default defineConfig({
  base: './', // works from any folder, so the same build runs here and on claude.ai
  plugins: [react(), noTestImages],
  build: { assetsDir: 'app', chunkSizeWarningLimit: 1500 }, // public/assets holds the 3D models
  test: { include: ['tests/**/*.test.ts'] },
});

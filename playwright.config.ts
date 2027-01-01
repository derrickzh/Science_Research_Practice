import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: 'e2e', fullyParallel: true, workers: 3, timeout: 60_000, reporter: 'list', outputDir: 'test-results',
  use: { baseURL: 'http://localhost:4207', viewport: { width: 1280, height: 800 }, launchOptions: { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } },
  webServer: { command: 'npx vite build --mode test --outDir dist-test && npx vite preview --outDir dist-test --port 4207 --strictPort', url: 'http://localhost:4207', reuseExistingServer: !!process.env.REUSE },
});

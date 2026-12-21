import { playwright } from '@vitest/browser-playwright';
import { defineConfig, mergeConfig } from 'vitest/config';
import appConfig from './vite.config.ts';

export default mergeConfig(appConfig, defineConfig({
  // Discover worker dependencies before a test starts so Vite won't reload its active iframe.
  optimizeDeps: { include: ['ml-matrix', '@quannqit/doc-scanner', '@react-pdf/renderer', 'onnxruntime-web/wasm'] },
  test: {
    include: ['tests/integration/**/*.browser.{ts,tsx}'],
    browser: {
      enabled: true,
      headless: true,
      provider: playwright({
        launchOptions: { channel: process.env.MACHBERET_TEST_BROWSER_CHANNEL },
      }),
      instances: [{ browser: 'chromium' }],
    },
  },
}));

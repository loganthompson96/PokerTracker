import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, strictPort: true, proxy: { '/api': 'http://localhost:3000' } },
  // Inlined assets would be data: URLs, which the content security policy blocks for scripts.
  build: { assetsInlineLimit: 0 },
  test: { environment: 'jsdom', setupFiles: './src/test/setup.js' },
});

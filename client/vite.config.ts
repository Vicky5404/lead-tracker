import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    // The API accepts browser requests only from CLIENT_URL (http://localhost:5173 in
    // server/.env.example). If 5173 is busy, Vite would quietly move to 5174 and every
    // API call would fail with a CORS error; strictPort stops with a clear message instead.
    port: 5173,
    strictPort: true,
  },
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.tsx'],
    setupFiles: ['tests/setup.ts'],
    // Vitest replaces CSS with empty text by default, but one test checks a rule in it.
    css: true,
    // Set here so the tests do not depend on a local .env. Nothing listens at this
    // address: every test replaces fetch.
    env: { VITE_API_URL: 'http://api.test' },
  },
});

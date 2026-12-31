import { defineConfig } from 'vite';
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
});

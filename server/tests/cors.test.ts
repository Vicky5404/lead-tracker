import type { Express } from 'express';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';

const DEV = 'http://localhost:5173';
const PREVIEW = 'http://localhost:4173';

// app.ts reads CLIENT_URL once, while it loads, so each test loads a fresh copy with its own
// value instead of depending on the local .env. /api/health needs no database.
async function loadApp(clientUrl: string): Promise<Express> {
  vi.resetModules();
  vi.stubEnv('CLIENT_URL', clientUrl);
  const { app } = await import('../src/app.js');
  return app;
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('CORS', () => {
  it('allows every configured origin and no other', async () => {
    const app = await loadApp(`${DEV},${PREVIEW}`);

    for (const origin of [DEV, PREVIEW]) {
      const res = await request(app).get('/api/health').set('Origin', origin);

      expect(res.headers['access-control-allow-origin']).toBe(origin);
      // Tells caches not to reuse the answer for one origin when another one asks.
      expect(res.headers['vary']).toContain('Origin');
    }

    // The last two only start like an allowed origin. Without the header, the browser
    // blocks the page from reading the response.
    for (const origin of [
      'https://evil.example',
      'http://localhost:3000',
      'https://localhost:5173',
      `${DEV}.evil.example`,
      'http://localhost:51730',
    ]) {
      const res = await request(app).get('/api/health').set('Origin', origin);

      expect(res.headers).not.toHaveProperty('access-control-allow-origin');
    }
  });

  it('answers a preflight request only for a configured origin', async () => {
    const app = await loadApp(`${DEV},${PREVIEW}`);
    const preflight = (origin: string) =>
      request(app)
        .options('/api/leads')
        .set('Origin', origin)
        .set('Access-Control-Request-Method', 'POST');

    expect((await preflight(PREVIEW)).headers['access-control-allow-origin']).toBe(PREVIEW);
    expect((await preflight('https://evil.example')).headers).not.toHaveProperty(
      'access-control-allow-origin',
    );
  });

  it('ignores spaces, letter case, paths and empty entries in CLIENT_URL', async () => {
    const app = await loadApp(' HTTP://LocalHost:5173/ , http://localhost:4173/leads?a=1 ,, ');

    for (const origin of [DEV, PREVIEW]) {
      const res = await request(app).get('/api/health').set('Origin', origin);

      expect(res.headers['access-control-allow-origin']).toBe(origin);
    }
  });

  it.each(['*', 'https://*.example.com', 'localhost:4173', 'ftp://example.com', 'not a url'])(
    'refuses to start when CLIENT_URL contains "%s"',
    async (entry) => {
      await expect(loadApp(`${DEV},${entry}`)).rejects.toThrow(`CLIENT_URL contains "${entry}"`);
    },
  );

  it.each(['', ' , '])('refuses to start when CLIENT_URL is "%s"', async (value) => {
    await expect(loadApp(value)).rejects.toThrow('CLIENT_URL is not set');
  });
});

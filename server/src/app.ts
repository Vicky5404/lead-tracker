import cors from 'cors';
import express from 'express';
import { errorHandler, notFoundHandler } from './errors.js';
import { leadRouter } from './routes/lead.routes.js';

const clientOrigins = parseClientOrigins(process.env.CLIENT_URL);

export const app = express();

app.use(cors({ origin: clientOrigins }));
app.use(express.json());

// Every route starts with /api because Vercel sends only /api/* to this service, and it
// passes the full path on without removing the prefix (see vercel.json).
app.get('/api/health', (_req, res) => {
  res.status(200).json({ status: 'ok' });
});

app.use('/api/leads', leadRouter);

app.use(notFoundHandler);
app.use(errorHandler);

// Vercel runs this file itself and needs the app as the default export. index.ts, which
// opens a port, is only for running the server outside Vercel.
export default app;

// CLIENT_URL holds one or more website URLs separated by commas. A bad entry stops the
// server at startup, because it would otherwise only show up as a blocked browser request.
function parseClientOrigins(value = ''): string[] {
  const entries = value
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);

  if (entries.length === 0) {
    throw new Error('CLIENT_URL is not set. Copy .env.example to .env and fill it in.');
  }

  return entries.map(toOrigin);
}

// Browsers send an origin with no path or trailing slash and in lowercase, and cors compares
// the text exactly, so each entry is reduced to that form.
function toOrigin(entry: string): string {
  const url = URL.canParse(entry) ? new URL(entry) : null;
  const isWebsite = url?.protocol === 'http:' || url?.protocol === 'https:';

  // "https://*.example.com" is a valid URL, but it would never match a real origin.
  if (!url || !isWebsite || url.hostname.includes('*')) {
    throw new Error(
      `CLIENT_URL contains "${entry}", which is not a full http:// or https:// URL. Wildcards are not supported.`,
    );
  }

  return url.origin;
}

import express from 'express';

// The app is built here and started in index.ts, so tests can import it
// without opening a real network port.
export const app = express();

// Lets the hosting platform and uptime monitors confirm the server is running.
app.get('/health', (_req, res) => {
  res.status(200).json({ status: 'ok' });
});

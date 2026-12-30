import cors from 'cors';
import express from 'express';
import { errorHandler, notFoundHandler } from './errors.js';
import { leadRouter } from './routes/lead.routes.js';

const clientUrl = process.env.CLIENT_URL;

if (!clientUrl) {
  throw new Error('CLIENT_URL is not set. Copy .env.example to .env and fill it in.');
}

const clientOrigin = new URL(clientUrl).origin;

export const app = express();

app.use(cors({ origin: clientOrigin }));
app.use(express.json());

app.get('/health', (_req, res) => {
  res.status(200).json({ status: 'ok' });
});

app.use('/leads', leadRouter);

app.use(notFoundHandler);
app.use(errorHandler);

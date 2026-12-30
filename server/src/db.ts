import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/prisma/client.js';

const connectionString = process.env.DATABASE_URL;

// Fail at startup with a clear message rather than on the first query.
if (!connectionString) {
  throw new Error('DATABASE_URL is not set. Copy .env.example to .env and fill it in.');
}

// The whole app shares this one client, which owns one connection pool.
// A client per request would open a new pool each time and exhaust connections.
export const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

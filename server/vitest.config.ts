import { existsSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

// Same loader as prisma7.config.ts: locally the URLs come from .env, while a CI
// server sets them as real environment variables.
if (existsSync('.env')) {
  process.loadEnvFile('.env');
}

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const databaseUrl = process.env.DATABASE_URL;

// The tests delete every lead before each test. Failing here, while the config
// loads, stops the run before any test file or database connection exists.
if (!testDatabaseUrl) {
  throw new Error(
    'TEST_DATABASE_URL is not set. The tests delete data, so they only run against a separate test database (see .env.example).',
  );
}

if (databaseUrl && isSameDatabase(testDatabaseUrl, databaseUrl)) {
  throw new Error(
    'TEST_DATABASE_URL points at the same database as DATABASE_URL. The tests delete data, so give them a separate database.',
  );
}

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    globalSetup: ['tests/global-setup.ts'],
    // src/db.ts connects to DATABASE_URL, so inside the tests it is replaced with
    // the test database. The app code needs no test-only branch.
    env: { DATABASE_URL: testDatabaseUrl },
    // Every test file shares one database; in parallel, one file could delete
    // the leads another file is in the middle of checking.
    fileParallelism: false,
  },
});

// Compares where the URLs point, not their raw text, so the same database
// written with another password or extra query options still counts as a match.
function isSameDatabase(first: string, second: string): boolean {
  return databaseLocation(first) === databaseLocation(second);
}

function databaseLocation(url: string): string {
  const { hostname, port, pathname } = new URL(url);
  return `${hostname}:${port || '5432'}${pathname}`;
}

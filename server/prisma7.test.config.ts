import { defineConfig, env } from 'prisma/config';
import baseConfig from './prisma7.config.js';

// Same schema and migrations as prisma7.config.ts, pointed at the test database.
// env() fails loudly if TEST_DATABASE_URL is missing, so a test migration can
// never fall back to the development database by accident.
export default defineConfig({
  ...baseConfig,
  datasource: {
    url: env('TEST_DATABASE_URL'),
  },
});

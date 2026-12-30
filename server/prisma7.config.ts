import { existsSync } from 'node:fs';
import { defineConfig } from 'prisma/config';

// The Prisma CLI does not read .env on its own, so load it with Node's built-in
// loader. Hosts such as Render have no .env file and set the variables directly.
if (existsSync('.env')) {
  process.loadEnvFile('.env');
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    // Read directly instead of with Prisma's env() helper, which throws when the
    // variable is missing and would break `prisma generate`, a step that needs no database.
    url: process.env.DATABASE_URL,
  },
});

import { execSync } from 'node:child_process';

// Applies any pending migrations to the test database once, before the tests run,
// so a fresh test database or a new migration needs no manual step. Vitest loads
// vitest.config.ts first, so this only runs once TEST_DATABASE_URL has passed its checks.
export default function setup(): void {
  execSync('npm run db:migrate:test --silent', { stdio: 'inherit' });
}

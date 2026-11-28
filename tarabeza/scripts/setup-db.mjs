// Creates the tables and seeds the database.
//   npm run db:setup           -> create tables + seed (safe to run repeatedly)
//   npm run db:reset           -> DROP everything, then recreate (local/dev only!)
//
// Reads TURSO_DATABASE_URL / TURSO_AUTH_TOKEN / ADMIN_* / SEED_DEMO from .env.local (or .env) if present.
import fs from 'node:fs';

for (const f of ['.env.local', '.env']) {
  if (!fs.existsSync(f)) continue;
  for (const line of fs.readFileSync(f, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !line.trim().startsWith('#') && process.env[m[1]] === undefined) {
      process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
    }
  }
}

const { ready, resetDatabase } = await import('../src/lib/db.js');
const target = process.env.TURSO_DATABASE_URL || 'local file ./data/tarabeza.db';

if (process.argv.includes('--reset')) {
  if (process.env.TURSO_DATABASE_URL && !process.argv.includes('--yes')) {
    console.error(`Refusing to wipe a remote database (${target}) without --yes.`);
    process.exit(1);
  }
  console.log(`Dropping all tables in ${target} ...`);
  await resetDatabase();
}
console.log(`Setting up ${target} ...`);
await ready();
console.log('Done. Tables created and seeded.');
process.exit(0);

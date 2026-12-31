const fs = require('node:fs');
const path = require('node:path');
const { importCatalog } = require('./catalog/import');
const { pool, transaction } = require('./config/database');

async function migrate() {
  await transaction(async client => {
    await client.query('SELECT pg_advisory_xact_lock(731804)');
    await client.query(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));
    await importCatalog(client);
  });
  console.log('PostgreSQL schema is ready');
}

if (require.main === module) {
  migrate().catch(error => { console.error(error.message); process.exitCode = 1; })
    .finally(() => pool.end());
}
module.exports = { migrate };

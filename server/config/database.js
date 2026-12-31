require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const { Pool, types } = require('pg');

function createPool(url = process.env.DATABASE_URL) {
  if (!url) throw new Error('DATABASE_URL must point to a PostgreSQL database');
  const parsed = new URL(url);
  if (!['postgres:', 'postgresql:'].includes(parsed.protocol)) throw new Error('DATABASE_URL must use PostgreSQL');
  if (parsed.hostname.endsWith('.neon.tech')) parsed.searchParams.set('sslmode', 'verify-full');
  return new Pool({ connectionString: parsed.toString(), max: 5, connectionTimeoutMillis: 15000, idleTimeoutMillis: 30000 });
}

// Keep numeric API fields compatible with the existing React components.
types.setTypeParser(1700, Number);
types.setTypeParser(20, value => {
  const n = Number(value);
  if (!Number.isSafeInteger(n)) throw new RangeError('Database integer exceeds JavaScript safe integer range');
  return n;
});

const pool = createPool();
pool.on('error', error => console.error('PostgreSQL pool error:', error.message));

// Existing callbacks expect rows for SELECT and a row count/ID for writes.
function query(sql, values, callback) {
  if (typeof values === 'function') { callback = values; values = []; }
  const promise = pool.query(sql, (values || []).map(value => value === undefined ? null : value));
  if (!callback) return promise;
  promise.then(result => {
    const payload = result.command === 'SELECT' ? result.rows : {
      affectedRows: result.rowCount, insertId: result.rows[0] && Object.values(result.rows[0])[0]
    };
    callback(null, payload);
  }, error => callback(error));
}

async function transaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

module.exports = { pool, query, transaction, createPool };

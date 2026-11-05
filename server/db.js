import 'dotenv/config';
import mysql from 'mysql2/promise';

export const pool = mysql.createPool({
  host: process.env.DB_HOST ?? 'localhost',
  port: Number(process.env.DB_PORT ?? 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  connectionLimit: 10,
  dateStrings: true,     // dates come back as text: '2026-10-21 10:30:00' (no timezone shifting)
  decimalNumbers: true,  // DECIMAL comes back as a JS number (api.md: money is a number, never a string)
  timezone: '+05:30',
});

// NOW() / CURRENT_TIMESTAMP in Sri Lanka time (sales.sale_date uses it)
pool.on('connection', (conn) => conn.query("SET time_zone = '+05:30'"));

/** Run several queries as ONE unit: if anything throws, everything is undone. */
export async function withTransaction(fn) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

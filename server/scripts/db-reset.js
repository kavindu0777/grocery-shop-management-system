// Wipes the database and loads database/schema.sql + database/seed.sql.
// Works on Windows (PowerShell can't do  mysql ... < file.sql).
//   npm run db:reset          schema + test data
//   npm run db:reset:empty    schema only (for the real shop)
import 'dotenv/config';
import fs from 'node:fs/promises';
import mysql from 'mysql2/promise';

const withSeed = !process.argv.includes('--no-seed');
const db = process.env.DB_NAME;
const read = (f) => fs.readFile(new URL(`../../database/${f}`, import.meta.url), 'utf8');

const conn = await mysql.createConnection({
  host: process.env.DB_HOST ?? 'localhost',
  port: Number(process.env.DB_PORT ?? 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  multipleStatements: true,
});
await conn.query(`CREATE DATABASE IF NOT EXISTS \`${db}\` CHARACTER SET utf8mb4`);
await conn.query(`USE \`${db}\``);
await conn.query(await read('schema.sql'));
console.log(`Loaded schema.sql into "${db}"`);
if (withSeed) {
  await conn.query(await read('seed.sql'));
  console.log('Loaded seed.sql  ->  login: owner / admin123');
}
await conn.end();

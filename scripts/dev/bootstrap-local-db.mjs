#!/usr/bin/env node
// Local development only. Never connects to Supabase or a remote host.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import pg from 'pg'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const files = ['db/schema/init.sql', 'workflows/warmup-schema.sql', ...fs.readdirSync(path.join(root, 'db/migrations')).filter(f => /^\d.*\.sql$/.test(f)).sort().map(f => `db/migrations/${f}`), 'db/migrations/marketing_calendar.sql']
if (!process.argv.includes('--apply')) {
  console.log(files.join('\n'))
  console.log('\nPreview only. Use node --env-file=.env scripts/dev/bootstrap-local-db.mjs --apply with a local *_dev or *_test database.')
  process.exit(0)
}
const url = new URL(process.env.DATABASE_URL || 'postgresql://invalid')
const database = decodeURIComponent(url.pathname.slice(1))
if (!['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) || !/^[a-z_]+_(dev|test)$/.test(database) || url.search || url.hash) {
  throw new Error('Only a local *_dev or *_test database without URL options is allowed')
}
const adminUrl = new URL(url); adminUrl.pathname = '/postgres'
const admin = new pg.Client({ connectionString: adminUrl.toString(), ssl: false })
await admin.connect()
try {
  if (!(await admin.query('SELECT 1 FROM pg_database WHERE datname=$1', [database])).rowCount) await admin.query(`CREATE DATABASE "${database}"`)
} finally { await admin.end() }
const client = new pg.Client({ connectionString: url.toString(), ssl: false })
await client.connect()
try {
  await client.query("SELECT pg_advisory_lock(hashtext('local-bootstrap'))")
  await client.query(`CREATE TABLE IF NOT EXISTS _local_setup_migrations (filename text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())`)
  // Names referenced by Supabase-specific GRANT statements. No login or external access.
  for (const role of ['anon', 'authenticated', 'service_role']) {
    if (!(await client.query('SELECT 1 FROM pg_roles WHERE rolname=$1', [role])).rowCount) await client.query(`CREATE ROLE ${role} NOLOGIN`)
  }
  for (const file of files) {
    const sql = fs.readFileSync(path.join(root, file), 'utf8')
    const hash = createHash('sha256').update(sql).digest('hex')
    const applied = (await client.query('SELECT checksum FROM _local_setup_migrations WHERE filename=$1', [file])).rows[0]
    if (applied) {
      if (applied.checksum !== hash) throw new Error(`Changed after application: ${file}`)
      continue
    }
    console.log(`Applying ${file}`)
    try {
      // La base es local y de desarrollo: los índices pueden construirse
      // con bloqueo normal. CONCURRENTLY no admite el batch SQL transaccional.
      await client.query(sql.replace(/(CREATE\s+(?:UNIQUE\s+)?INDEX)\s+CONCURRENTLY\b/gi, '$1'))
      await client.query('INSERT INTO _local_setup_migrations(filename,checksum) VALUES($1,$2)', [file,hash])
    } catch (e) {
      await client.query('ROLLBACK')
      console.error(`Stopped at ${file}: ${e.message}`)
      throw e
    }
  }
  console.log('Local schema ready. No production database was accessed.')
} finally { await client.end() }

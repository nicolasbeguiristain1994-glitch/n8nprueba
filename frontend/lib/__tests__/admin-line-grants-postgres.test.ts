// @vitest-environment node
import { readFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { resolve } from 'node:path'
import { Client } from 'pg'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const user = {
  super: randomUUID(), admin: randomUUID(), owner: randomUUID(),
  operator: randomUUID(), inactive: randomUUID(), viewer: randomUUID(), stranger: randomUUID(),
}
const line = {
  own: randomUUID(), managed: randomUUID(), inactive: randomUUID(), legacy: randomUUID(),
  direct: randomUUID(), inherited: randomUUID(), private: randomUUID(), viewer: randomUUID(),
}
const migration = readFileSync(resolve(__dirname, '../../../db/migrations/137_admin_direct_line_grants.sql'), 'utf8')
  .replace(/^BEGIN;\s*$/m, '').replace(/^COMMIT;\s*$/m, '')
const original = readFileSync(resolve(__dirname, '../../../db/migrations/073_line_ownership.sql'), 'utf8')
  .match(/CREATE OR REPLACE FUNCTION get_accessible_line_ids[\s\S]*?\$\$;/)![0]

describe.skipIf(process.env.RUN_CAMPAIGN_PG_TESTS !== '1')('Admin direct line grants on PostgreSQL', () => {
  let db: Client
  const visible = async (actor: string) => (await db.query(
    'SELECT id FROM get_accessible_line_ids($1::uuid) AS visible(id) ORDER BY id', [actor],
  )).rows.map((row: { id: string }) => row.id)

  beforeAll(async () => {
    const url = new URL(process.env.DATABASE_URL!)
    if (!['localhost', '127.0.0.1'].includes(url.hostname)) throw new Error('LOCAL_ONLY')
    db = new Client({ connectionString: url.toString(), ssl: false })
    await db.connect()
    await db.query('BEGIN')
    const schema = 'test_admin_grants_' + randomUUID().replaceAll('-', '')
    await db.query(`CREATE SCHEMA ${schema}; SET LOCAL search_path TO ${schema};
      CREATE TYPE user_role AS ENUM ('admin','operator','viewer');
      CREATE TABLE users(id uuid PRIMARY KEY, role user_role, is_super_admin boolean DEFAULT false,
        is_active boolean DEFAULT true, manager_id uuid REFERENCES users(id));
      CREATE TABLE whatsapp_lines(id uuid PRIMARY KEY, owner_user_id uuid REFERENCES users(id));
      CREATE TABLE line_grants(line_id uuid REFERENCES whatsapp_lines(id), granted_to uuid REFERENCES users(id),
        PRIMARY KEY(line_id, granted_to));
      CREATE TABLE cloud_numbers(waba_id text, whatsapp_line_id uuid REFERENCES whatsapp_lines(id), status text);
      CREATE TABLE whatsapp_templates(id uuid PRIMARY KEY, waba_id text);`)
    for (const [key, id] of Object.entries(user)) {
      const role = ['operator', 'inactive'].includes(key) ? 'operator' : key === 'viewer' ? 'viewer' : 'admin'
      await db.query('INSERT INTO users VALUES ($1,$2,$3,$4,$5)',
        [id, role, key === 'super', key !== 'inactive', ['operator', 'inactive'].includes(key) ? user.admin : null])
    }
    for (const [key, id] of Object.entries(line)) {
      const owner = key === 'own' ? user.admin : key === 'managed' ? user.operator
        : key === 'inactive' ? user.inactive : key === 'legacy' ? null : user.owner
      await db.query('INSERT INTO whatsapp_lines VALUES ($1,$2)', [id, owner])
    }
    for (const [id, grantee] of [[line.direct, user.admin], [line.inherited, user.operator],
      [line.viewer, user.viewer], [line.private, user.inactive]]) {
      await db.query('INSERT INTO line_grants VALUES ($1,$2)', [id, grantee])
    }
    await db.query("INSERT INTO cloud_numbers VALUES ('shared-waba',$1,'active'),('private-waba',$2,'active')", [line.direct, line.private])
    await db.query("INSERT INTO whatsapp_templates VALUES ($1,'shared-waba'),($2,'private-waba')", [randomUUID(), randomUUID()])
    await db.query(original)
    expect(await visible(user.admin)).not.toContain(line.direct)
    await db.query(migration)
  })

  afterAll(async () => { if (db) { await db.query('ROLLBACK'); await db.end() } })

  it('honors a direct grant while preserving own, managed, system, and inherited access', async () => {
    expect(await visible(user.admin)).toEqual([line.own, line.managed, line.legacy, line.direct, line.inherited].sort())
  })

  it('makes only templates from an accessible WABA visible', async () => {
    const rows = await db.query(`SELECT waba_id FROM whatsapp_templates t WHERE EXISTS (
      SELECT 1 FROM cloud_numbers cn WHERE cn.waba_id=t.waba_id AND cn.status='active'
        AND cn.whatsapp_line_id IN (SELECT id FROM get_accessible_line_ids($1) AS visible(id)))`, [user.admin])
    expect(rows.rows).toEqual([{ waba_id: 'shared-waba' }])
  })

  it('preserves operator/viewer scope and does not leak to unrelated admins', async () => {
    expect(await visible(user.operator)).toEqual([line.managed, line.inherited].sort())
    expect(await visible(user.viewer)).toEqual([line.viewer])
    expect(await visible(user.stranger)).toEqual([line.legacy])
  })

  it('denies inactive/unknown users and preserves super administrator access', async () => {
    expect(await visible(user.inactive)).toEqual([])
    expect(await visible(randomUUID())).toEqual([])
    expect(await visible(user.super)).toEqual(Object.values(line).sort())
    await db.query('UPDATE users SET is_active=false WHERE id=$1', [user.admin])
    expect(await visible(user.admin)).toEqual([])
    await db.query('UPDATE users SET is_active=true WHERE id=$1', [user.admin])
  })

  it('removes access immediately when the direct grant is revoked', async () => {
    await db.query('SAVEPOINT revocation')
    await db.query('DELETE FROM line_grants WHERE line_id=$1 AND granted_to=$2', [line.direct, user.admin])
    expect(await visible(user.admin)).not.toContain(line.direct)
    await db.query('ROLLBACK TO SAVEPOINT revocation')
  })

  it('is repeatable and returns no duplicate lines for overlapping grants', async () => {
    await db.query('INSERT INTO line_grants VALUES ($1,$2)', [line.managed, user.admin])
    await db.query(migration)
    expect(await visible(user.admin)).toEqual([line.own, line.managed, line.legacy, line.direct, line.inherited].sort())
  })
})

// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { Client } from 'pg'
import { NextRequest } from 'next/server'
vi.mock('@/lib/db', () => ({ query: vi.fn() }))
vi.mock('@/lib/permissions', () => ({ checkPermissionWithUser: vi.fn() }))
vi.mock('@/lib/audit', () => ({ audit: vi.fn() }))
vi.mock('@/lib/app-settings', () => ({ getAppSetting: vi.fn().mockResolvedValue(true) }))
import { query } from '@/lib/db'
import { checkPermissionWithUser } from '@/lib/permissions'
import { GET } from '@/app/api/contacts/route'
const auth = { ok: true, user: { role: 'admin', user_id: 'op', can_download_contacts: true } }
const request = (extra = '') => new NextRequest('http://localhost/api/contacts?inactividad_desde=15&inactividad_hasta=180&'+extra)

describe.skipIf(process.env.RUN_INACTIVITY_PG_TESTS !== '1')('inactivity queries on real PostgreSQL', () => {
  let c: Client
  beforeAll(async () => {
    const u = new URL(process.env.DATABASE_URL!)
    if (!['localhost','127.0.0.1'].includes(u.hostname)) throw Error('LOCAL_ONLY')
    c = new Client({ connectionString: u.toString(), ssl: false }); await c.connect(); await c.query('BEGIN')
    await c.query(`CREATE TEMP TABLE contacts(id uuid,phone_number text,first_name text,last_name text,email text,status text,opt_in_marketing bool,created_at timestamptz,segment text,panel text,gaming text,linea int,linea_sub text,last_deposit_at timestamptz,last_activity_at timestamptz,total_deposits int,total_withdrawals int,platforms text[],deleted_at timestamptz);
      CREATE TEMP TABLE casino_transactions(platform text,username text,tipo text,fecha date);
      CREATE TEMP TABLE casino_contact_account_links(contact_id uuid,platform text,username_lower text);
      CREATE TEMP TABLE contact_tags(contact_id uuid,tag text);
      CREATE TEMP TABLE contact_list_members(contact_id uuid,list_id uuid);
      CREATE TEMP TABLE operator_contact_visibility(contact_id uuid,operator_id text);
      INSERT INTO contacts(id,phone_number,first_name,last_name,created_at,panel,platforms) SELECT ('00000000-0000-0000-0000-'||lpad(n::text,12,'0'))::uuid,'+549'||n,n::text,'',now(),'royal',ARRAY['zeus','bet30'] FROM generate_series(1,9) n;
      INSERT INTO casino_contact_account_links SELECT ('00000000-0000-0000-0000-'||lpad(n::text,12,'0'))::uuid,'zeus','player'||n FROM generate_series(1,9) n WHERE n<>7;
      INSERT INTO casino_contact_account_links VALUES ('00000000-0000-0000-0000-000000000003','bet30','player3');
      INSERT INTO casino_transactions SELECT 'zeus','player'||n,'carga',(CURRENT_TIMESTAMP AT TIME ZONE 'America/Argentina/Buenos_Aires')::date - days FROM (VALUES(1,15),(2,16),(3,180),(4,181),(5,30),(8,190),(9,20)) v(n,days);
      INSERT INTO casino_transactions VALUES ('zeus','player9','retiro',(CURRENT_TIMESTAMP AT TIME ZONE 'America/Argentina/Buenos_Aires')::date),('bet30','player3','carga',(CURRENT_TIMESTAMP AT TIME ZONE 'America/Argentina/Buenos_Aires')::date);
      UPDATE contacts SET deleted_at=now() WHERE id='00000000-0000-0000-0000-000000000005';
      INSERT INTO contact_tags VALUES('00000000-0000-0000-0000-000000000002','test-label'),('00000000-0000-0000-0000-000000000003','casino:actividad:inactivo');
      INSERT INTO contact_list_members VALUES('00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000001');
      INSERT INTO operator_contact_visibility VALUES('00000000-0000-0000-0000-000000000002','op');`)
    vi.mocked(query).mockImplementation(async (sql, params) => (await c.query(sql, params)).rows)
    vi.mocked(checkPermissionWithUser).mockResolvedValue(auth as never)
  })
  afterAll(async () => { if(c) { await c.query('ROLLBACK'); await c.end() } })
  it('uses latest movements, exact bounds, excludes missing/deleted contacts, and respects platform', async () => {
    const r = await GET(request('plataforma=zeus')); expect(r.status).toBe(200)
    const body = await r.json(); expect(body.total).toBe(2); expect(body.contacts.map((x: {id: string}) => x.id).sort()).toEqual(['00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000003'])
    const all = await (await GET(request())).json(); expect(all.total).toBe(1)
    expect(all.contacts[0].id).toBe('00000000-0000-0000-0000-000000000002') // other platform's recent deposit excludes 3 only in consolidated mode
  })
  it('excludes a recent withdrawal despite an older deposit inside the range', async () => {
    await c.query('SAVEPOINT recent_movement')
    try {
      await c.query(`INSERT INTO casino_transactions VALUES ('zeus','player2','retiro',(CURRENT_TIMESTAMP AT TIME ZONE 'America/Argentina/Buenos_Aires')::date - 10)`)
      const response = await (await GET(request('plataforma=zeus'))).json()
      expect(response.contacts.map((x: {id: string}) => x.id)).toEqual(['00000000-0000-0000-0000-000000000003'])
      expect((await (await GET(request())).json()).total).toBe(0)
      // The latest withdrawal itself can place the contact inside the range.
      await c.query(`UPDATE casino_transactions SET fecha=(CURRENT_TIMESTAMP AT TIME ZONE 'America/Argentina/Buenos_Aires')::date-16 WHERE username='player8' AND tipo='carga'`)
      await c.query(`INSERT INTO casino_transactions VALUES ('zeus','player8','retiro',(CURRENT_TIMESTAMP AT TIME ZONE 'America/Argentina/Buenos_Aires')::date - 15)`)
      expect((await (await GET(request('plataforma=zeus'))).json()).total).toBe(1)
      await c.query(`UPDATE casino_transactions SET fecha=(CURRENT_TIMESTAMP AT TIME ZONE 'America/Argentina/Buenos_Aires')::date-180 WHERE username='player8' AND tipo='carga'`)
      await c.query(`UPDATE casino_transactions SET fecha=(CURRENT_TIMESTAMP AT TIME ZONE 'America/Argentina/Buenos_Aires')::date-16 WHERE username='player8' AND tipo='retiro'`)
      expect((await (await GET(request('plataforma=zeus'))).json()).total).toBe(2)
    } finally { await c.query('ROLLBACK TO SAVEPOINT recent_movement') }
  })
  it('uses the same range for selection, download and count', async () => {
    const selection = await (await GET(request('select_all=true&plataforma=zeus'))).json(); expect(selection.ids.sort()).toEqual(['00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000003'])
    const download = await (await GET(request('download=true&plataforma=zeus'))).json(); expect(download.total).toBe(2)
  })
  it('keeps tags, lists and operator visibility in select-all', async () => {
    expect((await (await GET(request('select_all=true&plataforma=zeus&tag=test-label&list_id=00000000-0000-0000-0000-000000000001'))).json()).ids).toEqual(['00000000-0000-0000-0000-000000000002'])
    vi.mocked(checkPermissionWithUser).mockResolvedValue({ ...auth, user: { ...auth.user, role: 'operator', allowed_agents: ['royal'] } } as never)
    try {
      expect((await (await GET(request('plataforma=zeus'))).json()).total).toBe(1)
      expect((await (await GET(request('select_all=true&plataforma=zeus'))).json()).ids).toEqual(['00000000-0000-0000-0000-000000000002'])
    } finally { vi.mocked(checkPermissionWithUser).mockResolvedValue(auth as never) }
  })
  it('period mode includes any movement in the window even with more recent activity', async () => {
    const args = 'movimiento_modo=periodo&plataforma=zeus'
    const body = await (await GET(request(args))).json()
    expect(body.total).toBe(3)
    expect(body.contacts.map((x: {id: string}) => x.id).sort()).toEqual([
      '00000000-0000-0000-0000-000000000002',
      '00000000-0000-0000-0000-000000000003',
      '00000000-0000-0000-0000-000000000009',
    ])
    expect((await (await GET(request('movimiento_modo=periodo'))).json()).total).toBe(3)
    expect((await (await GET(request('movimiento_modo=periodo&plataforma=bet30'))).json()).total).toBe(0)
    const selected = await (await GET(request(args+'&select_all=true'))).json()
    expect(selected.ids.sort()).toEqual(body.contacts.map((x: {id: string}) => x.id).sort())
    expect((await (await GET(request(args+'&download=true'))).json()).total).toBe(3)
  })
  it('period mode accepts withdrawals alone, deduplicates and respects restricted visibility', async () => {
    await c.query('SAVEPOINT period_movements')
    try {
      await c.query(`INSERT INTO casino_transactions VALUES
        ('zeus','player6','retiro',(CURRENT_TIMESTAMP AT TIME ZONE 'America/Argentina/Buenos_Aires')::date - 30),
        ('zeus','player6','retiro',(CURRENT_TIMESTAMP AT TIME ZONE 'America/Argentina/Buenos_Aires')::date - 40)`)
      expect((await (await GET(request('movimiento_modo=periodo'))).json()).total).toBe(4)
      vi.mocked(checkPermissionWithUser).mockResolvedValue({ ...auth, user: { ...auth.user, role: 'operator', allowed_agents: ['royal'] } } as never)
      const args = 'movimiento_modo=periodo&select_all=true&tag=test-label&list_id=00000000-0000-0000-0000-000000000001'
      expect((await (await GET(request(args))).json()).ids).toEqual(['00000000-0000-0000-0000-000000000002'])
    } finally {
      vi.mocked(checkPermissionWithUser).mockResolvedValue(auth as never)
      await c.query('ROLLBACK TO SAVEPOINT period_movements')
    }
  })
  it('fails invalid bounds before querying and keeps existing unfiltered queries working', async () => {
    expect((await GET(request('movimiento_modo=invalid'))).status).toBe(400)
    expect((await GET(new NextRequest('http://localhost/api/contacts?inactividad_desde=180&inactividad_hasta=15'))).status).toBe(400)
    expect((await (await GET(new NextRequest('http://localhost/api/contacts'))).json()).total).toBe(8)
  })
})

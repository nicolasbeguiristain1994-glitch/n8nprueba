import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
const q = vi.hoisted(() => vi.fn())
vi.mock('@/lib/db', () => ({ query: q, getLongRunningClient: async () => ({ query: async () => ({ rows: [] }), end: async () => {} }) }))
vi.mock('@/lib/permissions', () => ({ checkPermissionWithUser: vi.fn(async () => ({ ok: true, user: { role: 'admin', user_id: 'test', can_download_contacts: true } })) }))
vi.mock('@/lib/app-settings', () => ({ getAppSetting: async () => true }))
vi.mock('@/lib/audit', () => ({ audit: vi.fn() }))
import { GET } from '@/app/api/contacts/route'
import { contactFilters } from '@/lib/contact-filters'
const criteria = 'tag=prioridad&list_id=11111111-1111-4111-8111-111111111111&segment=vip,medio&actividad=inactivo,perdido&antiguedad=leal&plataforma=zeus&linea=1,2&linea_sub=a&panel=royal&q=Ana&inactividad_dias=61&difusion=not_sent&difusion_dias=7'
beforeEach(() => { q.mockReset().mockImplementation(async (sql: string) => sql.includes('COUNT(*)') ? [{ count: '0' }] : []) })
describe('Contact audience parity', () => {
  it('keeps subscriptions in listing, count, selection and export, without substituting generic marketing flags',async()=>{
    const params=criteria+'&subscription_status=subscribed&subscription_line=11111111-1111-4111-8111-000000000011'
    for(const suffix of ['', '&select_all=true','&download=true']){
      expect((await GET(new NextRequest(`http://localhost/api/contacts?${params}${suffix}`))).status).toBe(200)
    }
    const calls=q.mock.calls.filter(([sql])=>String(sql).includes('FROM contacts WHERE'))
    expect(calls).toHaveLength(5)
    for(const [sql,values] of calls){
      expect(sql).toContain('whatsapp_subscription_events')
      expect(sql).toContain('e.revision<>s.revision')
      expect(sql).toContain('get_accessible_line_ids')
      expect(values).toContain('subscribed')
      expect(values).toContain('11111111-1111-4111-8111-000000000011')
    }
    expect(calls[0][1].slice(0,-2)).toEqual(calls[1][1])
    expect(calls[2][1]).toEqual(calls[1][1])
    expect(calls[3][1].slice(0,-2)).toEqual(calls[1][1])
    expect(calls[1][0]).toContain('COUNT(DISTINCT')
  })
  it.each(['subscription_status=unknown','subscription_line=invalid'])('rejects malformed subscription filters: %s',async params=>{
    expect((await GET(new NextRequest('http://localhost/api/contacts?'+params))).status).toBe(400)
    expect(q).not.toHaveBeenCalled()
  })
  it('carries the sending-line filter into count, full selection and download',async()=>{
    const params=criteria+'&sending_line=11111111-1111-4111-8111-000000000011&sending_mode=assigned'
    for(const suffix of ['', '&select_all=true','&download=true'])await GET(new NextRequest(`http://localhost/api/contacts?${params}${suffix}`))
    const calls=q.mock.calls.filter(([sql])=>String(sql).includes('FROM contacts WHERE'))
    expect(calls).toHaveLength(5)
    for(const [sql,values] of calls){
      expect(sql).toContain('campaign_line_assignments')
      expect(sql).toContain('cloud_messages')
      expect(sql).toContain('get_accessible_line_ids')
      expect(values).toContain('11111111-1111-4111-8111-000000000011')
    }
    expect(calls[0][1].slice(0,-2)).toEqual(calls[1][1])
    expect(calls[2][1]).toEqual(calls[1][1])
    expect(calls[3][1].slice(0,-2)).toEqual(calls[1][1])
  })
  it('uses identical conditions and parameters for list, count, select-all and download', async () => {
    await GET(new NextRequest(`http://localhost/api/contacts?${criteria}`))
    const main = q.mock.calls[0], count = q.mock.calls[1]
    await GET(new NextRequest(`http://localhost/api/contacts?select_all=true&${criteria}`))
    const selected = q.mock.calls[2]
    await GET(new NextRequest(`http://localhost/api/contacts?download=true&${criteria}`))
    const downloaded = q.mock.calls[3], downloadCount = q.mock.calls[4]
    const where = (sql: string) => sql.slice(sql.lastIndexOf('FROM contacts WHERE ') + 'FROM contacts WHERE '.length).split(/\s+ORDER BY/)[0].trim()
    expect(where(main[0])).toBe(where(count[0]))
    expect(where(selected[0])).toBe(where(count[0]))
    expect(where(downloaded[0])).toBe(where(count[0]))
    expect(where(downloadCount[0])).toBe(where(count[0]))
    expect(main[1].slice(0,-2)).toEqual(count[1])
    expect(selected[1]).toEqual(count[1])
    expect(downloaded[1].slice(0,-2)).toEqual(count[1])
    expect(downloadCount[1]).toEqual(count[1])
    expect(selected[1]).toContainEqual([1,2])
    expect(selected[0]).toContain('contact_list_members')
    expect(selected[1]).toContain('prioridad')
    expect(selected[0]).not.toContain('last_activity_at')
  })
  it('returns phones for the same selection used by bulk actions',async()=>{
    q.mockResolvedValue([{ id:'one',phone_number:'+5491111111111' }])
    const res=await GET(new NextRequest('http://localhost/api/contacts?select_all=true'))
    expect(await res.json()).toEqual({ids:['one'],phones:['+5491111111111']})
  })
  it('refuses oversized audiences instead of silently truncating',async ()=>{
    q.mockResolvedValue(Array.from({length:100001},()=>({id:'one',phone_number:'+5491111111111'})))
    const res=await GET(new NextRequest('http://localhost/api/contacts?select_all=true'))
    expect(res.status).toBe(422)
    expect((await res.json()).error).toContain('100.000')
  })
  it('normalizes CSV and repeated segments without dropping a filter',()=>{
    const f=contactFilters(new URLSearchParams('segment=vip, medio&segment=super_vip&actividad=inactivo, perdido'),{role:'admin',user_id:'a'})
    expect(f.params).toEqual([['vip','medio','super_vip'],['inactivo','perdido']])
  })
  it.each([
    ['linea=1', [1]],
    ['linea=1,2', [1,2]],
    ['linea=1&linea=2', [1,2]],
    ['linea=1,%202&linea=2,,3&linea=', [1,2,3]],
  ])('accepts single, CSV and repeated line filters: %s', (query, expected) => {
    const f = contactFilters(new URLSearchParams(query), {role:'admin',user_id:'a'})
    expect(f.params).toEqual([expected])
    expect(f.sql).toContain('contacts.linea = ANY($1::int[])')
  })
  it('treats empty lines as unrestricted and ignores a retired variant from an old URL', () => {
    const f = contactFilters(new URLSearchParams('linea=, &linea=&linea_sub=%20A%20'), {role:'admin',user_id:'a'})
    expect(f.params).toEqual([])
    expect(f.sql).not.toContain('contacts.linea::text')
    expect(f.sql).not.toContain('linea_sub')
  })
  it('keeps invalid line selections empty without broadening access or interpolating SQL', () => {
    const value = "1') OR TRUE --"
    const f = contactFilters(new URLSearchParams({linea:value}), {role:'operator',user_id:'operator-1',allowed_agents:['royal']})
    expect(f.params[0]).toEqual([])
    expect(f.sql).toContain('contacts.linea = ANY($1::int[])')
    expect(f.sql).not.toContain(value)
    expect(f.sql).toContain('operator_contact_visibility')
    expect(f.params.slice(-2)).toEqual(['operator-1',['royal']])
  })
  it('preserves valid line matches when mixed with unknown or noncanonical values', () => {
    const f=contactFilters(new URLSearchParams('linea=01,1,100,101,-1,2147483648,nope'),{role:'admin',user_id:'a'})
    expect(f.params).toEqual([[1,100]])
  })
  it('rejects invalid list IDs rather than broadening the audience',async()=>{
    expect((await GET(new NextRequest('http://localhost/api/contacts?select_all=true&list_id=invalid'))).status).toBe(400)
    expect(q).not.toHaveBeenCalled()
  })
  it('keeps allowed-agent and contact visibility restrictions after all filters',()=>{
    const f=contactFilters(new URLSearchParams(criteria),{role:'operator',user_id:'operator-1',allowed_agents:['royal']})
    expect(f.sql).toContain('operator_contact_visibility')
    expect(f.params.slice(-2)).toEqual(['operator-1',['royal']])
    const indices=[...f.sql.matchAll(/\$(\d+)/g)].map(m=>Number(m[1]))
    expect(Math.max(...indices)).toBe(f.params.length)
  })
})

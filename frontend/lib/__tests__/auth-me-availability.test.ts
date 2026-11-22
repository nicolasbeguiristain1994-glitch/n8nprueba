// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
vi.mock('@/lib/db', () => ({ query: vi.fn() }))
import { query } from '@/lib/db'
import { GET } from '@/app/api/auth/me/route'
import { makeAdminSession, makeReqWithSession, TEST_AUTH_SECRET } from './helpers/session'

const url='https://panel.test/api/auth/me'
const row={id:'aaaaaaaa-0000-0000-0000-aaaaaaaaaaaa',email:'test@example.com',name:'Test',role:'admin',sectors:[],is_active:true,session_version:1,can_download_contacts:true,allowed_agents:[]}
beforeEach(()=>{vi.stubEnv('AUTH_SECRET',TEST_AUTH_SECRET);vi.mocked(query).mockReset().mockResolvedValue([row])})
afterEach(()=>{vi.unstubAllEnvs();vi.restoreAllMocks()})
const request=()=>makeReqWithSession(url,makeAdminSession())
it('reports temporary database failure as retryable unavailability without disclosing details or permissions',async()=>{
  vi.spyOn(console,'error').mockImplementation(()=>{})
  vi.mocked(query).mockRejectedValueOnce(new Error('private database diagnostic'))
  const response=await GET(request())
  expect(response.status).toBe(503)
  expect(response.headers.get('Retry-After')).toBe('5')
  expect(response.headers.get('Cache-Control')).toBe('private, no-store')
  const body=await response.json()
  expect(body.permissions).toBeUndefined();expect(body.user).toBeUndefined()
  expect(JSON.stringify(body)).not.toContain('private database diagnostic')
  const recovered=await GET(request())
  expect(recovered.status).toBe(200)
  expect((await recovered.json()).permissions.conversations).toContain('read')
})
it('continues to reject missing, expired and revoked sessions',async()=>{
  expect((await GET(new Request(url))).status).toBe(401)
  expect((await GET(makeReqWithSession(url,makeAdminSession({exp:1})))).status).toBe(401)
  expect(query).not.toHaveBeenCalled()
  vi.mocked(query).mockResolvedValueOnce([{...row,session_version:2}])
  expect((await GET(request())).status).toBe(401)
  vi.mocked(query).mockResolvedValueOnce([{...row,is_active:false}])
  expect((await GET(request())).status).toBe(401)
})

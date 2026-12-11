// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'
vi.mock('@/lib/permissions', () => ({ checkPermissionWithUser: vi.fn() }))
vi.mock('@/lib/schema', () => ({ parseBody: (schema: any, body: any) => { const r = schema.safeParse(body); return r.success ? {ok:true,data:r.data} : {ok:false,error:r.error} }, handleValidationError: () => new Response('{}',{status:400}) }))
vi.mock('@/lib/user-prioritization/UserPrioritizationService', () => ({ UserPrioritizationService: class { getPrioritizedContacts = getContacts; markBroadcasted = mark; unmarkBroadcasted = unmark } }))
const {getContacts,mark,unmark} = vi.hoisted(() => ({getContacts:vi.fn(),mark:vi.fn(),unmark:vi.fn()}))
import { checkPermissionWithUser } from '@/lib/permissions'
import { GET } from '@/app/api/contacts/prioritized/route'
import { PATCH } from '@/app/api/contacts/prioritized/[id]/broadcast/route'
import { checkEligibility } from '@/lib/user-prioritization/prioritization-rules'
import { computeScore, scoreUrgency } from '@/lib/user-prioritization/scoring'
const user={role:'operator',user_id:'operator',allowed_agents:['royal'],name:'Operator'}
beforeEach(()=>{vi.clearAllMocks();vi.mocked(checkPermissionWithUser).mockResolvedValue({ok:true,user} as never);getContacts.mockResolvedValue({data:[],total:0});mark.mockResolvedValue(true);unmark.mockResolvedValue(true)})
describe('priorities audit regressions',()=>{
 it('parses false literally and passes authenticated scope',async()=>{
  expect((await GET(new NextRequest('http://localhost/api/contacts/prioritized?broadcasted=false&includePreviousRuns=false'))).status).toBe(200)
  expect(getContacts).toHaveBeenCalledWith(expect.objectContaining({broadcasted:false,includePreviousRuns:false,access:{role:'operator',userId:'operator',allowedAgents:['royal']}}))
 })
 it('rejects unknown booleans and restricts debug runs',async()=>{
  expect((await GET(new NextRequest('http://localhost/api/contacts/prioritized?broadcasted=garbage'))).status).toBe(400)
  expect((await GET(new NextRequest('http://localhost/api/contacts/prioritized?includePreviousRuns=true'))).status).toBe(403)
  expect(getContacts).not.toHaveBeenCalled()
 })
 it('validates marking before writes and forwards scope for unmarking',async()=>{
  const params=Promise.resolve({id:'00000000-0000-4000-8000-000000000001'})
  const req=(body:unknown)=>new NextRequest('http://localhost/api/test',{method:'PATCH',body:JSON.stringify(body)})
  expect((await PATCH(req({broadcasted:'false'}),{params})).status).toBe(400)
  expect(mark).not.toHaveBeenCalled()
  expect((await PATCH(req({broadcasted:false}),{params})).status).toBe(200)
  expect(unmark).toHaveBeenCalledWith('00000000-0000-4000-8000-000000000001',{role:'operator',userId:'operator',allowedAgents:['royal']})
 })
 it('uses the same LTV tier for eligibility and scoring',()=>{
  const input={status:'active',doNotContact:false,optInMarketing:true,deletedAt:null,lastDepositAt:new Date(),segment:'bajo',totalDepositAmount:null,daysInactive:15,daysSinceLastMessage:null,ltvTier:'super_vip' as const}
  const eligible=checkEligibility(input), score=computeScore({...input,daysInactive:15,ltvScore:60})
  expect(eligible.eligible).toBe(true);expect(eligible.valueTier).toBe(score.valueTier)
  expect(checkEligibility({...input,segment:'super_vip',ltvTier:'bajo'}).eligible).toBe(false)
 })
 it('bounds urgency below the eligibility window',()=>{expect(scoreUrgency(0,'bajo')).toBe(40)})
})

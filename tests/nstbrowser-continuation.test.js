'use strict';
const fs=require('fs'),os=require('os'),path=require('path');
jest.mock('../services/casino-exact-daily/local-scope.cjs',()=>{
 const actual=jest.requireActual('../services/casino-exact-daily/local-scope.cjs');
 const policy={version:1,deferred:[{platform:'ganamos',agent:'adminbtc',reason:'credentials_pending',authorization:'owner',authorizedAt:'2026-11-19T13:00:00Z'}]};
 return {...actual,activeAgents:p=>actual.activeAgents(p,policy),assertDailyScope:(jobs,p)=>actual.assertDailyScope(jobs,p,policy),continuationAgents:(b,r,now)=>actual.continuationAgents(b,r,now,policy)};
});
jest.mock('../services/casino-exact-daily/imported-ledger.cjs',()=>({processImportedDay:jest.fn(async()=>({inserted:2,sourceRows:3}))}));
jest.mock('../services/casino-exact-daily/refresh-contacts.cjs',()=>({refreshContacts:jest.fn(async()=>({apply:true}))}));
jest.mock('../services/casino-exact-daily/priorities.cjs',()=>({recomputePriorities:jest.fn(async()=>({rankingStatus:'updated'}))}));
const {applyBundle}=require('../scripts/casino-local-daily.cjs'),scope=require('../services/casino-exact-daily/local-scope.cjs');
let dir;beforeEach(()=>{jest.useFakeTimers({now:new Date('2026-11-20T15:00:00Z')});dir=fs.mkdtempSync(path.join(os.tmpdir(),'continuation-'));jest.clearAllMocks();});afterEach(()=>{jest.useRealTimers();fs.rmSync(dir,{recursive:true,force:true});});
function setup(){
 const names=scope.activeAgents('ganamos').filter(a=>a!=='duendeverde');const b={id:'new-bundle',scope:'daily',through:'2026-11-19',jobs:names.flatMap(agent=>['2026-11-17','2026-11-18','2026-11-19'].map(day=>({agent,day})))};
 const a={request:scope.continuationRequest,platform:'ganamos',through:b.through,bundleId:b.id,agents:names,pendingAgents:[{agent:'duendeverde',code:'BROWSER_CONTROL_FAILED',observedAt:'2026-11-20T14:30:00Z'}],authorizedAt:'2026-11-20T14:00:00Z',expiresAt:'2026-11-21T02:50:00Z'};
 const cursors=new Map(scope.activeAgents('ganamos').map(x=>[x,{coveredFrom:'2026-10-20',coveredThrough:'2026-11-18'}]));
 const db={query:jest.fn(async()=>({rows:[{locked:true}]}))};
 const store={getCursor:jest.fn(async(p,a)=>cursors.get(a)),saveCursor:jest.fn(async(db,p,a,c)=>cursors.set(a,c)),recordRange:jest.fn(async()=>{}),heartbeat:jest.fn(async()=>{}),closeInterruptedRuns:jest.fn(async()=>{}),startRun:jest.fn(async()=>{}),finishRun:jest.fn(async()=>{}),setSegmentationStatus:jest.fn(async()=>{})};
 const payloads=b.jobs.map(j=>({...j,platform:'ganamos',sourceIds:[],rows:[],excludedIds:[]})),file=path.join(dir,'receipt.json');fs.writeFileSync(file,JSON.stringify(a));return {b,a,payloads,db,store,cursors,file};
}
test('complete healthy agents publish; failed agent cursor untouched; receipt consumed and recals required',async()=>{
 const x=setup();const result=await applyBundle(x.db,x.store,x.b,x.payloads,{}, {continuationAuthorizationFile:x.file});
 expect(result.agentsOk).toBe(5);expect(result.rangesOk).toBe(15);expect(x.cursors.get('duendeverde').coveredThrough).toBe('2026-11-18');
 expect(x.store.saveCursor.mock.calls.some(c=>c[2]==='duendeverde'||c[2]==='adminbtc')).toBe(false);
 for(const a of x.a.agents)expect(x.cursors.get(a).coveredThrough).toBe('2026-11-19');
 expect(JSON.parse(fs.readFileSync(x.file)).consumedRunId).toBe(result.runId);expect(x.store.setSegmentationStatus).toHaveBeenLastCalledWith(result.runId,'success');
 await expect(applyBundle(x.db,x.store,x.b,x.payloads,{}, {continuationAuthorizationFile:x.file})).rejects.toThrow('CONTINUATION_AUTHORIZATION_INVALID');
});
test('omitting a required day fails before financial writes or consuming authorization',async()=>{const x=setup();x.b.jobs.pop();x.payloads.pop();await expect(applyBundle(x.db,x.store,x.b,x.payloads,{}, {continuationAuthorizationFile:x.file})).rejects.toThrow('BROWSER_PLAN_CHANGED');expect(x.store.startRun).not.toHaveBeenCalled();expect(JSON.parse(fs.readFileSync(x.file)).consumedRunId).toBeUndefined();});
test('default apply still rejects partial agents without the specific owner receipt',async()=>{const x=setup();await expect(applyBundle(x.db,x.store,x.b,x.payloads,{})).rejects.toThrow('LOCAL_DAILY_SCOPE_INCOMPLETE');expect(x.store.startRun).not.toHaveBeenCalled();});
test('reject stale, reused, unbound, overlapping or silently omitted agents',()=>{const x=setup();for(const patch of [{request:'inferred'},{bundleId:'different'},{through:'2026-11-18'},{consumedRunId:'old'},{expiresAt:'2026-11-19T14:00:00Z'},{pendingAgents:[]},{pendingAgents:[{...x.a.pendingAgents[0],agent:'adminroyal'}]},{agents:x.a.agents.slice(1)},{pendingAgents:[{...x.a.pendingAgents[0],observedAt:'2026-11-19T14:00:00Z'}]}])expect(()=>scope.continuationAgents(x.b,{...x.a,...patch})).toThrow();});

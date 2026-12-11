'use strict';
const fs=require('fs'),os=require('os'),path=require('path');
const scope=require('../services/casino-exact-daily/local-scope.cjs');
const rt=require('../services/casino-exact-daily/nstbrowser-runtime.cjs');
const {agents}=require('../services/casino-exact-daily/schedule.cjs');
const approved={version:1,deferred:[{platform:'ganamos',agent:'adminbtc',reason:'credentials_pending',authorization:'Explicit owner request',authorizedAt:'2026-11-19T13:00:00Z'}]};
test('only explicitly deferred Ganamos Betcoin is removed; Argenbet and shared schedule are intact',()=>{
 expect(scope.activeAgents('ganamos',approved)).toEqual(agents.ganamos.filter(a=>a!=='adminbtc'));
 expect(scope.activeAgents('argenbet',approved)).toEqual(agents.argenbet);
 expect(agents.ganamos).toHaveLength(7);
 expect(scope.activeAgents('ganamos',{deferred:[]})).toHaveLength(7);
});
test('incomplete or old seven-agent bundles cannot satisfy the authorized six-agent scope',()=>{
 const jobs=scope.activeAgents('ganamos',approved).map(agent=>({agent,day:'2026-11-18'}));
 expect(()=>scope.assertDailyScope(jobs,'ganamos',approved)).not.toThrow();
 expect(()=>scope.assertDailyScope(jobs.slice(1),'ganamos',approved)).toThrow('LOCAL_DAILY_SCOPE_INCOMPLETE');
 expect(()=>scope.assertDailyScope([...jobs,{agent:'adminbtc',day:'2026-11-18'}],'ganamos',approved)).toThrow();
 expect(()=>scope.assertDailyScope(jobs,'ganamos',{deferred:[]})).toThrow();
});
test('malformed, broad or unauthorized deferral policies fail closed',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'scope-policy-')),file=path.join(dir,'policy.json');
 try {expect(scope.readPolicy(file).deferred).toEqual([]);
 for(const d of [{...approved.deferred[0],platform:'argenbet'},{...approved.deferred[0],agent:'adminzeus'},{...approved.deferred[0],authorization:''}]){fs.writeFileSync(file,JSON.stringify({version:1,deferred:[d]}));expect(()=>scope.readPolicy(file)).toThrow('LOCAL_SCOPE_POLICY_INVALID');}
 fs.writeFileSync(file,JSON.stringify(approved));expect(scope.readPolicy(file)).toEqual(approved);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test('full eleven-cursor coverage stays incomplete while authorized scope can finish; paused cursor is retained',async()=>{
 const rows=['ganamos','argenbet'].flatMap(platform=>agents[platform].map(agente=>({platform,agente,covered_through:platform==='ganamos'&&agente==='adminbtc'?'2026-11-01':'2026-11-18',status:'success',segmentation_status:'success',finished_at:'2026-11-19T03:10:00Z',segmentation_finished_at:'2026-11-19T03:20:00Z'})));
 const priority={status:'success',is_running:false,last_result:{rankingStatus:'updated'},finished_at:'2026-11-19T03:30:00Z'};
 const db={query:async sql=>({rows:sql.includes('casino_sync_cursors')?rows:sql.includes('system_jobs')?[priority]:[]})};
 const full=await rt.coverage(db,'2026-11-18',{policy:approved});expect(full.platforms.ganamos.complete).toBe(false);
 const active=await rt.coverage(db,'2026-11-18',{policy:approved,respectDeferrals:true});expect(active.platforms.ganamos.complete).toBe(true);expect(active.cursors).toHaveLength(11);expect(active.deferredAgents[0].cursor.covered_through).toBe('2026-11-01');expect(active.platforms.argenbet.agents).toHaveLength(4);
});

test('Royal priority requires exact owner authorization, whole current target, one-use receipt and expiry',()=>{
 const b={id:'bundle',scope:'daily',through:'2026-11-18',jobs:[{agent:'adminroyal',day:'2026-11-18'}]};
 const a={request:'dale prioridad a royal. actualizalo cuanto antes. luego segui con el resto. si algo te bloquea busca la solucion hasta desbloquearlo',platform:'ganamos',agent:'adminroyal',through:'2026-11-18',bundleId:'bundle',authorizedAt:'2026-11-19T15:00:00Z',expiresAt:'2026-11-20T02:50:00Z'};
 const now=new Date('2026-11-19T15:10:00Z');expect(scope.priorityAgents(b,a,now)).toEqual(['adminroyal']);
 for(const patch of [{request:'inferred'},{agent:'adminbtc'},{platform:'argenbet'},{bundleId:'other'},{consumedRunId:'already-applied'},{expiresAt:'2026-11-19T14:00:00Z'}])expect(()=>scope.priorityAgents(b,{...a,...patch},now)).toThrow('PRIORITY_AUTHORIZATION_INVALID');
 expect(()=>scope.priorityAgents({...b,jobs:[{agent:'adminfara',day:'2026-11-18'}]},a,now)).toThrow('PRIORITY_SCOPE_INVALID');
 expect(()=>scope.priorityAgents({...b,through:'2026-11-19'},a,now)).toThrow('PRIORITY_AUTHORIZATION_INVALID');
});

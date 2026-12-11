'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {identity,decimal,normalizeRow,readBody,mergeCookies,createPaginatedSource,fetchImportedDay}=require('../paginated.cjs');
const {parseExactJson}=require('../exact.cjs');
const {windowsForDay}=require('../transport.cjs');
const {stalePlatforms}=require('../refresh-contacts.cjs');
const {selectedPlatforms,agents}=require('../schedule.cjs');
const row=(id='17884359-31f9-4c86-950b-664747164466',at='2026-09-23T08:00:00.123456Z')=>({id,createdAt:at,operation:'INCOME',toUserRole:'player',fromUserRole:'agent',toUsername:'fixture',fromUsername:'adminbtc',amount:'1.005'});
const json=x=>new Response(JSON.stringify(x),{headers:{'content-type':'application/json'}});
test('original lexical amounts, UUID compatibility and exact half-up cash ledger',()=>{
 const b=parseExactJson('{"id":9007199254740993,"amount":1.00500}', ['id','amount']);assert.deepEqual(b,{id:'9007199254740993',amount:'1.00500'});
 assert.equal(decimal(b.amount).rounded,'1.01');assert.equal(decimal('-0.0000000001').absolute,'0.0000000001');
 assert.equal(decimal('1.000000000001').absolute,'1.000000000001');assert.throws(()=>decimal('1.000000000000000000001'));assert.throws(()=>decimal(true));assert.throws(()=>decimal('1e3'));
 assert.match(identity(row().id),/^-[0-9]+$/);assert.equal(identity('9007199254740993'),'9007199254740993');
 const normalized=normalizeRow(row(),'argenbet','adminbtc');assert.equal(normalized.original_amount,'1.005');assert.equal(normalized.monto,'1.01');
 assert.throws(()=>normalizeRow({...row(),fromUserRole:'player'},'argenbet','adminbtc'),/AMBIGUOUS/);
 assert.throws(()=>normalizeRow({...row(),operation:'OUTCOME'},'argenbet','adminbtc'),/DIRECTION/);
 const gan={id:'123',created_at:'2026-09-23 08:00:00',operation:0,from_user:'adminbtc',to_user:'fixture',amount:'12.34'};
 assert.equal(normalizeRow(gan,'ganamos','adminbtc').fecha_hora_utc,'2026-09-23T08:00:00.000000Z');
 assert.equal(normalizeRow({...gan,to_user:'adminroyal'},'ganamos','adminbtc').excluded,true);
 assert.throws(()=>normalizeRow({...gan,from_user:'another'},'ganamos','adminbtc'),/MISMATCH/);
 assert.throws(()=>normalizeRow({...gan,amount:'1.005'},'ganamos','adminbtc'),/SUBCENT/);
});
test('HTML challenge cannot be accepted as an empty history',async()=>{
 await assert.rejects(readBody(new Response('<html>challenge</html>',{headers:{'content-type':'text/html'}})),/VERIFICATION_REQUIRED/);
 const jar=new Map([['session','old']]);mergeCookies(jar,['session=new; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Max-Age=100','old=x; Max-Age=0']);assert.equal(jar.get('session'),'new');assert.equal(jar.has('old'),false);
});
test('Argenbet paging fixed at 30, duplicate pages rejected and exact midnight excluded',async()=>{
 const seen=[];let count=0;
 const fetchImpl=async url=>{const u=new URL(url);seen.push(u);count++;
  return json({items:count===1?Array.from({length:30},(_,i)=>row(String(i+1))):[row('31','2026-09-24T03:00:00Z')]});};
 const source=createPaginatedSource('argenbet',{},fetchImpl);
 const options={signal:AbortSignal.timeout(10000),assertActive(){}};
 const rows=await source.fetchWindow('adminbtc',windowsForDay('2026-09-23')[0],options);
 assert.equal(rows.length,30);assert.equal(seen[0].searchParams.get('limit'),'30');assert.equal(seen[1].searchParams.get('offset'),'30');assert.equal(seen[0].searchParams.get('dateFrom'),'2026-09-23T03:00:00Z');
 const duplicate=createPaginatedSource('argenbet',{},async()=>json({items:Array.from({length:30},(_,i)=>row(String(i+1)))}));
 await assert.rejects(duplicate.fetchWindow('adminbtc',windowsForDay('2026-09-23')[0],options),/DUPLICATE/);
});
test('partition proof compares identity and original decimal precision',async()=>{
 const r=normalizeRow(row(),'argenbet','adminbtc'),opts={};
 const good={platform:'argenbet',async fetchWindow(a,w){return w.name==='secondHalf'?[]:[r];}};
 const p=await fetchImportedDay(good,'adminbtc','2026-09-23',opts);assert.equal(p.rows.length,1);assert.equal(p.partitionVerified,true);
 const bad={...good,async fetchWindow(a,w){return w.name==='full'?[r]:[];}};
 await assert.rejects(fetchImportedDay(bad,'adminbtc','2026-09-23',opts),/PARTITION/);
});
test('explicit rollout and stale activity preservation require every expected agent',()=>{
 assert.deepEqual(selectedPlatforms({}),['zeus','bet30']);assert.throws(()=>selectedPlatforms({CASINO_EXACT_DAILY_PLATFORMS:'argenbet,unknown'}));
 const rows=Object.entries(agents).flatMap(([platform,names])=>names.map(agente=>({platform,agente,covered_through:'2026-09-30'})));
 assert.deepEqual(stalePlatforms(rows,'2026-09-30'),[]);
 assert.deepEqual(stalePlatforms(rows.filter(r=>r.platform!=='ganamos'||r.agente!=='adminbtc'),'2026-09-30'),['ganamos']);
});
test('Ganamos sessions are identity-checked and isolated per agent; cookies rotate',async()=>{
 const env={GANAMOS_ADMINBTC_USER:'adminbtc',GANAMOS_ADMINBTC_PASSWORD:'fixture',GANAMOS_ADMINROYAL_USER:'adminroyal',GANAMOS_ADMINROYAL_PASSWORD:'fixture'};
 const seen=[],ids={adminbtc:'23851783',adminroyal:'24044323'};
 const source=createPaginatedSource('ganamos',env,async(url,opts)=>{
  if(url.endsWith('/login')){const {username}=JSON.parse(opts.body);seen.push('login:'+username);const r=json({status:0});r.headers.append('set-cookie','sid='+username);return r;}
  if(url.endsWith('/check')){const username=opts.headers.Cookie.slice(4);const r=json({status:0,result:{id:ids[username],username}});r.headers.append('set-cookie','sid='+username+'-checked');return r;}
  const id=/user\/(\d+)/.exec(url)[1],user=Object.keys(ids).find(k=>ids[k]===id);assert.equal(opts.headers.Cookie,'sid='+user+'-checked');seen.push('history:'+user);return json({status:0,result:{transfers:[]}});
 });
 const options={signal:AbortSignal.timeout(10000),assertActive(){}};
 await source.fetchWindow('adminbtc',windowsForDay('2026-09-23')[0],options);
 await source.fetchWindow('adminroyal',windowsForDay('2026-09-23')[0],options);
 await source.fetchWindow('adminbtc',windowsForDay('2026-09-23')[0],options);
 assert.deepEqual(seen,['login:adminbtc','history:adminbtc','login:adminroyal','history:adminroyal','history:adminbtc']);
 const wrong=createPaginatedSource('ganamos',env,async url=>{const r=json(url.endsWith('/login')?{status:0}:{status:0,result:{id:'24044323',username:'adminroyal'}});r.headers.append('set-cookie','sid=fixture');return r;});
 await assert.rejects(wrong.fetchWindow('adminbtc',windowsForDay('2026-09-23')[0],options),/IDENTITY_MISMATCH/);
});
test('Argenbet refresh is bounded and credentials never follow redirects',async()=>{
 let logins=0,histories=0;
 const source=createPaginatedSource('argenbet',{ARGENBET_ADMIN_USER:'fixture',ARGENBET_ADMIN_PASSWORD:' fixture '},async(url,options)=>{
  assert.equal(options.redirect,'error');
  if(url.endsWith('/signin')){assert.equal(JSON.parse(options.body).password,' fixture ');logins++;return json({meta:{accessToken:'fixture'+logins}});}
  histories++;return new Response('',{status:401});
 });
 await source.authenticate();await assert.rejects(source.fetchWindow('adminbtc',windowsForDay('2026-09-23')[0],{signal:AbortSignal.timeout(10000),assertActive(){}}),/SOURCE_HTTP_401/);
 assert.equal(logins,2);assert.equal(histories,2);
});
test('Argenbet retries a transient login network failure once, not an auth rejection',async()=>{
 const {safeCode}=require('../daily.cjs');
 assert.equal(safeCode(new DOMException('Source URL and request must not be logged','TimeoutError')),'OPERATION_TIMEOUT');
 assert.equal(safeCode(Error('sensitive source response')),'DAILY_FAILED');
 const {ArgenBetLoginAdapter}=require('../argenbet-login.cjs');let calls=0;
 const a=new ArgenBetLoginAdapter({baseUrl:'https://admin.argenbet.net',fetchImpl:async()=>{if(++calls===1)throw Object.assign(Error('fixture'),{cause:{code:'UND_ERR_CONNECT_TIMEOUT'}});return json({meta:{accessToken:'fixture'}});}});
 assert.equal((await a.login({credentials:{user:'fixture',password:'fixture'}})).token,'fixture');assert.equal(calls,2);
 calls=0;const b=new ArgenBetLoginAdapter({baseUrl:'https://admin.argenbet.net',fetchImpl:async()=>{calls++;return new Response('',{status:401});}});
 await assert.rejects(b.login({credentials:{user:'fixture',password:'fixture'}}),/HTTP 401/);assert.equal(calls,1);
});
module.exports={row};

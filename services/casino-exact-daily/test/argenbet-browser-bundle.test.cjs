'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {makeBundle,readHar,acceptHar,inspect,validateBundle}=require('../argenbet-browser-bundle.cjs');
const {windowsForDay}=require('../transport.cjs');
const day='2026-09-30',agent='adminbtc';
const row=(n,at='2026-09-30T10:00:00.123Z',amount='1.23456789012345678901')=>({id:`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`,createdAt:at,operation:'INCOME',amount,fromUserRole:'agent',toUserRole:'player',fromUserId:637249,fromUsername:agent,toUsername:'fixture-player'});
function entry(window,items,offset=0,limit=15){
 const w=windowsForDay(day).find(w=>w.name===window),params=new URLSearchParams({agentUserId:'637249',dateFrom:w.low,dateTo:w.high,offset:String(offset),limit:String(limit)});params.append('operations[]','INCOME');params.append('operations[]','OUTCOME');
 return {startedDateTime:new Date().toISOString(),request:{method:'GET',url:'https://admin.argenbet.net/api/backoffice/v1/account-transfers/player?'+params,headers:[],cookies:[]},response:{status:200,headers:[],cookies:[],content:{mimeType:'application/json',text:JSON.stringify({items})}}};
}
const har=entries=>Buffer.from(JSON.stringify({log:{version:'1.2',creator:{name:'WebInspector',version:'537.36'},entries}}));
function fixture(){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'argenbet-browser-')),b=makeBundle([{agent,day}],'verification');b.identities[agent]={agentId:'637249',username:agent,observedAt:new Date().toISOString()};return {dir,b,add(...entries){const source=path.join(dir,'input.har');fs.writeFileSync(source,har(entries));return acceptHar(b,dir,source);},cleanup(){fs.rmSync(dir,{recursive:true,force:true});}};}
test('sanitized browser report preserves UUID, milliseconds and 20 decimal places, reconciling three independent windows',async()=>{
 const f=fixture();try{const a=row(1),b=row(2,'2026-09-30T21:00:00.987Z','9.99999999999999999999');
 f.add(entry('full',[a,b]),entry('firstHalf',[a]),entry('secondHalf',[b]));assert.equal(inspect(f.b,f.dir).missing.length,0);
 const [p]=await validateBundle(f.b,f.dir);assert.equal(p.platform,'argenbet');assert.equal(p.partitionVerified,true);assert.equal(p.rows[0].original_amount,a.amount);assert.equal(p.rows[1].monto,'10.00');assert.equal(p.rows[0].source_id,a.id);assert.match(p.rows[0].fecha_hora_utc,/10:00:00\.123/);
 fs.appendFileSync(path.join(f.dir,f.b.files[0].file),' ');await assert.rejects(validateBundle(f.b,f.dir),/FILE_CHANGED/);
 }finally{f.cleanup();}
});
test('rejects credentials, unrelated requests, hidden filters, foreign agents, open or shifted windows and HTTP failures',()=>{
 const changes=[
 [e=>e.request.headers.push({name:'Authorization',value:'fixture'}),/NOT_SANITIZED/],
 [e=>e.response.headers.push({name:'Set-Cookie',value:'fixture'}),/NOT_SANITIZED/],
 [e=>e.request.cookies.push({name:'fixture',value:'fixture'}),/NOT_SANITIZED/],
 [e=>e.request.url=e.request.url.replace('admin.argenbet.net','example.invalid'),/URL_INVALID/],
 [e=>e.request.url+='&username=somebody',/FILTER_INVALID/],
 [e=>e.request.url+='&agentUserId=637249',/FILTER_INVALID/],
 [e=>e.request.url=e.request.url.replace('637249','584882'),/AGENT_MISMATCH/],
 [e=>e.request.url=e.request.url.replace('03%3A00%3A00','03%3A01%3A00'),/WINDOW_INVALID/],
 [e=>e.response.status=403,/HTTP_403/],
 [e=>e.response.content.text='<html>challenge</html>',/NON_JSON/],
 [e=>e.response.content.text=JSON.stringify({items:[],token:'fixture'}),/RESPONSE_INVALID/]
 ];for(const [change,error] of changes){const e=entry('full',[]);change(e);assert.throws(()=>readHar(har([e])),error);}
});
test('requires every page plus a short/empty closing page, with no duplicates, gaps or size changes',async()=>{
 const f=fixture();try{const rows=Array.from({length:15},(_,i)=>row(i+1));f.add(entry('full',rows));assert.deepEqual(inspect(f.b,f.dir).missing[0],{agent,day,window:'full',offset:15,limit:15});
 f.add(entry('full',[],15),entry('firstHalf',rows),entry('firstHalf',[],15),entry('secondHalf',[]));assert.equal((await validateBundle(f.b,f.dir))[0].rows.length,15);
 assert.throws(()=>f.add(entry('full',[row(99)],30)),/PAGE_AFTER_END|PAGE_CONFLICT/); // validated at inspection below if accepted
 }finally{f.cleanup();}
});
test('missing and conflicting pages, changed precision, identity and duplicate IDs fail closed',async()=>{
 const f=fixture();try{
 delete f.b.identities[agent];assert.throws(()=>f.add(entry('full',[])),/IDENTITY_UNCONFIRMED/);f.b.identities[agent]={agentId:'637249',username:agent,observedAt:new Date().toISOString()};
 f.add(entry('full',[row(1)]));await assert.rejects(validateBundle(f.b,f.dir),/PAGINATION_INCOMPLETE/);
 assert.throws(()=>f.add(entry('full',[row(2)])),/PAGE_CONFLICT/);
 f.add(entry('firstHalf',[row(1,undefined,'1.23456789012345678902')]),entry('secondHalf',[]));await assert.rejects(validateBundle(f.b,f.dir),/PARTITION_MISMATCH/);
 assert.throws(()=>readHar(har([entry('full',[row(1),row(1)])])),/SOURCE_ID_DUPLICATE/);
 assert.throws(()=>readHar(har([entry('full',[{...row(1),fromUserId:637252}])])),/SOURCE_AGENT_MISMATCH/);
 assert.throws(()=>readHar(har([entry('full',[{...row(1),fromUsername:'adminzeus'}])])),/SOURCE_AGENT_MISMATCH/);
 }finally{f.cleanup();}
});
test('boundary belongs only to the following half, empty days require three source responses',async()=>{
 const f=fixture();try{const edge=row(1,'2026-09-30T15:00:00Z');f.add(entry('full',[edge]),entry('firstHalf',[edge]),entry('secondHalf',[edge]));assert.equal((await validateBundle(f.b,f.dir))[0].rows.length,1);}finally{f.cleanup();}
 const g=fixture();try{g.add(entry('full',[]),entry('firstHalf',[]),entry('secondHalf',[]));assert.equal((await validateBundle(g.b,g.dir))[0].rows.length,0);}finally{g.cleanup();}
});
test('platform-aware apply refuses a partial or mixed platform batch before touching production',async()=>{
 const {applyBundle,makePlan}=require('../../../scripts/casino-local-daily.cjs');let queries=0;const db={query:async()=>{queries++;throw Error('Unexpected database access');}};
 const b=makeBundle([{agent,day}]);await assert.rejects(applyBundle(db,{},b,[],{}),/PAYLOAD_SCOPE/);await assert.rejects(applyBundle(db,{},b,[{agent,day,platform:'ganamos'}],{}),/PAYLOAD_SCOPE/);assert.equal(queries,0);
 const seen=[];await makePlan(db,{getCursor:async(p,a)=>{seen.push([p,a]);return {coveredFrom:'2026-09-22',coveredThrough:day};}},day,'argenbet');assert.deepEqual(seen.map(x=>x[0]),['argenbet','argenbet','argenbet','argenbet']);assert.deepEqual(seen.map(x=>x[1]).sort(),['adminbtc','adminroyal','adminzeus','duendeverde']);
});
